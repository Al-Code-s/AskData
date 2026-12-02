import { randomInt } from "node:crypto";
import nodemailer from "nodemailer";
import { z } from "zod";
import { db } from "./db";
import { InputError, clientIp, hashPassword, limit, sign, startSession, verifyHash } from "./security";
const email = z.string().trim().email().max(191).transform(x => x.toLowerCase());
const password = z.string().min(8).max(128);
const purpose = z.enum(["register", "reset"]);
const minute = 60_000;

export async function sendCode(request: Request, input: unknown) {
  const { email: address, purpose: mode } = z.object({email,purpose}).parse(input);
  await limit("email-ip", clientIp(request), 12, 60 * minute);
  await limit("email-address", address, 1, minute);
  if (!process.env.SMTP_HOST || !process.env.SMTP_FROM) throw new InputError("平台尚未配置邮件服务", 503);
  const existing = await db.user.findUnique({where:{email:address}});
  if ((mode === "register" && existing) || (mode === "reset" && (!existing || existing.admin || !existing.active))) return;
  const code = String(randomInt(100000, 1000000));
  const data = { hash:sign([address,mode,code].join(":")), expiresAt: new Date(Date.now() + 10 * minute), attempts:0 };
  await db.emailCode.upsert({where:{email_purpose:{email:address,purpose:mode}},create:{email:address,purpose:mode,...data},update:data});
  const smtp = nodemailer.createTransport({
    host:process.env.SMTP_HOST, port:Number(process.env.SMTP_PORT || 587), secure:process.env.SMTP_SECURE === "true",
    auth:process.env.SMTP_USER ? {user:process.env.SMTP_USER, pass:process.env.SMTP_PASSWORD} : undefined,
    connectionTimeout:10_000, socketTimeout:15_000
  });
  try {
    await smtp.sendMail({from:process.env.SMTP_FROM,to:address,subject:"问数通邮箱验证码",text:`你的验证码是 ${code}，10 分钟内有效。`});
  } catch {
    throw new InputError("邮件发送失败，请稍后再试", 502);
  }
}
export async function changeAccount(request: Request, input: unknown, mode: "register" | "reset") {
  const {email:address,password:pwd,code} = z.object({email,password,code:z.string().regex(/^\d{6}$/)}).parse(input);
  await limit("verify-ip",clientIp(request),24,15 * minute);
  const hash = sign([address,mode,code].join(":"));
  const where = {email:address,purpose:mode,expiresAt:{gt:new Date()},attempts:{lt:5}};
  await db.emailCode.updateMany({where:{...where,hash:{not:hash}},data:{attempts:{increment:1}}});
  const user = await db.$transaction(async tx => {
    const consumed = await tx.emailCode.deleteMany({where:{...where,hash}});
    if (!consumed.count) throw new InputError("验证码错误、已过期或尝试次数过多");
    const passwordHash = hashPassword(pwd);
    if (mode === "register") return tx.user.create({data:{email:address,passwordHash}});
    const current = await tx.user.findUnique({where:{email:address}});
    if (!current?.active || current.admin) throw new InputError("无法重置该账号");
    await tx.user.update({where:{id:current.id},data:{passwordHash}});
    await tx.session.deleteMany({where:{userId:current.id}});
    return current;
  });
  if (mode === "register") await startSession(user.id);
}
export async function login(request: Request,input: unknown) {
  const {email:address,password:pwd} = z.object({email,password}).parse(input);
  await limit("login-ip", clientIp(request), 40, 15 * minute);
  await limit("login-email", address, 10, 15 * minute);
  const user = await db.user.findUnique({where:{email:address}});
  const valid = verifyHash(pwd,user?.passwordHash);
  if (!user?.active || !valid) throw new InputError("邮箱或密码不正确，或账号已停用", 401);
  await startSession(user.id);
  return user.admin ? "/admin" : "/workspace";
}
