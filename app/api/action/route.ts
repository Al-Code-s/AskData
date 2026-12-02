import { z } from "zod";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { json, respond } from "@/lib/http";
import { authenticate, encrypt, endSession, InputError, sha } from "@/lib/security";
import { changeAccount, login, sendCode } from "@/lib/auth";
import { aiEndpoint, askAi, makeAiDraft } from "@/lib/ai";
import { createSurvey, generateVoucher, importDraft, owned, redeem, saveSurvey, submitResponse, trialOffer } from "@/lib/records";

export const runtime = "nodejs";
const id = z.string().min(1).max(80);
const adminActions = new Set(["user-status","category","rename-category","template","template-status","ai-settings","ai-test","voucher","voucher-delete","trial-voucher"]);

export async function POST(request:Request) {
  try {
    const { action, data } = z.object({action:z.string(),data:z.record(z.unknown()).default({})}).parse(await json(request));
    if (action === "email") { await sendCode(request,data); return Response.json({ok:true}); }
    if (action === "register" || action === "reset") { await changeAccount(request,data,action); return Response.json({ok:true}); }
    if (action === "login") return Response.json({path:await login(request,data)});
    if (action === "logout") { await endSession(); return Response.json({ok:true}); }
    if (action === "submit") { await submitResponse(request,id.parse(data.slug),data); return Response.json({ok:true}); }
    const user = await authenticate(adminActions.has(action));
    switch (action) {
      case "create": {
        const survey = await createSurvey(user.id,data);
        return Response.json({id:survey.id});
      }
      case "save":
      case "publish": {
        const survey = await saveSurvey(id.parse(data.id),user.id,data,action === "publish");
        return Response.json({slug:survey.slug});
      }
      case "close": {
        const survey = await owned(id.parse(data.id),user.id);
        await db.survey.update({where:{id:survey.id},data:{closed:true}});
        break;
      }
      case "delete-survey": {
        const removed = await db.survey.deleteMany({where:{id:id.parse(data.id),ownerId:user.id}});
        if (!removed.count) throw new InputError("找不到这份问卷",404);
        break;
      }
      case "share-results": {
        const {versionId,enabled} = z.object({versionId:id,enabled:z.boolean()}).parse(data);
        const where = {id:versionId,survey:{ownerId:user.id,publishedAt:{not:null}}};
        const token = await db.$transaction(async tx => {
          if (enabled) {
            await tx.surveyVersion.updateMany({
              where:{...where,shareToken:null},
              data:{shareToken:randomBytes(24).toString("hex")}
            });
            const version = await tx.surveyVersion.findFirst({where,select:{shareToken:true}});
            if (!version) throw new InputError("找不到这份问卷版本",404);
            return version.shareToken;
          }
          const result = await tx.surveyVersion.updateMany({where,data:{shareToken:null}});
          if (!result.count && !await tx.surveyVersion.findFirst({where,select:{id:true}})) {
            throw new InputError("找不到这份问卷版本",404);
          }
          return null;
        });
        return Response.json({token});
      }
      case "ai-draft":
        return Response.json({draft:await makeAiDraft(user.id,data)});
      case "redeem":
        await redeem(id.parse(data.id),user.id,data);
        break;
      case "trial-offer":
        return Response.json({trial:await trialOffer(id.parse(data.id),user.id,data.claim === true)});
      case "trial-voucher": {
        const {maxCount,expiresAt} = z.object({
          maxCount:z.number().int().min(1).max(10000),
          expiresAt:z.string().datetime({offset:true})
        }).parse(data);
        const expiry = new Date(expiresAt);
        if (expiry <= new Date()) throw new InputError("请选择未来的到期时间");
        const code = generateVoucher();
        await db.$executeRaw`
          INSERT INTO TrialVoucher (id, codeHash, encryptedCode, maxCount, expiresAt)
          VALUES (1, ${sha(code)}, ${encrypt(code)}, ${maxCount}, ${expiry})
          ON DUPLICATE KEY UPDATE codeHash=VALUES(codeHash), encryptedCode=VALUES(encryptedCode),
            maxCount=VALUES(maxCount), expiresAt=VALUES(expiresAt)
        `;
        break;
      }
      case "user-status": {
        const { id:userId,active } = z.object({id,active:z.boolean()}).parse(data);
        await db.$transaction(async tx => {
          const changed = await tx.user.updateMany({where:{id:userId,admin:false},data:{active}});
          if (!changed.count) throw new InputError("找不到可管理的用户",404);
          if (!active) await tx.session.deleteMany({where:{userId}});
        });
        break;
      }
      case "category":
        await db.category.create({data:{name:z.string().trim().min(1).max(80).parse(data.name)}});
        break;
      case "rename-category":
        await db.category.update({where:{id:id.parse(data.id)},data:{name:z.string().trim().min(1).max(80).parse(data.name)}});
        break;
      case "template": {
        const categoryId = id.parse(data.categoryId);
        const templateId = id.optional().parse(data.id);
        const content = importDraft(data.content);
        if (!await db.category.findUnique({where:{id:categoryId}})) throw new InputError("请选择问卷分类");
        if (templateId) await db.template.update({where:{id:templateId},data:{categoryId,content}});
        else await db.template.create({data:{categoryId,content}});
        break;
      }
      case "template-status":
        await db.template.update({where:{id:id.parse(data.id)},data:{active:z.boolean().parse(data.active)}});
        break;
      case "ai-settings":
      case "ai-test": {
        const input = z.object({endpoint:aiEndpoint,model:z.string().trim().min(1).max(150),key:z.string().trim().max(1024),dailyLimit:z.number().int().min(1).max(500)}).parse(data);
        const {key,...settings} = input;
        const previous = key ? null : await db.aiSettings.findUnique({where:{id:1}});
        if (previous && new URL(previous.endpoint).origin !== new URL(settings.endpoint).origin) {
          throw new InputError("更改 AI 服务域名时，请输入该服务的 API 密钥");
        }
        const encryptedKey = key ? encrypt(key) : previous?.encryptedKey;
        if (!encryptedKey) throw new InputError("请输入 API 密钥");
        if (action === "ai-test") {
          await askAi({...settings,encryptedKey},'只返回 JSON 对象 {"ok":true}',"测试连接");
        } else {
          await db.aiSettings.upsert({where:{id:1},create:{...settings,encryptedKey},update:{...settings,encryptedKey}});
        }
        break;
      }
      case "voucher": {
        const maxCount = z.number().int().min(1).max(10000).parse(data.maxCount);
        const code = generateVoucher();
        await db.voucher.create({data:{maxCount,codeHash:sha(code),encryptedCode:encrypt(code),hint:code.slice(-6)}});
        return Response.json({code});
      }
      case "voucher-delete":
        await db.voucher.updateMany({where:{id:id.parse(data.id),deletedAt:null},data:{deletedAt:new Date()}});
        break;
      default:
        throw new InputError("未知操作",404);
    }
    return Response.json({ok:true});
  } catch (error) { return respond(error); }
}
