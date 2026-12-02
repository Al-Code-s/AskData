"use client";
import { useRouter } from "next/navigation";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { Draft } from "@/lib/survey";
import { action, Feedback, useAction } from "./client";
export function CreateSurvey({templateId}:{templateId?:string}) {
  const router = useRouter();const task = useAction();
  return <div><button className={templateId?"button outline":"button primary"} disabled={task.busy} onClick={()=>task.run(async()=>{
    const result = await action<{id:string}>("create",templateId?{templateId}:{});
    router.push("/workspace/surveys/"+result.id);
  })}>{!templateId && <Plus size={18}/>} {task.busy?"创建中…":templateId?"使用模板":"新建问卷"}</button><Feedback {...task}/></div>;
}
export function AiCreate() {
  const router = useRouter();const task = useAction();
  const [mode,setMode] = useState("generate");
  return <form className="panel stack content-panel narrow" onSubmit={e=>{
    e.preventDefault();const fields = new FormData(e.currentTarget);
    const source = fields.get("source");
    const rawCount = fields.get("questionCount");
    task.run(async()=>{
      const {draft} = await action<{draft:Draft}>("ai-draft",{mode,source,questionCount:rawCount ? Number(rawCount) : undefined});
      const {id} = await action<{id:string}>("create",{draft});
      router.push("/workspace/surveys/"+id);
    });
  }}><div className="segmented"><button type="button" className={mode==="generate"?"active":""} onClick={()=>setMode("generate")}>按主题生成</button><button type="button" className={mode==="parse"?"active":""} onClick={()=>setMode("parse")}>整理已有问卷</button></div>
    <label>{mode==="generate"?"论文主题与调研目标":"问卷原文"}<textarea name="source" rows={8} minLength={5} maxLength={12000} required placeholder={mode==="generate"?"例如：调查近半年参观过博物馆的游客，了解他们对语音导览和展品说明的体验。":"粘贴题目和选项，AI 会整理成可编辑的问卷。"}/></label>
    {mode==="generate" && <label>指定题数（选填）<input name="questionCount" type="number" min={1} max={80} step={1} placeholder="留空时默认 12–18 题"/></label>}
    <Feedback {...task}/><div><button className="button primary" disabled={task.busy}><Sparkles size={17}/>{task.busy?"生成中…":"生成问卷草稿"}</button></div>
  </form>;
}
export function DeleteSurvey({id,title,published}:{id:string;title:string;published:boolean}) {
  const router = useRouter();
  const task = useAction();
  return <div><button type="button" className="button outline danger" aria-label={"删除问卷 " + title} disabled={task.busy}
    onClick={()=>{
      const consequences = published ? "公开链接将失效，关联答卷也会永久删除。" : "删除后无法恢复。";
      if (window.confirm(`删除「${title}」？${consequences}`)) {
        task.run(async()=>{await action("delete-survey",{id});router.refresh();});
      }
    }}><Trash2 size={16}/>{task.busy?"删除中…":"删除"}</button><Feedback {...task}/></div>;
}
