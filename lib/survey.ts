import { z } from "zod";
const id = z.string().uuid();
const option = z.object({ id, label: z.string().trim().max(250), code: z.number().int().min(1).max(9999) });
export const draftSchema = z.object({
  title: z.string().trim().max(150), description: z.string().trim().max(5000),
  questions: z.array(z.object({ id, title: z.string().trim().max(500), type: z.enum(["single", "multiple", "text"]),
    required: z.boolean(), options: z.array(option).max(30) })).max(80)
});
export const publishSchema = draftSchema.superRefine((draft, context) => {
  const fail = (message: string) => context.addIssue({ code: "custom", message });
  if (!draft.title || !draft.questions.length) fail("请填写标题并添加至少一道题目");
  if (new Set(draft.questions.map(q => q.id)).size !== draft.questions.length) fail("题目标识重复");
  draft.questions.forEach((q, index) => {
    if (!q.title) fail(`请填写第 ${index + 1} 题题目`);
    if (q.type === "text") return;
    if (q.options.length < 2 || q.options.some(o => !o.label)) fail(`第 ${index + 1} 题至少需要两个完整选项`);
    for (const values of [q.options.map(o => o.id), q.options.map(o => o.label), q.options.map(o => String(o.code))]) {
      if (new Set(values).size !== values.length) fail(`第 ${index + 1} 题选项或编码重复`);
    }
  });
});
export type Draft = z.infer<typeof draftSchema>;
export type Question = Draft["questions"][number];
export type Answers = Record<string, string | string[]>;
export const emptyDraft: Draft = { title: "未命名问卷", description: "", questions: [] };
export function numberedQuestionTitle(title: string, index: number) {
  const text = title.trim().replace(/^(?:[0-9０-９]+(?:[、)）]|[.．:：](?![0-9０-９]))\s*)+/u, "");
  return (index + 1) + "." + (text || "未填写题目");
}

export const formatDate = (value: string | Date) => new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Shanghai"
}).format(new Date(value));
export function validateAnswers(draft: Draft, input: Record<string, unknown>): Answers {
  const result: Answers = {};
  draft.questions.forEach((q, index) => {
    const value = input[q.id];
    if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) {
      if (q.required) throw new Error(`请回答第 ${index + 1} 题`);
      return;
    }
    const allowed = new Set(q.options.map(o => o.id));
    if (q.type === "text" && typeof value === "string" && value.trim() && value.trim().length <= 1000) {
      result[q.id] = value.trim();
    } else if (q.type === "single" && typeof value === "string" && allowed.has(value)) {
      result[q.id] = value;
    } else if (q.type === "multiple" && Array.isArray(value) && new Set(value).size === value.length &&
      value.every(v => typeof v === "string" && allowed.has(v))) {
      result[q.id] = value;
    } else {
      throw new Error(`第 ${index + 1} 题的答案格式有误`);
    }
  });
  return result;
}
export function questionStats(draft: Draft, rows: {answers: Answers}[]) {
  return draft.questions.map(q => {
    const values = rows.map(row => row.answers[q.id]).filter(value => value !== undefined);
    return {
      question: q, total: values.length,
      options: q.type === "text" ? [] : q.options.map(option => ({
        ...option, count: values.filter(v => Array.isArray(v) ? v.includes(option.id) : v === option.id).length
      })),
      texts: q.type === "text" ? values.filter((v): v is string => typeof v === "string") : []
    };
  });
}
