import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BarChart3, ClipboardCheck, Users } from "lucide-react";
import { Shell } from "@/components/shell";
import { AutoRefresh, Downloads, Redeem } from "@/components/results";
import { db } from "@/lib/db";
import { accepts } from "@/lib/records";
import { reportVersions } from "@/lib/report";
import { formatDate, questionStats } from "@/lib/survey";
import { currentUser } from "@/lib/security";

export default async function Results({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{v?:string;p?:string}>}) {
  const user=await currentUser();
  if (!user) redirect("/auth");
  const id=(await params).id;
  const survey=await db.survey.findFirst({where:{id,ownerId:user.id}});
  if(!survey) notFound();
  const versions=await reportVersions(id);
  if (!versions.length) redirect("/workspace/surveys/"+id);
  const query=await searchParams;
  const current=versions.find(v=>v.id===query.v) ?? versions[0];
  const pageCount=Math.max(1,Math.ceil(current.rows.length/20));
  const page=Math.min(pageCount,Math.max(1,Number.parseInt(query.p??"",10)||1));
  const rows=current.rows.slice().reverse().slice((page-1)*20,page*20);
  const stats=questionStats(current.draft,current.rows);
  const generated=current.rows.filter(r=>r.generated).length;
  const path="/workspace/surveys/"+id+"/results";
  return <Shell user={user} active="workspace"><div className="page-heading"><div><Link className="back" href={"/workspace/surveys/"+id}>返回编辑问卷</Link><h1>{current.draft.title}</h1><p>回收统计 · {accepts(survey)?"回收中，每 15 秒更新":"已停止收集"}</p></div><AutoRefresh enabled={accepts(survey)}/></div>
    <div className="metrics">{[{Icon:ClipboardCheck,label:"全部版本答卷",value:versions.reduce((sum,v)=>sum+v.rows.length,0)},{Icon:BarChart3,label:"当前版本答卷",value:current.rows.length},{Icon:Users,label:"当前版本受访者提交",value:current.rows.length-generated}].map(({Icon,label,value})=><div className="panel metric" key={label}><span className="icon-tile"><Icon size={20}/></span><div><p>{label}</p><strong>{value}</strong></div></div>)}</div>
    <div className="stack">
      <div className="panel content-panel spread wrap"><div className="row"><b>问卷版本</b>{versions.map(v=><Link href={path+"?v="+v.id} key={v.id} className={v.id===current.id?"tag live":"tag"}>V{v.number} · {v.rows.length} 份</Link>)}</div><Downloads id={id} version={current.id}/></div>
      <Redeem id={id}/>
      <div className="section-title"><BarChart3 size={20}/><h2>题目统计</h2></div>
      {stats.map((stat,i)=><section className="panel content-panel stack" key={stat.question.id}><h3>{i+1}. {stat.question.title}</h3><small>有效作答 {stat.total} 人{stat.question.type==="multiple"?" · 占比以有效作答人数为分母":""}</small>
        {stat.options.map(o=>{
          const ratio=stat.total?o.count/stat.total*100:0;
          return <div className="chart-row" key={o.id}><div className="spread"><span>{o.label}</span><small>{o.count} 人 · {ratio.toFixed(1)}%</small></div><progress aria-label={o.label} max={100} value={ratio}/></div>;
        })}
        {!!stat.texts.length && <details><summary>查看问答内容</summary><ul className="open-answers">{stat.texts.slice(0,30).map((t,index)=><li key={index}>{t}</li>)}</ul>{stat.texts.length>30 && <p>此处显示前 30 条，完整内容可在答卷明细或导出文件查看。</p>}</details>}
      </section>)}
      <div className="section-title"><ClipboardCheck size={20}/><h2>答卷明细</h2></div>
      <div className="panel content-panel stack">{!rows.length && <p className="muted">当前版本暂无答卷。</p>}{rows.map((r,i)=><details key={r.id} className="response"><summary><span>答卷 {current.rows.length-(page-1)*20-i}</span><small>{formatDate(r.createdAt)} · {r.generated?"系统生成":"受访者"}</small></summary>
        <dl>{current.draft.questions.map((q,index)=>{
          const value=r.answers[q.id];
          const display=q.type==="text"?value:q.options.filter(o=>Array.isArray(value)?value.includes(o.id):value===o.id).map(o=>o.label).join("、");
          return <div key={q.id}><dt>{index+1}. {q.title}</dt><dd>{display || "未作答"}</dd></div>;
        })}</dl></details>)}
        {pageCount>1 && <div className="row">{page>1&&<Link className="button outline" href={path+"?v="+current.id+"&p="+(page-1)}>上一页</Link>}<small>{page} / {pageCount} 页</small>{page<pageCount&&<Link className="button outline" href={path+"?v="+current.id+"&p="+(page+1)}>下一页</Link>}</div>}
      </div>
    </div>
  </Shell>;
}
