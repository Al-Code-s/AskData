import { redirect } from "next/navigation";
import { currentUser, decrypt } from "@/lib/security";
import { db } from "@/lib/db";
import { draftSchema } from "@/lib/survey";
import { Shell } from "@/components/shell";
import { Admin } from "@/components/admin";
export default async function AdminPage() {
  const user=await currentUser();
  if(!user) redirect("/auth");
  if(!user.admin) redirect("/workspace");
  const [users,categories,templates,vouchers,settings,trial]=await Promise.all([
    db.user.findMany({where:{admin:false},select:{id:true,email:true,active:true,createdAt:true},orderBy:{createdAt:"desc"}}),
    db.category.findMany({orderBy:{name:"asc"}}),
    db.template.findMany({orderBy:{updatedAt:"desc"}}),
    db.voucher.findMany({
      orderBy:{createdAt:"desc"},
      select:{id:true,hint:true,encryptedCode:true,maxCount:true,usedCount:true,createdAt:true,redeemedAt:true,deletedAt:true}
    }),
    db.aiSettings.findUnique({where:{id:1},select:{endpoint:true,model:true,dailyLimit:true}}),
    db.trialVoucher.findUnique({where:{id:1}})
  ]);
  return <Shell user={user} active="admin"><div className="page-heading"><div><h1>管理后台</h1><p>管理账号、问卷模板、AI 连接与兑换码。</p></div></div>
    <Admin users={users} categories={categories} templates={templates.map(t=>({...t,content:draftSchema.parse(t.content)}))}
      vouchers={vouchers.map(({encryptedCode,...v})=>({
        ...v,code:encryptedCode && !v.deletedAt ? decrypt(encryptedCode) : null
      }))} settings={settings} trial={trial ? {
        code:decrypt(trial.encryptedCode),maxCount:trial.maxCount,expiresAt:trial.expiresAt
      } : null}/></Shell>;
}
