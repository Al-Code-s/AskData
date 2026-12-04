"use client";
import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, RefreshCw, Share2, Ticket, X } from "lucide-react";
import { action, copyInput, Feedback, useAction } from "./client";

export function ShareResults({versionId,number,base,token}:{versionId:string;number:number;base:string;token:string|null}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const heading = useId();
  const router = useRouter();
  const task = useAction();
  const url = token ? base + "/r/" + token : "";
  const change = (enabled:boolean) => task.run(async()=>{
    await action("share-results",{versionId,enabled});
    router.refresh();
  },enabled?"分享已开启":"分享已关闭");
  return <>
    <button type="button" className="button outline" onClick={()=>dialog.current?.showModal()}><Share2 size={16}/>分享结果</button>
    <dialog ref={dialog} className="redeem-dialog" aria-labelledby={heading}>
      <div className="stack">
        <div className="spread"><h2 id={heading}>分享问卷结果</h2>
          <button type="button" className="icon-button" aria-label="关闭弹窗" onClick={()=>dialog.current?.close()}><X size={18}/></button>
        </div>
        <p className="muted">持有链接的人可免登录查看版本 V{number} 的汇总统计。问答原文和答卷明细仅在管理页可见。</p>
        {url ? <>
          <label>结果链接<input ref={input} readOnly value={url} onFocus={event=>event.currentTarget.select()}/></label>
          <div className="row">
            <button className="button primary" disabled={task.busy} onClick={()=>task.run(()=>copyInput(input.current),"链接已复制")}>复制链接</button>
            <a className="button outline" href={url} target="_blank" rel="noreferrer">打开分享页</a>
            <button className="button ghost" disabled={task.busy} onClick={()=>change(false)}>关闭分享</button>
          </div>
        </> : <div><button className="button primary" disabled={task.busy} onClick={()=>change(true)}>生成分享链接</button></div>}
        <Feedback {...task}/>
      </div>
    </dialog>
  </>;
}

export function AutoRefresh({enabled}:{enabled:boolean}) {
  const router=useRouter();
  useEffect(()=>{
    if(!enabled) return;
    const timer=setInterval(()=>{if(document.visibilityState==="visible") router.refresh();},15000);
    return ()=>clearInterval(timer);
  },[enabled,router]);
  return <button className="button outline" onClick={()=>router.refresh()}><RefreshCw size={16}/>刷新</button>;
}
export function Redeem({id,title,published}:{id:string;title:string;published:boolean}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [open,setOpen] = useState(false);
  const [busy,setBusy] = useState(false);
  return <>
    <button type="button" className="button outline" onClick={()=>{
      dialog.current?.showModal();
      setOpen(true);
    }}><Ticket size={16}/>问卷一键填写</button>
    <dialog ref={dialog} className="redeem-dialog" aria-labelledby={heading}
      onCancel={event=>{if(busy) event.preventDefault();}} onClose={()=>setOpen(false)}>
      <div className="stack">
        <div className="spread"><h2 id={heading}>问卷一键填写</h2>
          <button type="button" className="icon-button" aria-label="关闭弹窗" disabled={busy} onClick={()=>dialog.current?.close()}><X size={18}/></button>
        </div>
        <p className="redeem-survey-title">{title}</p>
        <div><PurchaseVoucher/></div>
        {open && (published
          ? <RedeemForm id={id} setBusy={setBusy} onClose={()=>dialog.current?.close()}/>
          : <p className="muted">请先发布这份问卷，发布后即可使用兑换码。</p>)}
      </div>
    </dialog>
  </>;
}

function PurchaseVoucher() {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  return <>
    <button type="button" className="button outline voucher-purchase" onClick={()=>dialog.current?.showModal()}>购买兑换码</button>
    <dialog ref={dialog} className="redeem-dialog" aria-labelledby={heading}>
      <div className="stack">
        <div className="spread">
          <h2 id={heading}>购买兑换码</h2>
          <button type="button" className="icon-button" aria-label="关闭购买说明" onClick={()=>dialog.current?.close()}><X size={18}/></button>
        </div>
        <div className="voucher-price">
          <span className="tag live">优惠活动</span>
          <p><strong>¥5 / 次</strong> · 最多填写 1000 份</p>
          <p className="muted">兑换后由平台自动生成模拟答卷。</p>
        </div>
        <p>扫码添加微信联系购买，或搜索微信号 <strong>kanwk1</strong>。</p>
        <Image className="voucher-qr" src="/voucher-wechat.png" alt="添加微信 kanwk1 的二维码" width={582} height={648} unoptimized/>
      </div>
    </dialog>
  </>;
}

function RedeemForm({id,setBusy,onClose}:{id:string;setBusy:(busy:boolean)=>void;onClose:()=>void}) {
  const task=useAction();const router=useRouter();
  const [trial,setTrial] = useState(false);
  const [code,setCode] = useState("");
  const [count,setCount] = useState("");
  useEffect(()=>{
    let mounted = true;
    action<{trial:unknown}>("trial-offer",{id})
      .then(result=>{if(mounted) setTrial(Boolean(result.trial));}).catch(()=>{});
    return ()=>{mounted = false;};
  },[id]);
  return <form className="stack" onSubmit={event=>{
    event.preventDefault();const form=event.currentTarget;const fields=new FormData(form);
    task.run(async()=>{
      setBusy(true);
      try {
        await action("redeem",{id,code:String(fields.get("code")).trim(),count:Number(fields.get("count"))});
        setCode("");setCount("");
        const result = await action<{trial:unknown}>("trial-offer",{id}).catch(()=>null);
        if(result) setTrial(Boolean(result.trial));
        router.refresh();
      } finally {setBusy(false);}
    },"答卷已保存");
  }}>
    <p className="muted">输入兑换码，平台找人帮你填写真实问卷。填写份数不得超过兑换码上限。兑换成功后，此码即用完。</p>
    <label>兑换码<input name="code" value={code} onChange={event=>setCode(event.target.value)} required pattern="[0-9a-fA-F]{24}" maxLength={24} spellCheck={false} autoComplete="off" placeholder="输入 24 位兑换码"/></label>
    <label>填写份数<input name="count" value={count} onChange={event=>setCount(event.target.value)} type="number" required min={1} step={1} placeholder="输入正整数"/></label>
    <Feedback {...task}/>
    <div className="row redeem-footer">
      {trial && <button type="button" className="button outline trial-button" disabled={task.busy} onClick={()=>task.run(async()=>{
        const result = await action<{trial:{code:string;maxCount:number}|null}>("trial-offer",{id,claim:true});
        if (!result.trial) {
          setTrial(false);
          throw new Error("当前问卷没有可用的体验兑换码");
        }
        setCode(result.trial.code);
        setCount(String(result.trial.maxCount));
      },"已填入体验兑换码和份数，请确认后提交")}>体验兑换码</button>}
      <button type="button" className="button outline" disabled={task.busy} onClick={onClose}>关闭</button>
      <button className="button primary" disabled={task.busy}>{task.busy?"填写中…":"确认一键填写"}</button>
    </div>
  </form>;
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
