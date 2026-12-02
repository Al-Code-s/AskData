import { notFound } from "next/navigation";
import { BarChart3 } from "lucide-react";
import { Brand } from "@/components/shell";
import { QuestionStats } from "@/components/question-stats";
import { db } from "@/lib/db";
import { reportAnswers } from "@/lib/report";
import { draftSchema, questionStats } from "@/lib/survey";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "问卷结果 · 问数通",
  robots: { index: false, follow: false },
  referrer: "no-referrer"
} as const;

export default async function SharedResults({params}:{params:Promise<{token:string}>}) {
  const {token} = await params;
  if (!/^[a-f0-9]{48}$/.test(token)) notFound();
  const version = await db.surveyVersion.findFirst({
    where:{shareToken:token,survey:{publishedAt:{not:null}}},
    select:{number:true,content:true,responses:{select:{answers:true,generated:true}}}
  });
  if (!version) notFound();
  const draft = draftSchema.parse(version.content);
  const rows = version.responses.map(row => ({answers:reportAnswers(row)}));
  const stats = questionStats(draft,rows);
  return <div className="public-page">
    <header><Brand/></header>
    <main className="stack">
      <section className="panel answer-heading">
        <span className="tag">问卷结果</span><h1>{draft.title}</h1>
        <p>版本 V{version.number} · 共 {rows.length} 份答卷</p>
      </section>
      <div className="section-title"><BarChart3 size={20}/><h2>题目统计</h2></div>
      <QuestionStats stats={stats}/>
    </main>
  </div>;
}
