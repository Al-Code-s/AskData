import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import { publishSchema } from "../lib/survey.ts";

const catalog = await readFile(new URL("./college-survey-templates.txt", import.meta.url), "utf8");
const categories = new Map();
const titles = new Set();
const scale = ["非常不同意", "比较不同意", "既不同意也不反对", "比较同意", "非常同意", "不适用或无法判断"];
const grades = ["大一", "大二", "大三", "大四及以上", "研究生", "其他"];
const question = (type, title, options = [], required = true) => ({
  id: randomUUID(), title, type, required,
  options: options.map((label, index) => ({ id: randomUUID(), label, code: index + 1 }))
});

let category;
for (const line of catalog.split(/\r?\n/).map(line => line.trim()).filter(Boolean)) {
  if (line.startsWith("# ")) {
    category = line.slice(2);
    if (categories.has(category)) throw new Error("重复的问卷分类");
    categories.set(category, []);
    continue;
  }

  const fields = line.split("|");
  const [title, behavior, choices, firstStatement, secondStatement, factors, openQuestion] = fields;
  if (!category || fields.length !== 7 || fields.some(value => !value) || titles.has(title)) {
    throw new Error("模板字段不全或标题重复：" + line);
  }

  const content = publishSchema.parse({
    title,
    description: "您好！本问卷面向在校大学生，旨在了解“" + title.replace(/^大学生/, "").replace(/调查$/, "") +
      "”的相关情况。填写约需 2 分钟，参与自愿。请按实际情况作答，勿填写姓名、学号、联系方式等可识别个人身份的信息。",
    questions: [
      question("single", "你目前就读的年级是？", grades),
      question("single", behavior, choices.split("／")),
      question("single", firstStatement + "。", scale),
      question("single", secondStatement + "。", scale),
      question("multiple", "以下哪些因素影响了你在这方面的体验或选择？（可多选，无相关情况可跳过）", [...factors.split("／"), "其他"], false),
      question("text", openQuestion, [], false)
    ]
  });
  const id = "builtin-" + createHash("sha256").update(title).digest("hex").slice(0, 24);
  categories.get(category).push({ id, content });
  titles.add(title);
}

if (categories.size !== 10 || titles.size !== 100 || [...categories.values()].some(items => items.length !== 10)) {
  throw new Error("预置模板应为 10 个分类，每类 10 份。");
}

const db = new PrismaClient();
try {
  const created = await db.$transaction(async tx => {
    let count = 0;
    for (const [name, templates] of categories) {
      const { id: categoryId } = await tx.category.upsert({ where: { name }, create: { name }, update: {} });
      const existing = await tx.template.findMany({ where: { categoryId }, select: { content: true } });
      const existingTitles = new Set(existing.map(({ content }) => content.title));
      const batch = templates.filter(({ content }) => !existingTitles.has(content.title));
      const result = await tx.template.createMany({
        skipDuplicates: true,
        data: batch.map(template => ({ ...template, categoryId, active: true }))
      });
      count += result.count;
    }
    return count;
  }, { timeout: 30000 });
  console.log("已校验 " + titles.size + " 份模板，本次上架 " + created + " 份。");
} finally {
  await db.$disconnect();
}
