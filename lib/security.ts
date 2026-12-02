import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "./db";

export const sha = (value: string) => createHash("sha256").update(value).digest("hex");
export class InputError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
function secret() {
  const value = process.env.APP_SECRET;
  if (!value || value.length < 32) throw new InputError("请在服务端配置至少 32 字符的 APP_SECRET", 503);
  return value;
}
export const sign = (value: string) => createHmac("sha256", secret()).update(value).digest("hex");
export function encrypt(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(sha(secret()), "hex"), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map(b => b.toString("hex")).join(".");
}
export function decrypt(value: string) {
  const [iv, tag, encrypted] = value.split(".").map(x => Buffer.from(x, "hex"));
  const cipher = createDecipheriv("aes-256-gcm", Buffer.from(sha(secret()), "hex"), iv);
  cipher.setAuthTag(tag);
  return Buffer.concat([cipher.update(encrypted), cipher.final()]).toString("utf8");
}
export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(password, salt, 64).toString("hex");
}
export function verifyHash(password: string, hash?: string) {
  const [salt, digest] = (hash ?? "00000000000000000000000000000000:" + "0".repeat(128)).split(":");
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(digest, "hex"));
}
const name = "askdata_session";
export async function currentUser() {
  const token = (await cookies()).get(name)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { tokenHash: sha(token) }, include: { user: true } });
  return session && session.expiresAt > new Date() && session.user.active ? session.user : null;
}
export async function authenticate(admin = false) {
  const user = await currentUser();
  if (!user) throw new InputError("请先登录", 401);
  if (admin && !user.admin) throw new InputError("需要管理员权限", 403);
  return user;
}
export async function startSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 7 * 86_400_000);
  await db.session.create({ data: { userId, expiresAt, tokenHash: sha(token) } });
  (await cookies()).set(name, token, { httpOnly: true, sameSite: "lax", secure: process.env.APP_URL?.startsWith("https://") ?? process.env.NODE_ENV === "production", path: "/", expires: expiresAt });
}
export async function endSession() {
  const jar = await cookies();
  const token = jar.get(name)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha(token) } });
  jar.delete(name);
}
export function clientIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
}
export async function limit(bucket: string, key: string, maximum: number, interval: number) {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + interval);
  const hash = sha(bucket + ":" + key);
  const count = await db.$transaction(async tx => {
    await tx.$executeRaw`INSERT INTO RateLimit (\`key\`, count, expiresAt) VALUES (${hash}, 1, ${expiresAt})
      ON DUPLICATE KEY UPDATE count = IF(expiresAt <= ${now}, 1, count + 1), expiresAt = IF(expiresAt <= ${now}, ${expiresAt}, expiresAt)`;
    return (await tx.rateLimit.findUniqueOrThrow({ where: { key: hash } })).count;
  });
  if (count > maximum) throw new InputError("操作过于频繁，请稍后再试", 429);
}
