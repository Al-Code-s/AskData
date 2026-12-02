"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export async function action<T = Record<string, unknown>>(name:string,data:Record<string,unknown> = {}) {
  const response = await fetch("/api/action",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:name,data})});
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "操作失败");
  return body as T;
}
export async function copyInput(input: HTMLInputElement | null) {
  if (!input) return;
  if (navigator.clipboard) {
    try { await navigator.clipboard.writeText(input.value); return; } catch {}
  }
  input.focus();
  input.select();
  if (!document.execCommand("copy")) throw new Error("请长按已选中的文本进行复制");
}
export function useAction() {
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [failed,setFailed] = useState(false);
  async function run(work:()=>Promise<void>,success = "") {
    if (busy) return;
    setBusy(true);setMessage("");setFailed(false);
    try { await work();setMessage(success); }
    catch (error) { setMessage((error as Error).message);setFailed(true); }
    finally { setBusy(false); }
  }
  return {busy,run,message,failed};
}
export function Feedback({message,failed}:{message:string;failed:boolean}) {
  return message ? <p className={failed ? "feedback error" : "feedback"} role={failed ? "alert" : "status"}>{message}</p> : null;
}
export function Logout() {
  const router = useRouter();
  const task = useAction();
  return <><button className="button ghost" disabled={task.busy} onClick={()=>task.run(async()=>{await action("logout");router.push("/");router.refresh();})}>退出</button><Feedback {...task}/></>;
}
