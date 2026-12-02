"use client";
import { useRouter } from "next/navigation";
import { Plus, Sparkles } from "lucide-react";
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
    e.preventDefault();const source = new FormData(e.currentTarget).get("source");
    task.run(async()=>{
      const {draft} = await action<{draft:Draft}>("ai-draft",{mode,source});
      const {id} = await action<{id:string}>("create",{draft});
      router.push("/workspace/surveys/"+id);
    });
  }}><div className="segmented"><button type="button" className={mode==="generate"?"active":""} onClick={()=>setMode("generate")}>按主题生成</button><button type="button" className={mode==="parse"?"active":""} onClick={()=>setMode("parse")}>整理已有问卷</button></div>
    <label>{mode==="generate"?"论文主题与调研目标":"问卷原文"}<textarea name="source" rows={8} minLength={5} maxLength={12000} required placeholder={mode==="generate"?"例如：了解大学生线上学习的时间安排与困难，生成 10 道题。":"粘贴题目和选项，AI 会整理成可编辑的问卷。"}/></label>
    <Feedback {...task}/><div><button className="button primary" disabled={task.busy}><Sparkles size={17}/>{task.busy?"生成中…":"生成问卷草稿"}</button></div>
  </form>;
}
