"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Download, RefreshCw, Ticket } from "lucide-react";
import { action, Feedback, useAction } from "./client";

export function AutoRefresh({enabled}:{enabled:boolean}) {
  const router=useRouter();
  useEffect(()=>{
    if(!enabled) return;
    const timer=setInterval(()=>{if(document.visibilityState==="visible") router.refresh();},15000);
    return ()=>clearInterval(timer);
  },[enabled,router]);
  return <button className="button outline" onClick={()=>router.refresh()}><RefreshCw size={16}/>刷新</button>;
}
export function Redeem({id}:{id:string}) {
  const task=useAction();const router=useRouter();
  return <details className="panel content-panel"><summary><Ticket size={18}/> 问卷一键填写</summary>
    <form className="stack detail-form" onSubmit={e=>{
      e.preventDefault();const form=e.currentTarget;const fields=new FormData(form);
      task.run(async()=>{await action("redeem",{id,code:fields.get("code"),count:Number(fields.get("count"))});form.reset();router.refresh();},"系统生成的答卷已保存");
    }}>
      <p className="muted">使用管理员提供的一次性兑换码。填写份数须在兑换码上限内，兑换成功后该码即用完。</p>
      <div className="form-grid"><label>兑换码<input name="code" required maxLength={24} spellCheck={false} autoComplete="off" placeholder="输入 24 位兑换码"/></label><label>填写份数<input name="count" type="number" required min={1} step={1} placeholder="输入正整数"/></label></div>
      <Feedback {...task}/><div><button className="button primary" disabled={task.busy}>{task.busy?"填写中…":"确认一键填写"}</button></div>
    </form>
  </details>;
}
export function Downloads({id,version}:{id:string;version:string}) {
  const task=useAction();
  return <div className="stack small-gap"><div className="row">{[["xlsx","Excel"],["sav","SPSS"],["docx","Word"]].map(([format,label])=>
    <button key={format} className="button outline" disabled={task.busy} onClick={()=>task.run(async()=>{
      const response=await fetch(`/api/export/${id}?version=${version}&format=${format}`);
      if(!response.ok) throw new Error((await response.json()).error || "导出失败");
      const file=URL.createObjectURL(await response.blob());
      const name=response.headers.get("Content-Disposition")?.split("UTF-8''")[1];
      const link=document.createElement("a");link.href=file;link.download=name?decodeURIComponent(name):"答卷."+format;link.click();
      setTimeout(()=>URL.revokeObjectURL(file),1000);
    })}><Download size={15}/>{label}</button>)}</div><Feedback {...task}/></div>;
}
