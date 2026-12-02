import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { InputError } from "./security";

export function respond(error: unknown) {
  if (error instanceof InputError) return Response.json({ error: error.message }, { status: error.status });
  if (error instanceof ZodError) return Response.json({ error: error.issues[0]?.code === "custom" ? error.issues[0].message : "请检查输入格式、长度和必填字段" }, { status: 400 });
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return Response.json({error:"该记录已存在"}, {status:409});
  console.error(error);
  return Response.json({ error: "操作失败，请稍后重试" }, { status: 500 });
}
export async function json(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  const configured = process.env.APP_URL ? new URL(process.env.APP_URL).origin : "";
  if (origin && origin !== configured && new URL(origin).host !== host) throw new InputError("请求来源无效", 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new InputError("请求格式错误", 415);
  const body = await request.text();
  if (body.length > 1_000_000) throw new InputError("请求内容过长", 413);
  try { return JSON.parse(body); } catch { throw new InputError("JSON 格式错误"); }
}
