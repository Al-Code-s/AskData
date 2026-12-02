import Link from "next/link";
import { Brand } from "@/components/shell";

export default function NotFound() {
  return <div className="public-page"><header><Brand/></header><main className="panel empty">
    <h1>找不到这个页面</h1><p>请检查链接是否完整，或向问卷发布者确认。</p>
    <Link href="/" className="button outline">返回首页</Link>
  </main></div>;
}
