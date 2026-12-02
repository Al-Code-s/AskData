import Link from "next/link";
import { ArrowUpRight, ClipboardList, LayoutGrid, Library, Shield } from "lucide-react";
import { Logout } from "./client";
export function Brand() {
  return <Link className="brand" href="/"><span className="brand-icon"><ClipboardList size={20}/></span>问数通</Link>;
}
export function Shell({user,active,children}:{user:{email:string;admin:boolean};active:string;children:React.ReactNode}) {
  return <div className="app-shell"><header className="app-top"><Brand/><div className="account"><span className="account-email">{user.email}</span><Logout/></div></header>
    <aside className="sidebar"><p className="nav-label">我的工作台</p><nav aria-label="工作台导航">
      <Link className={active==="workspace"?"selected":""} href="/workspace"><LayoutGrid size={18}/>我的问卷</Link>
      <Link className={active==="templates"?"selected":""} href="/workspace/templates"><Library size={18}/>模板库</Link>
      {user.admin && <Link className={active==="admin"?"selected":""} href="/admin"><Shield size={18}/>管理后台</Link>}
    </nav><Link className="sidebar-home" href="/">平台首页 <ArrowUpRight size={15}/></Link></aside>
    <main className="main">{children}</main></div>;
}
