import { randomInt, randomUUID, randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "./db";
import { clientIp, InputError, limit, sha } from "./security";
import { Answers, Draft, draftSchema, emptyDraft, publishSchema, validateAnswers } from "./survey";

type Tx = Prisma.TransactionClient;
export function accepts(survey: { publishedAt: Date | null; closesAt: Date | null; closed: boolean }) {
  return Boolean(survey.publishedAt && !survey.closed && (!survey.closesAt || survey.closesAt > new Date()));
}
export async function owned(id: string, ownerId: string) {
  const survey = await db.survey.findFirst({where:{id,ownerId}});
  if (!survey) throw new InputError("找不到这份问卷",404);
  return survey;
}
async function locked(tx: Tx,id:string) {
  await tx.$queryRaw`SELECT id FROM Survey WHERE id = ${id} FOR UPDATE`;
  return tx.survey.findUniqueOrThrow({where:{id}});
}
export async function createSurvey(userId:string,input:unknown) {
  const {templateId,draft} = z.object({templateId:z.string().optional(),draft:draftSchema.optional()}).parse(input);
  const template = templateId ? await db.template.findFirst({where:{id:templateId,active:true}}) : undefined;
  if (templateId && !template) throw new InputError("此模板已下架",404);
  const content = template ? draftSchema.parse(template.content) : draft ?? emptyDraft;
  return db.survey.create({data:{ownerId:userId,slug:randomBytes(12).toString("hex"),draft:content}});
}
export async function saveSurvey(id:string,userId:string,input:unknown,publish:boolean) {
  const { draft, deadline } = z.object({
    draft: publish ? publishSchema : draftSchema,
    deadline:z.string().datetime({offset:true}).nullable()
  }).parse(input);
  const closesAt = deadline ? new Date(deadline) : null;
  if (publish && (!closesAt || closesAt <= new Date())) throw new InputError("请设置未来的截止时间");
  await owned(id,userId);
  return db.$transaction(async tx => {
    const survey = await locked(tx,id);
    if (publish) {
      const previous = await tx.surveyVersion.findFirst({where:{surveyId:id},orderBy:{number:"desc"}});
      if (!previous || JSON.stringify(draftSchema.parse(previous.content)) !== JSON.stringify(draft)) {
        await tx.surveyVersion.create({data:{surveyId:id,number:(previous?.number ?? 0)+1,content:draft}});
      }
    }
    return tx.survey.update({where:{id},data:{draft,...(publish || !survey.publishedAt ? {closesAt} : {}),...(publish ? {publishedAt:survey.publishedAt ?? new Date(),closed:false} : {})}});
  });
}
export async function submitResponse(request:Request,slug:string,input:unknown) {
  const {requestId,versionId,answers} = z.object({requestId:z.string().uuid(),versionId:z.string(),answers:z.record(z.unknown())}).parse(input);
  const survey = await db.survey.findUnique({where:{slug},select:{id:true}});
  if (!survey) throw new InputError("问卷不存在",404);
  const key = sha(survey.id + requestId);
  if (await db.response.findUnique({where:{requestId:key}})) return;
  await limit("answer",slug + ":" + clientIp(request),60,60_000);
  await db.$transaction(async tx => {
    const current = await locked(tx,survey.id);
    if (await tx.response.findUnique({where:{requestId:key}})) return;
    if (!accepts(current)) throw new InputError("问卷已截止或暂停收集",409);
    const version = await tx.surveyVersion.findFirst({where:{surveyId:current.id},orderBy:{number:"desc"}});
    if (!version || version.id !== versionId) throw new InputError("问卷已更新，请刷新后重新作答",409);
    let valid: Answers;
    try { valid = validateAnswers(draftSchema.parse(version.content),answers); }
    catch (error) { throw new InputError((error as Error).message); }
    await tx.response.create({data:{versionId:version.id,requestId:key,answers:valid}});
  });
}
export async function redeem(id:string,userId:string,input:unknown) {
  const {code,count} = z.object({code:z.string().trim().regex(/^[0-9a-fA-F]{24}$/),count:z.number().int().positive()}).parse(input);
  await owned(id,userId);
  await limit("redeem",userId,25,60_000);
  const codeHash = sha(code.toLowerCase());
  await db.$transaction(async tx => {
    await locked(tx,id);
    const version = await tx.surveyVersion.findFirst({where:{surveyId:id},orderBy:{number:"desc"}});
    if (!version) throw new InputError("请先发布这份问卷");
    const voucher = await tx.voucher.findUnique({where:{codeHash}});
    if (!voucher || voucher.deletedAt) throw new InputError("兑换码无效",404);
    if (voucher.redeemedAt) {
      if (voucher.redeemedBy === userId && voucher.surveyId === id && voucher.usedCount === count) return;
      throw new InputError("兑换码已使用",409);
    }
    if (count > voucher.maxCount) throw new InputError(`该兑换码最多可填写 ${voucher.maxCount} 份`);
    const claimed = await tx.voucher.updateMany({
      where:{id:voucher.id,redeemedAt:null,deletedAt:null},
      data:{redeemedAt:new Date(),redeemedBy:userId,surveyId:id,usedCount:count}
    });
    if (!claimed.count) throw new InputError("兑换码已使用或已删除",409);
    const draft = draftSchema.parse(version.content);
    for (let offset = 0; offset < count; offset += 50) {
      const size = Math.min(50,count-offset);
      await tx.response.createMany({data:Array.from({length:size},() => ({
        versionId:version.id,generated:true,answers:sample(draft)
      }))});
    }
  },{timeout:30_000});
}
function sample(draft:Draft): Answers {
  return Object.fromEntries(draft.questions.flatMap<[string, string | string[]]>(q => {
    if (q.type === "text") return q.required ? [[q.id,"系统生成示例"]] : [];
    if (q.type === "single") return [[q.id,q.options[randomInt(q.options.length)].id]];
    const choices = q.options.filter(() => randomInt(3) === 0).map(o => o.id);
    return [[q.id,choices.length ? choices : [q.options[randomInt(q.options.length)].id]]];
  }));
}
export const generateVoucher = () => randomBytes(12).toString("hex");
export function importDraft(content:unknown) {
  const raw = z.object({title:z.string(),description:z.string().default(""),questions:z.array(z.object({
    id:z.string().uuid().optional(),title:z.string(),type:z.enum(["single","multiple","text"]),required:z.boolean().default(true),
    options:z.array(z.union([z.string(),z.object({id:z.string().uuid().optional(),label:z.string(),code:z.number().optional()})])).default([])
  }))}).parse(content);
  return publishSchema.parse({...raw,questions:raw.questions.map(q => ({...q,id:q.id ?? randomUUID(),
    options:q.type === "text" ? [] : q.options.map((o,i) => typeof o === "string" ?
      {id:randomUUID(),label:o,code:i+1}:{id:o.id ?? randomUUID(),label:o.label,code:o.code ?? i+1})}))});
}
