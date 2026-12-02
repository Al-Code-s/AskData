import { PrismaClient } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 12 || password.length > 128) {
  console.error("请在 .env 中设置 ADMIN_EMAIL 和 12–128 字符的 ADMIN_PASSWORD。");
  process.exit(1);
}
const db = new PrismaClient();
try {
  const existing = await db.user.findUnique({where:{email}});
  if (existing && !existing.admin) throw new Error("该邮箱已被普通用户占用，请给管理员使用独立邮箱。");
  const salt = randomBytes(16).toString("hex");
  const passwordHash = salt + ":" + scryptSync(password, salt, 64).toString("hex");
  await db.$transaction([
    db.user.upsert({where:{email}, create:{email,passwordHash,admin:true}, update:{passwordHash,active:true}}),
    ...(existing ? [db.session.deleteMany({where:{userId:existing.id}})] : [])
  ]);
  console.log("管理员账号已就绪。");
} finally {
  await db.$disconnect();
}
