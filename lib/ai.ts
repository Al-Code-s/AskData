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
export async function askAi(settings: {endpoint:string; model:string; encryptedKey:string}, instruction: string, source: string, maxTokens = 5000) {
  const base = aiEndpoint.parse(settings.endpoint).replace(/\/$/,"");
  const endpoint = base.endsWith("/chat/completions") ? base : base + "/chat/completions";
  let answer: string | undefined;
  try {
    const response = await fetch(endpoint, {
      method:"POST",redirect:"error",signal:AbortSignal.timeout(35_000),
      headers:{Authorization:"Bearer " + decrypt(settings.encryptedKey),"Content-Type":"application/json"},
      body:JSON.stringify({model:settings.model,messages:[{role:"system",content:instruction},{role:"user",content:source}],
        response_format:{type:"json_object"},max_tokens:maxTokens})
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
  const { mode, source, questionCount } = z.object({
    mode:z.enum(["generate","parse"]),source:z.string().trim().min(5).max(12000),
    questionCount:z.number().int().min(1).max(80).optional()
  }).parse(input);
  const count = mode === "generate" ? questionCount ?? countFromBrief(source) : undefined;
  const settings = await db.aiSettings.findUnique({where:{id:1}});
  if (!settings) throw new InputError("管理员尚未配置 AI 服务",503);
  const day = new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Shanghai"});
  await limit("ai",userId + day,settings.dailyLimit,86_400_000);
  const design = mode === "parse"
    ? "把用户提供的问卷转为结构化草稿，保留原题、顺序和原选项，不增删题目。"
    : "为论文研究设计中文问卷。根据研究对象确定受访者，使用中立的题干和清楚的选项。只在分析确有需要时添加年龄段、性别等选答背景题。" +
      (count === undefined ? "根据主题复杂度选择题量，必须生成 12 至 18 道题（含背景题）。" : `必须生成恰好 ${count} 道题（含背景题）。`);
  const value = await askAi(settings, design +
    '只返回 JSON 对象，字段 title, description, questions。每题含 title, type（single/multiple/text）, required（布尔）, options（字符串数组，问答题为空）。',
    source, count === undefined ? 5000 : Math.min(8192, Math.max(5000, count * 110)));
  const parsed = aiDraft.safeParse(value);
  if (!parsed.success) throw new InputError("AI 生成的问卷结构有误，请调整输入或重试",502);
  const actual = parsed.data.questions.length;
  if (mode === "generate" && (count === undefined ? actual < 12 || actual > 18 : actual !== count)) {
    throw new InputError(`AI 返回了 ${actual} 道题，需要 ${count ?? "12–18"} 道题，请重试`, 502);
  }
  const draft = publishSchema.safeParse({...parsed.data,questions:parsed.data.questions.map(q => ({
    ...q,id:randomUUID(),options:q.type === "text" ? [] : q.options.map((label,index) => ({id:randomUUID(),label,code:index + 1}))
  }))});
  if (!draft.success) throw new InputError("AI 生成的题目或选项不完整，请调整输入或重试",502);
  return draft.data;
}

function countFromBrief(source: string) {
  const match = source.match(/(?:生成|设计|编写|出题|共|总计|一共|题量[为是：:]?)\s*(\d+)\s*(?:道题(?:目)?|题(?:目)?|个(?:题目|问题))/);
  if (!match) return undefined;
  const count = Number(match[1]);
  if (count < 1 || count > 80) throw new InputError("指定题数须为 1–80 道");
  return count;
}
