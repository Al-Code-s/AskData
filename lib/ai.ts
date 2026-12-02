import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "./db";
import { InputError, decrypt, limit } from "./security";
import { publishSchema } from "./survey";

export const aiEndpoint = z.string().url().max(180).refine(value => {
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash;
}, "请输入 HTTPS API 地址");
const aiDraft = z.object({title:z.string(),description:z.string(),questions:z.array(z.object({
  title:z.string(),type:z.enum(["single","multiple","text"]),required:z.boolean(),options:z.array(z.string())
})).min(1).max(80)});
export async function askAi(settings: {endpoint:string; model:string; encryptedKey:string}, instruction: string, source: string) {
  const base = aiEndpoint.parse(settings.endpoint).replace(/\/$/,"");
  const endpoint = base.endsWith("/chat/completions") ? base : base + "/chat/completions";
  let answer: string | undefined;
  try {
    const response = await fetch(endpoint, {
      method:"POST",redirect:"error",signal:AbortSignal.timeout(35_000),
      headers:{Authorization:"Bearer " + decrypt(settings.encryptedKey),"Content-Type":"application/json"},
      body:JSON.stringify({model:settings.model,messages:[{role:"system",content:instruction},{role:"user",content:source}],
        response_format:{type:"json_object"},max_tokens:5000})
    });
    if (!response.ok) throw new Error(String(response.status));
    answer = (await response.json()).choices?.[0]?.message?.content;
  } catch {
    throw new InputError("AI 服务连接失败，请检查服务配置或稍后重试", 502);
  }
  try { return JSON.parse(answer ?? ""); }
  catch { throw new InputError("AI 返回格式有误，请重试", 502); }
}
export async function makeAiDraft(userId: string, input: unknown) {
  const { mode, source } = z.object({mode:z.enum(["generate","parse"]),source:z.string().trim().min(5).max(12000)}).parse(input);
  const settings = await db.aiSettings.findUnique({where:{id:1}});
  if (!settings) throw new InputError("管理员尚未配置 AI 服务",503);
  const day = new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Shanghai"});
  await limit("ai",userId + day,settings.dailyLimit,86_400_000);
  const value = await askAi(settings,
    (mode === "parse" ? "把用户提供的问卷转为结构化草稿，保留原题和原选项。" : "为大学生论文调研生成中立、清楚的中文问卷。") +
    '只返回 JSON 对象，字段 title, description, questions。每题含 title, type（single/multiple/text）, required（布尔）, options（字符串数组，问答题为空）。',
    source);
  const parsed = aiDraft.safeParse(value);
  if (!parsed.success) throw new InputError("AI 生成的问卷结构有误，请调整输入或重试",502);
  const draft = publishSchema.safeParse({...parsed.data,questions:parsed.data.questions.map(q => ({
    ...q,id:randomUUID(),options:q.type === "text" ? [] : q.options.map((label,index) => ({id:randomUUID(),label,code:index + 1}))
  }))});
  if (!draft.success) throw new InputError("AI 生成的题目或选项不完整，请调整输入或重试",502);
  return draft.data;
}
