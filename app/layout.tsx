import type { Metadata } from "next";
import "./style.css";
export const metadata:Metadata = {title:"问数通 · 论文问卷工作台",description:"创建、发布和管理你的论文调研问卷。"};
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
