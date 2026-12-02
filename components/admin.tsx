"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, FolderOpen, KeyRound, Plus, Sparkles, Ticket, Upload, Users } from "lucide-react";
import { Draft, formatDate } from "@/lib/survey";
import { action, copyInput, Feedback, useAction } from "./client";

type Props={
  users:{id:string;email:string;active:boolean;createdAt:Date}[];
  categories:{id:string;name:string}[];
  templates:{id:string;categoryId:string;active:boolean;content:Draft}[];
  vouchers:{id:string;hint:string;code:string|null;maxCount:number;usedCount:number|null;createdAt:Date;redeemedAt:Date|null;deletedAt:Date|null}[];
  settings:{endpoint:string;model:string;dailyLimit:number}|null;
  trial:{code:string;maxCount:number;expiresAt:Date}|null;
};
const tabs=[{key:"users",label:"用户管理",Icon:Users},{key:"templates",label:"分类与模板",Icon:FolderOpen},{key:"ai",label:"AI 配置",Icon:Sparkles},{key:"vouchers",label:"兑换码",Icon:Ticket}];
const example={title:"大学生学习习惯调查",description:"本问卷用于论文调研。",questions:[{title:"你通常在何时集中学习？",type:"single",required:true,options:["上午","下午","晚上"]},{title:"你对学习安排有哪些建议？",type:"text",required:false}]};
export function Admin({users,categories,templates,vouchers,settings,trial}:Props) {
  const [tab,setTab]=useState("users");
  return <div className="stack"><nav className="segmented admin-tabs" aria-label="管理模块">{tabs.map(({key,label,Icon})=><button className={tab===key?"active":""} aria-pressed={tab===key} key={key} onClick={()=>setTab(key)}><Icon size={17}/>{label}</button>)}</nav>
    {tab==="users"&&<UsersPanel users={users}/>}
    {tab==="templates"&&<TemplatesPanel categories={categories} templates={templates}/>}
    {tab==="ai"&&<AiPanel settings={settings}/>}
    {tab==="vouchers"&&<><TrialVoucherPanel trial={trial}/><VouchersPanel vouchers={vouchers}/></>}
  </div>;
}
function UsersPanel({users}:Pick<Props,"users">) {
  const [query,setQuery]=useState("");const task=useAction();const router=useRouter();
  return <section className="panel content-panel stack"><div className="spread wrap"><h2>注册用户</h2><input className="search" aria-label="搜索邮箱" placeholder="搜索邮箱" value={query} onChange={e=>setQuery(e.target.value)}/></div>
    <Feedback {...task}/>{users.filter(u=>u.email.includes(query.trim().toLowerCase())).map(u=>
      <article className="admin-item" key={u.id}><div><strong>{u.email}</strong><small>{formatDate(u.createdAt)}</small></div><span className={u.active?"tag live":"tag"}>{u.active?"正常":"停用"}</span>
        <button className="button outline" disabled={task.busy} onClick={()=>task.run(async()=>{await action("user-status",{id:u.id,active:!u.active});router.refresh();},"账号状态已更新")}>{u.active?"停用":"恢复"}</button></article>)}
    {!users.some(u=>u.email.includes(query.trim().toLowerCase()))&&<p className="muted">没有匹配的用户。</p>}
  </section>;
}
function TemplatesPanel({categories,templates}:Pick<Props,"categories"|"templates">) {
  const router=useRouter();const task=useAction();
  const [selected,setSelected]=useState("");
  const [categoryId,setCategoryId]=useState("");
  const [content,setContent]=useState("");
  return <div className="stack"><section className="panel content-panel stack"><h2>问卷分类</h2>
    <form className="input-row" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const name=new FormData(form).get("name");
      task.run(async()=>{await action("category",{name});form.reset();router.refresh();},"分类已创建");}}>
      <input name="name" required maxLength={80} placeholder="分类名称" aria-label="新分类名称"/><button className="button outline" disabled={task.busy}><Plus size={16}/>添加分类</button>
    </form>
    {categories.map(c=><form key={c.id} className="input-row" onSubmit={e=>{e.preventDefault();const name=new FormData(e.currentTarget).get("name");
      task.run(async()=>{await action("rename-category",{id:c.id,name});router.refresh();},"分类已更新");}}>
      <input name="name" required maxLength={80} defaultValue={c.name} aria-label={"编辑分类 "+c.name}/><button className="button ghost" disabled={task.busy}>保存名称</button>
    </form>)}
  </section>
  <section className="panel content-panel stack"><div className="spread wrap"><h2>{selected?"编辑模板":"上传问卷模板"}</h2>{selected&&<button className="button ghost" onClick={()=>{setSelected("");setContent("");setCategoryId("");}}>新建模板</button>}</div>
    <form className="stack" onSubmit={e=>{e.preventDefault();task.run(async()=>{
      let parsed:unknown;try{parsed=JSON.parse(content);}catch{throw new Error("请检查模板 JSON 格式");}
      await action("template",{id:selected||undefined,categoryId:categoryId||categories[0]?.id,content:parsed});
      router.refresh();setSelected("");setContent("");setCategoryId("");
    },"模板已保存");}}>
      <label>所属分类<select value={categoryId||categories[0]?.id||""} onChange={e=>setCategoryId(e.target.value)} required><option value="" disabled>请先添加分类</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>模板文件（JSON）<input type="file" accept=".json,application/json" onChange={e=>{const file=e.target.files?.[0];if(file) task.run(async()=>{if(file.size>1_000_000) throw new Error("文件不能超过 1 MB");setContent(await file.text());});}}/></label>
      <label>模板内容<textarea rows={8} value={content} required onChange={e=>setContent(e.target.value)} placeholder="上传文件，或粘贴 JSON 内容"/></label>
      <div className="row"><button className="button primary" disabled={task.busy || !categories.length}><Upload size={16}/>保存模板</button><button type="button" className="button outline" onClick={()=>setContent(JSON.stringify(example,null,2))}>载入示例</button></div>
    </form>
    <Feedback {...task}/>
    {templates.map(t=><article className="admin-item" key={t.id}><div><strong>{t.content.title}</strong><small>{categories.find(c=>c.id===t.categoryId)?.name} · {t.content.questions.length} 道题</small></div>
      <button className="button ghost" onClick={()=>{setSelected(t.id);setCategoryId(t.categoryId);setContent(JSON.stringify(t.content,null,2));}}>编辑</button>
      <button className={t.active?"button outline":"button primary"} disabled={task.busy} onClick={()=>task.run(async()=>{await action("template-status",{id:t.id,active:!t.active});router.refresh();},t.active?"已下架":"已上架")}>{t.active?"下架":"上架"}</button></article>)}
  </section></div>;
}
function AiPanel({settings}:Pick<Props,"settings">) {
  const task=useAction();const router=useRouter();
  return <form className="panel stack content-panel narrow" onSubmit={e=>{
    e.preventDefault();const form=e.currentTarget;
    const submit=(e.nativeEvent as SubmitEvent).submitter;
    const name=submit?.getAttribute("value")==="test"?"ai-test":"ai-settings";
    const input=Object.fromEntries(new FormData(form));
    task.run(async()=>{await action(name,{...input,dailyLimit:Number(input.dailyLimit)});if(name==="ai-settings"){(form.elements.namedItem("key") as HTMLInputElement).value="";router.refresh();}},name==="ai-test"?"AI 连接测试通过":"AI 配置已保存");
  }}><h2><KeyRound size={19}/> DeepSeek / 兼容接口</h2><label>HTTPS 接口地址<input type="url" name="endpoint" required defaultValue={settings?.endpoint??"https://api.deepseek.com"}/></label>
    <label>模型名称<input name="model" required defaultValue={settings?.model??"deepseek-chat"}/></label>
    <label>API 密钥<input name="key" type="password" required={!settings} autoComplete="new-password" placeholder={settings?"留空沿用已保存密钥":"输入 API 密钥"}/></label>
    <label>每个用户每日调用上限<input name="dailyLimit" type="number" required min={1} max={500} defaultValue={settings?.dailyLimit??10}/></label>
    <Feedback {...task}/><div className="row"><button className="button primary" disabled={task.busy}>保存配置</button><button className="button outline" value="test" disabled={task.busy}>测试连接</button></div></form>;
}
function TrialVoucherPanel({trial}:Pick<Props,"trial">) {
  const router = useRouter();
  const task = useAction();
  const input = useRef<HTMLInputElement>(null);
  const valid = trial && new Date(trial.expiresAt).getTime() > Date.now();
  return <section className="panel content-panel stack">
    <h2>体验兑换码</h2>
    <p className="muted">每份问卷可体验一次。生成新码后，之前的体验码立即失效。</p>
    {trial && <>
      <div className="row"><span className={valid?"tag live":"tag"}>{valid?"有效":"已过期"}</span>
        <span>{trial.maxCount} 份 · 到期于 {formatDate(trial.expiresAt)}</span></div>
      {valid && <div className="voucher-actions">
        <input ref={input} readOnly aria-label="当前体验兑换码" value={trial.code} onFocus={event=>event.currentTarget.select()}/>
        <button className="button outline" disabled={task.busy} onClick={()=>task.run(()=>copyInput(input.current),"体验兑换码已复制")}><Copy size={16}/>复制体验码</button>
      </div>}
    </>}
    <form className="stack" onSubmit={event=>{
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      task.run(async()=>{
        const expiresAt = new Date(String(fields.get("expiry")) + "+08:00");
        if (!Number.isFinite(expiresAt.getTime()) || expiresAt <= new Date()) throw new Error("请选择未来的到期时间");
        await action("trial-voucher",{maxCount:Number(fields.get("count")),expiresAt:expiresAt.toISOString()});
        router.refresh();
      },"体验兑换码已生成");
    }}>
      <div className="form-grid">
        <label>每份问卷可体验的答卷份数<input type="number" name="count" min={1} max={10000} required defaultValue={trial?.maxCount}/></label>
        <label>到期时间（北京时间）<input type="datetime-local" name="expiry" required/></label>
      </div>
      <div><button className="button primary" disabled={task.busy}><Plus size={16}/>{valid?"生成并替换体验码":"生成体验兑换码"}</button></div>
    </form>
    <Feedback {...task}/>
  </section>;
}

function VouchersPanel({vouchers}:Pick<Props,"vouchers">) {
  const task=useAction();const router=useRouter();
  return <section className="panel content-panel stack"><h2>一次性兑换码</h2><form className="form-grid" onSubmit={e=>{
    e.preventDefault();const maxCount=Number(new FormData(e.currentTarget).get("count"));
    task.run(async()=>{await action("voucher",{maxCount});router.refresh();},"兑换码已生成");
  }}><label>当前兑换码最高可以填写问卷数<input name="count" type="number" min={1} max={10000} required placeholder="例如 100"/></label><button className="button primary align-end" disabled={task.busy}><Plus size={16}/>生成兑换码</button></form>
    <Feedback {...task}/>
    {vouchers.map(v=><VoucherRow key={v.id} voucher={v}/>)}
    {!vouchers.length && <p className="muted">暂无兑换码。</p>}
  </section>;
}

function VoucherRow({voucher:v}:{voucher:Props["vouchers"][number]}) {
  const task=useAction();const router=useRouter();
  const codeInput=useRef<HTMLInputElement>(null);
  return <article className="voucher-item">
    <div className="spread wrap">
      <div className="row"><strong>上限 {v.maxCount} 份</strong><span className={v.redeemedAt?"tag":"tag live"}>{v.redeemedAt?"已使用":"未使用"}</span>{v.deletedAt && <span className="tag">已删除</span>}</div>
      <small>{v.redeemedAt?`已兑换 ${v.usedCount} 份 · ${formatDate(v.redeemedAt)}`:formatDate(v.createdAt)}</small>
    </div>
    <div className="voucher-actions">
      {v.code ? <input ref={codeInput} readOnly aria-label="完整兑换码" value={v.code} onFocus={e=>e.target.select()}/> :
        <small>尾号 {v.hint}{!v.deletedAt && " · 旧码仅保存了尾号"}</small>}
      {v.code && <button className="button outline" disabled={task.busy} onClick={()=>task.run(()=>copyInput(codeInput.current),"兑换码已复制")}><Copy size={16}/>复制兑换码</button>}
      {!v.deletedAt && <button className="button ghost" disabled={task.busy} onClick={()=>{if(window.confirm("删除此兑换码？")) task.run(async()=>{await action("voucher-delete",{id:v.id});router.refresh();},"兑换码已删除");}}>删除</button>}
    </div>
    <Feedback {...task}/>
  </article>;
}
