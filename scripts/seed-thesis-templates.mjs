import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import { publishSchema } from "../lib/survey.ts";

const read = name => readFile(new URL(name, import.meta.url), "utf8");
const hash = value => createHash("sha256").update(value).digest("hex");
const templateId = title => "builtin-" + hash(title).slice(0, 24);
const uuid = value => {
  const hex = hash(value);
  return [hex.slice(0,8), hex.slice(8,12), "4" + hex.slice(13,16), "8" + hex.slice(17,20), hex.slice(20,32)].join("-");
};
const scales = new Map([
  ["同意", ["非常不同意", "比较不同意", "既不同意也不反对", "比较同意", "非常同意"]],
  ["满意", ["非常不满意", "比较不满意", "一般", "比较满意", "非常满意"]],
  ["可能", ["非常不可能", "比较不可能", "不确定", "比较可能", "非常可能"]],
  ["支持", ["非常反对", "比较反对", "中立", "比较支持", "非常支持"]]
]);
const lines = source => source.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
const categories = new Map();
const templates = new Map();
const previousById = new Map();
const demographics = new Map([
  ["年龄", "你的年龄段是？/18岁以下,18–24岁,25–34岁,35–44岁,45–59岁,60岁及以上,不便回答"],
  ["老年年龄", "你的年龄段是？/60–64岁,65–69岁,70–74岁,75–79岁,80岁及以上,不便回答"],
  ["性别", "你的性别是？/女,男,其他,不便回答"],
  ["年级", "你目前就读哪个年级？/大一,大二,大三,本科大四及以上,研究生,其他,不便回答"],
  ["岗位", "你当前主要从事哪类工作？/现场运营或生产,客户服务或销售,技术或研发,行政与职能支持,管理,其他,不便回答"],
  ["工龄", "你从事目前这类工作多久了？/不足1年,1–不足3年,3–不足5年,5年及以上,不便回答"],
  ["地区", "你当前的常住地属于哪种区域？/城市城区,县城,乡镇,农村,不确定或不便回答"],
  ["居住身份", "你在本社区的居住情况是？/自有住房,租住,与亲友同住且无需租赁,其他,不便回答"]
]);
const expansion = new Map();
for (const line of lines(await read("./thesis-survey-expansion.txt"))) {
  const [title, profile, body, ...rest] = line.split("|");
  if (!title || !body || rest.length || expansion.has(title)) throw new Error("扩充题目格式有误：" + title);
  const background = profile ? profile.split(" ").map(key => {
    if (!demographics.has(key)) throw new Error("未知背景题：" + key);
    return demographics.get(key);
  }) : [];
  expansion.set(title, { fields: body.split(";"), background });
}
let categoryName;

for (const line of lines(await read("./thesis-survey-templates.txt"))) {
  if (line.startsWith("# ")) {
    categoryName = line.slice(2);
    if (categories.has(categoryName)) throw new Error("重复分类：" + categoryName);
    categories.set(categoryName, []);
    continue;
  }
  const [title, audience, body, ...rest] = line.split("|");
  const id = templateId(title);
  if (!categoryName || !audience || !body || rest.length || templates.has(id)) {
    throw new Error("模板数据有误：" + title);
  }
  const additions = expansion.get(title);
  if (!additions) throw new Error("缺少扩充题目：" + title);
  const build = fields => publishSchema.parse({
    title,
    description: `本问卷面向${audience}，用于了解${title}相关情况。参与自愿，请按实际经历作答。不适用的题目可跳过或选相应选项，请勿填写姓名、地址或联系方式。`,
    questions: fields.map((field, index) => {
      const [prompt, answerList, ...extra] = field.split("/");
      const multiple = prompt.endsWith("*");
      const title = prompt.trim().replace(/\*$/, "").replace(/\?$/, "？").replace(/(?<=[\u4e00-\u9fff])\./g, "。");
      if (!title || extra.length || (multiple && !answerList)) {
        throw new Error("题目重复或格式有误：" + title);
      }
      const scale = scales.get(answerList);
      const type = multiple ? "multiple" : answerList ? "single" : "text";
      const options = scale ? [...scale, "不适用或不了解"] : answerList?.split(",") ?? [];
      const questionId = uuid(id + ":" + index);
      return {
        id: questionId, title, type, required: index === 0 && type === "single",
        options: options.map((label, i) => ({
          id: uuid(questionId + ":" + i), label: label.trim(), code: scale && i === 5 ? 99 : i + 1
        }))
      };
    })
  });
  const fields = body.split(";");
  const previous = build(fields);
  previousById.set(id, JSON.stringify(previous));
  const content = build([...fields.slice(0,-1), ...additions.fields, fields.at(-1), ...additions.background]);
  if (content.questions.length < 12 || content.questions.length > 18 ||
      new Set(content.questions.map(q => q.title)).size !== content.questions.length ||
      !content.questions.some(q => q.type === "multiple") || !content.questions.some(q => q.type === "text")) {
    throw new Error("模板题量或题型有误：" + title);
  }
  const template = { id, content };
  templates.set(id, template);
  categories.get(categoryName).push(template);
}
if (templates.size !== 100 || expansion.size !== templates.size || categories.size !== 9) throw new Error("题库数量有误");

const legacyById = new Map();
const legacyCategories = new Set();
let legacyCategory;
for (const line of lines(await read("./college-survey-templates.txt"))) {
  if (line.startsWith("# ")) {
    legacyCategory = line.slice(2);
    legacyCategories.add(legacyCategory);
    continue;
  }
  const [title, behavior, choices, firstStatement, secondStatement, factors, openQuestion] = line.split("|");
  const oldScale = ["非常不同意", "比较不同意", "既不同意也不反对", "比较同意", "非常同意", "不适用或无法判断"];
  const graded = ["大一", "大二", "大三", "大四及以上", "研究生", "其他"];
  const question = (type, title, labels, required = true) => [
    type, title, required, labels.map((label, i) => [label, i + 1])
  ];
  legacyById.set(templateId(title), {
    category: legacyCategory,
    content: [
      title,
      "您好！本问卷面向在校大学生，旨在了解“" + title.replace(/^大学生/, "").replace(/调查$/, "") +
      "”的相关情况。填写约需 2 分钟，参与自愿。请按实际情况作答，勿填写姓名、学号、联系方式等可识别个人身份的信息。",
      [
        question("single", "你目前就读的年级是？", graded),
        question("single", behavior, choices.split("／")),
        question("single", firstStatement + "。", oldScale),
        question("single", secondStatement + "。", oldScale),
        question("multiple", "以下哪些因素影响了你在这方面的体验或选择？（可多选，无相关情况可跳过）", [...factors.split("／"), "其他"], false),
        question("text", openQuestion, [], false)
      ]
    ]
  });
}

function matchesLegacy(row) {
  const original = legacyById.get(row.id);
  const { title, description, questions } = row.content;
  if (!original || row.category.name !== original.category || !Array.isArray(questions)) return false;
  const content = [title, description, questions.map(q => [
    q.type, q.title, q.required, q.options.map(o => [o.label, o.code])
  ])];
  return JSON.stringify(content) === JSON.stringify(original.content);
}

const db = new PrismaClient();
try {
  const result = await db.$transaction(async tx => {
    const existing = await tx.template.findMany({ where: { id: { startsWith: "builtin-" } }, include: { category: true } });
    const byId = new Map(existing.map(record => [record.id, record]));
    const obsolete = existing.filter(record => !templates.has(record.id) && matchesLegacy(record));
    if (obsolete.length) await tx.template.deleteMany({ where: { id: { in: obsolete.map(record => record.id) } } });
    let created = 0;
    let updated = 0;
    for (const [name, items] of categories) {
      const { id: categoryId } = await tx.category.upsert({ where: { name }, create: { name }, update: {} });
      const pending = [];
      for (const template of items) {
        const row = byId.get(template.id);
        if (!row) pending.push({ ...template, categoryId, active: true });
        else if (matchesLegacy(row) ||
          (row.categoryId === categoryId && JSON.stringify(publishSchema.parse(row.content)) === previousById.get(row.id))) {
          await tx.template.update({ where: { id: row.id }, data: { categoryId, content: template.content } });
          updated++;
        }
      }
      if (pending.length) created += (await tx.template.createMany({ data: pending })).count;
    }
    await tx.category.deleteMany({ where: { name: { in: [...legacyCategories].filter(name => !categories.has(name)) }, templates: { none: {} } } });
    const active = await tx.template.count({ where: { id: { in: [...templates.keys()] }, active: true } });
    return { created, updated, removed: obsolete.length, active };
  }, { timeout: 30000 });
  const counts = [...templates.values()].map(t => t.content.questions.length);
  console.log(JSON.stringify({ designed: templates.size, questions: counts.reduce((sum, count) => sum + count, 0), shortest: Math.min(...counts), longest: Math.max(...counts), ...result }));
} finally {
  await db.$disconnect();
}
