"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, BarChart3, Eye, Link2, Plus, Save, Send, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Draft, Question } from "@/lib/survey";
import { Answer, newId } from "./answer";
import { action, copyInput, Feedback, useAction } from "./client";

const title = {single:"单选题",multiple:"多选题",text:"问答题"};
const initOptions = () => [{id:newId(),label:"",code:1},{id:newId(),label:"",code:2}];
export function Editor({id,draft:initial,deadline:initialDate,slug,published,open,qr,base}:{id:string;draft:Draft;deadline:string|null;slug:string;published:boolean;open:boolean;qr:string|null;base:string}) {
  const [draft,setDraft] = useState(initial);
  const [deadline,setDeadline] = useState(initialDate ? initialDate.slice(0,16) : "");
  const [preview,setPreview] = useState(false);
  const [showShare,setShowShare] = useState(false);
  const shareInput = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const task = useAction();
  const shareTask = useAction();
  const link = base + "/s/" + slug;
  function edit(index:number,patch:Partial<Question>) {
    setDraft(d=>({...d,questions:d.questions.map((q,i)=>index===i?{...q,...patch}:q)}));
  }
  function move(index:number,delta:number) {
    setDraft(d=>{
      const questions=[...d.questions];
      [questions[index],questions[index+delta]]=[questions[index+delta],questions[index]];
      return {...d,questions};
    });
  }
  function persist(mode:"save"|"publish") {
    task.run(async()=>{
      await action(mode,{id,draft,deadline:deadline ? new Date(deadline+"+08:00").toISOString():null});
      if(mode==="publish") setShowShare(true);
      router.refresh();
    },mode==="save"?"草稿已保存":"问卷已发布");
  }
  return <>
    <div className="page-heading"><div><Link href="/workspace" className="back">返回我的问卷</Link><h1>编辑问卷</h1></div>
      <div className="row"><button className="button outline" onClick={()=>setPreview(p=>!p)}><Eye size={17}/>{preview?"返回编辑":"预览"}</button>
      {published && <Link className="button outline" href={`/workspace/surveys/${id}/results`}><BarChart3 size={17}/> 查看结果</Link>}</div>
    </div>
    {preview?<Answer draft={draft} preview/>:<div className="editor-grid">
      <div className="stack">
        <div className="panel content-panel stack"><label>问卷标题<input value={draft.title} maxLength={150} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
          <label>调研说明<textarea rows={3} value={draft.description} maxLength={5000} onChange={e=>setDraft({...draft,description:e.target.value})} placeholder="说明调研用途及填写方式"/></label></div>
        {draft.questions.map((q,i)=><article className="panel content-panel stack" key={q.id}>
          <div className="spread"><span className="tag">第 {i+1} 题 · {title[q.type]}</span><div className="row compact">
            <button className="icon-button" aria-label="上移题目" disabled={!i} onClick={()=>move(i,-1)}><ArrowUp size={17}/></button>
            <button className="icon-button" aria-label="下移题目" disabled={i===draft.questions.length-1} onClick={()=>move(i,1)}><ArrowDown size={17}/></button>
            <button className="icon-button danger" aria-label="删除题目" onClick={()=>setDraft(d=>({...d,questions:d.questions.filter(x=>x.id!==q.id)}))}><Trash2 size={17}/></button>
          </div></div>
          <label>题目<input value={q.title} maxLength={500} onChange={e=>edit(i,{title:e.target.value})} placeholder="输入题目"/></label>
          {q.type!=="text" && <div className="stack small-gap">{q.options.map((o,j)=><div className="option-editor" key={o.id}>
            <input aria-label={`选项 ${j+1}`} placeholder={`选项 ${j+1}`} maxLength={250} value={o.label} onChange={e=>edit(i,{options:q.options.map(x=>x.id===o.id?{...x,label:e.target.value}:x)})}/>
            <input aria-label={`选项 ${j+1} 编码`} title="选项编码" type="number" min="1" max="9999" value={o.code} onChange={e=>edit(i,{options:q.options.map(x=>x.id===o.id?{...x,code:Number(e.target.value)}:x)})}/>
            <button className="icon-button danger" aria-label="删除选项" onClick={()=>edit(i,{options:q.options.filter(x=>x.id!==o.id)})}><Trash2 size={16}/></button>
          </div>)}<div><button className="button ghost" disabled={q.options.length>=30} onClick={()=>{const taken=new Set(q.options.map(o=>o.code));let code=1;while(taken.has(code)) code++;edit(i,{options:[...q.options,{id:newId(),label:"",code}]});}}><Plus size={16}/>添加选项</button></div></div>}
          <label className="check"><input type="checkbox" checked={q.required} onChange={e=>edit(i,{required:e.target.checked})}/>必答题</label>
        </article>)}
        <div className="panel content-panel stack"><h2>添加题目</h2><div className="row">{(Object.keys(title) as Question["type"][]).map(type=><button key={type} className="button outline" disabled={draft.questions.length>=80} onClick={()=>setDraft(d=>({...d,questions:[...d.questions,{id:newId(),type,title:"",required:true,options:type==="text"?[]:initOptions()}]}))}><Plus size={16}/>{title[type]}</button>)}</div></div>
      </div>
      <aside className="stack editor-tools"><div className="panel content-panel stack"><h2>发布设置</h2><label>截止时间（北京时间）<input type="datetime-local" value={deadline} onChange={e=>setDeadline(e.target.value)}/></label>
        <Feedback {...task}/><button className="button primary" disabled={task.busy} onClick={()=>persist("publish")}><Send size={17}/>{published?"更新发布":"发布问卷"}</button>
        <button className="button outline" disabled={task.busy} onClick={()=>persist("save")}><Save size={17}/>保存草稿</button>
        {open && <button className="button ghost" disabled={task.busy} onClick={()=>{if(window.confirm("停止公开收集这份问卷？")) task.run(async()=>{await action("close",{id});router.refresh();},"已停止收集");}}>停止收集</button>}
      </div>
      {published && <div className="panel content-panel stack"><button className="button outline" onClick={()=>setShowShare(x=>!x)}><Link2 size={17}/> {showShare?"收起分享":"分享问卷"}</button>
        {showShare && <><label>公开链接<input ref={shareInput} readOnly value={link} onFocus={e=>e.target.select()}/></label>
        <div className="row"><button className="button outline" onClick={()=>shareTask.run(()=>copyInput(shareInput.current),"链接已复制")}>复制链接</button><a className="button ghost" href={link} target="_blank" rel="noreferrer">打开问卷</a></div>
        {qr && <><img className="qr" src={qr} alt="问卷二维码" width={180} height={180}/><a download="问卷二维码.png" className="button outline" href={qr}>下载二维码</a></>}<Feedback {...shareTask}/></>}
      </div>}
      </aside>
    </div>}
  </>;
}
