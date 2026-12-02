"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Mail } from "lucide-react";
import { useState } from "react";
import { action, Feedback, useAction } from "./client";
export function AuthForm({mode}:{mode:"login"|"register"|"reset"}) {
  const router = useRouter();
  const [email,setEmail] = useState("");
  const [sent,setSent] = useState(false);
  const task = useAction();
  const emailTask = useAction();
  const title = mode === "login" ? "登录问数通" : mode === "register" ? "创建账号" : "重置密码";
  return <section className="auth-card panel"><span className="icon-tile"><Mail size={22}/></span><h1>{title}</h1>
    <form className="stack" onSubmit={e=>{
      e.preventDefault();const data = Object.fromEntries(new FormData(e.currentTarget));
      task.run(async()=>{
        const result = await action<{path?:string}>(mode,data);
        router.push(result.path ?? (mode==="register"?"/workspace":"/auth"));
        router.refresh();
      });
    }}>
      <label>邮箱<input name="email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com"/></label>
      {mode!=="login" && <label>验证码<span className="input-row"><input name="code" inputMode="numeric" pattern="[0-9]{6}" required autoComplete="one-time-code" placeholder="6 位数字"/>
        <button type="button" className="button outline" disabled={emailTask.busy || !email} onClick={()=>emailTask.run(async()=>{await action("email",{email,purpose:mode});setSent(true);},"如果邮箱符合条件，验证码将发送到邮箱。")}>{sent?"重新发送":"发送验证码"}</button></span></label>}
      <Feedback {...emailTask}/>
      <label>{mode==="reset"?"新密码":"密码"}<input name="password" type="password" minLength={8} maxLength={128} required autoComplete={mode==="login"?"current-password":"new-password"} placeholder={mode==="login"?"输入密码":"至少 8 个字符"}/></label>
      <Feedback {...task}/><button className="button primary" disabled={task.busy}>{task.busy?"请稍候…":title}<ArrowRight size={17}/></button>
    </form>
    <div className="auth-links">{mode==="login"?<><Link href="/auth?mode=register">注册账号</Link><Link href="/auth?mode=reset">忘记密码</Link></>:<Link href="/auth">返回登录</Link>}</div>
  </section>;
}
