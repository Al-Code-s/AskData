import { redirect } from "next/navigation";
import { FolderOpen, Library } from "lucide-react";
import { CreateSurvey } from "@/components/create";
import { Shell } from "@/components/shell";
import { currentUser } from "@/lib/security";
import { db } from "@/lib/db";
import { draftSchema } from "@/lib/survey";
export default async function Templates() {
  const user = await currentUser();
  if(!user) redirect("/auth");
  const categories = await db.category.findMany({
    where:{templates:{some:{active:true}}},
    orderBy:{name:"asc"},
    include:{templates:{where:{active:true},orderBy:[{updatedAt:"desc"},{id:"asc"}]}}
  });
  return <Shell user={user} active="templates"><div className="page-heading"><div><h1>模板库</h1><p>选一份论文调研模板，复制并编辑。</p></div></div>
    {categories.length ? <>
      <nav className="panel content-panel template-nav" aria-label="模板分类">
        {categories.map(category => <a key={category.id} href={"#category-" + category.id} className="button outline">{category.name}</a>)}
      </nav>
      {categories.map(category => <section className="template-section" id={"category-" + category.id}
        aria-labelledby={"heading-" + category.id} key={category.id}>
        <div className="section-title"><FolderOpen size={20}/><h2 id={"heading-" + category.id}>{category.name}</h2>
          <small>{category.templates.length} 份模板</small>
        </div>
        <div className="template-grid">{category.templates.map(template => {
          const draft = draftSchema.parse(template.content);
          return <article className="panel content-panel template-card" key={template.id}>
            <small>{draft.questions.length} 道题</small><h3>{draft.title}</h3>
            {draft.description && <p className="muted">{draft.description.split("。")[0]}。</p>}
            <CreateSurvey templateId={template.id}/>
          </article>;
        })}</div>
      </section>)}
    </> : <div className="panel empty"><span className="icon-tile"><Library size={24}/></span><h2>暂无已上架模板</h2></div>}
  </Shell>;
}
