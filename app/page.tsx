import Link from "next/link";
import { ArrowRight, BarChart3, BookOpen, ClipboardCheck, CornerDownRight, GraduationCap, LayoutList, Link2, Sparkles } from "lucide-react";
import { Brand } from "@/components/shell";
import { currentUser } from "@/lib/security";

export default async function Home() {
  const user = await currentUser();
  const destination = user ? (user.admin ? "/admin" : "/workspace") : "/auth?mode=register";
  return <div className="home">
    <header className="home-nav"><Brand/><div className="row"><Link className="button ghost" href={user ? destination : "/auth"}>{user ? "工作台" : "登录"}</Link>
      {!user && <Link className="button primary" href={destination}>免费注册 <ArrowRight size={16}/></Link>}</div></header>
    <main>
      <section className="hero"><div className="hero-copy"><span className="eyebrow"><GraduationCap size={18}/> 大学生论文调研</span>
        <h1>把论文调研<br/>做成一份<span>好问卷。</span></h1>
        <p>从拟定题目、分享链接到整理数据，在同一个工作台完成你的论文问卷。</p>
        <div className="row hero-actions"><Link className="button primary" href={destination}>开始创建问卷 <ArrowRight size={18}/></Link>
          <Link className="button outline" href="#workflow">了解如何使用</Link></div></div>
        <div className="hero-visual" aria-label="问卷和统计界面示意"><div className="paper-stack"></div><div className="paper">
          <div className="paper-top"><span><ClipboardCheck size={18}/></span><small>问卷示例</small></div>
          <h2>大学生学习习惯调查</h2><p>你通常在什么时候集中学习？</p>
          <div className="paper-answer checked"><span></span>上午</div><div className="paper-answer"><span></span>下午</div><div className="paper-answer"><span></span>晚上</div>
          <div className="paper-footer"><span></span><span></span><span></span></div>
        </div><div className="mini-chart"><BarChart3 size={19}/><strong>回收统计</strong><div><i></i><i></i><i></i><i></i><i></i></div></div></div>
      </section>
      <section className="workflow" id="workflow"><div className="section-title"><BookOpen size={19}/><h2>从建卷到数据导出</h2></div>
        <div className="workflow-grid">
          <article><span><LayoutList size={22}/></span><h3>创建问卷</h3><p>手动编辑、套用模板，或用 AI 整理已有题目。</p><CornerDownRight className="workflow-arrow" size={18}/></article>
          <article><span><Link2 size={22}/></span><h3>分享并回收</h3><p>生成链接和二维码，受访者打开即可填写。</p><CornerDownRight className="workflow-arrow" size={18}/></article>
          <article><span><Sparkles size={22}/></span><h3>统计与导出</h3><p>查看题目统计，下载 Excel、SPSS 和 Word。</p></article>
        </div></section>
    </main><footer className="home-footer"><Brand/><span>面向大学生论文问卷调查</span></footer>
  </div>;
}
