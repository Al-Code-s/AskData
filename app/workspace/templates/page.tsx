import { redirect } from "next/navigation";
import { Library } from "lucide-react";
import { CreateSurvey } from "@/components/create";
import { Shell } from "@/components/shell";
import { currentUser } from "@/lib/security";
import { db } from "@/lib/db";
import { draftSchema } from "@/lib/survey";
export default async function Templates() {
  const user = await currentUser();
  if(!user) redirect("/auth");
  const templates = await db.template.findMany({where:{active:true},include:{category:true},orderBy:{updatedAt:"desc"}});
  return <Shell user={user} active="templates"><div className="page-heading"><div><h1>模板库</h1><p>选一份论文调研模板，复制并编辑。</p></div></div>
    {templates.length?<div className="template-grid">{templates.map(t=>{
      const draft=draftSchema.parse(t.content);
      return <article className="panel content-panel stack" key={t.id}><div className="row"><span className="tag">{t.category.name}</span><small>{draft.questions.length} 道题</small></div><h2>{draft.title}</h2><p className="muted">{draft.description || "可自定义题目和选项。"}</p><CreateSurvey templateId={t.id}/></article>;
    })}</div>:<div className="panel empty"><span className="icon-tile"><Library size={24}/></span><h3>暂无已上架模板</h3></div>}
  </Shell>;
}
