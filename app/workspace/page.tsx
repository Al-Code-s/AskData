import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, BarChart3, ClipboardList, FileText, Radio, Sparkles } from "lucide-react";
import { Shell } from "@/components/shell";
import { CreateSurvey, DeleteSurvey } from "@/components/create";
import { Redeem } from "@/components/results";
import { currentUser } from "@/lib/security";
import { db } from "@/lib/db";
import { accepts } from "@/lib/records";
import { draftSchema, formatDate } from "@/lib/survey";
export default async function Workspace() {
  const user = await currentUser();
  if(!user) redirect("/auth");
  const surveys = await db.survey.findMany({where:{ownerId:user.id},orderBy:{updatedAt:"desc"},include:{versions:{select:{_count:{select:{responses:true}}}}}});
  const count = (survey:typeof surveys[number]) => survey.versions.reduce((sum,v)=>sum+v._count.responses,0);
  const metrics = [{name:"全部问卷",value:surveys.length,Icon:ClipboardList},{name:"回收中",value:surveys.filter(accepts).length,Icon:Radio},{name:"已收答卷",value:surveys.reduce((sum,s)=>sum+count(s),0),Icon:BarChart3}];
  return <Shell user={user} active="workspace"><div className="page-heading"><div><h1>我的问卷</h1><p>管理你的论文调研与答卷。</p></div>
    <div className="row">
      <CreateSurvey/>
      <Link className="button outline ai-create-button" href="/workspace/new"><Sparkles size={18}/>Al创建问卷</Link>
    </div>
  </div>
    <div className="metrics">{metrics.map(({name,value,Icon})=><div className="panel metric" key={name}><span className="icon-tile"><Icon size={20}/></span><div><p>{name}</p><strong>{value}</strong></div></div>)}</div>
    <div className="section-title"><FileText size={20}/><h2>问卷列表</h2></div>
    <div className="survey-list">{surveys.map(s=>{
      const draft = draftSchema.parse(s.draft);
      return <article className="panel survey-item" key={s.id}><Link href={"/workspace/surveys/"+s.id} className="survey-main"><span className="icon-tile"><FileText size={19}/></span><span><strong>{draft.title || "未命名问卷"}</strong><small>更新于 {formatDate(s.updatedAt)}</small></span></Link>
        <span className={accepts(s)?"tag live":"tag"}>{accepts(s)?"回收中":s.publishedAt?"已截止":"草稿"}</span>
        <div className="row survey-actions">
          <Link href={"/workspace/surveys/"+s.id+(s.publishedAt?"/results":"")} className={s.publishedAt?"button outline result-link":"button ghost"}>{s.publishedAt?`问卷结果：${count(s)} 份答卷`:"继续编辑"}<ArrowUpRight size={16}/></Link>
          <Redeem id={s.id} title={draft.title || "未命名问卷"} published={Boolean(s.publishedAt)} />
          <DeleteSurvey id={s.id} title={draft.title || "未命名问卷"} published={Boolean(s.publishedAt)} />
        </div></article>;
    })}{!surveys.length && <div className="panel empty"><span className="icon-tile"><ClipboardList size={24}/></span><h3>还没有问卷</h3><p>新建一份问卷，或从模板开始。</p><Link className="button outline" href="/workspace/templates">浏览模板</Link></div>}</div>
  </Shell>;
}
