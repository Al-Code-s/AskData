import { notFound } from "next/navigation";
import { Clock } from "lucide-react";
import { Answer } from "@/components/answer";
import { Brand } from "@/components/shell";
import { db } from "@/lib/db";
import { accepts } from "@/lib/records";
import { draftSchema, formatDate } from "@/lib/survey";

export const dynamic = "force-dynamic";
export default async function PublicSurvey({params}:{params:Promise<{slug:string}>}) {
  const survey = await db.survey.findUnique({where:{slug:(await params).slug},include:{versions:{orderBy:{number:"desc"},take:1}}});
  const version = survey?.versions[0];
  if (!survey?.publishedAt || !version) notFound();
  const draft = draftSchema.parse(version.content);
  return <div className="public-page"><header><Brand/>{survey.closesAt && <small>截止于 {formatDate(survey.closesAt)}</small>}</header><main>
    {accepts(survey)?<Answer key={version.id} draft={draft} slug={survey.slug} versionId={version.id}/>:
    <div className="panel empty"><span className="icon-tile"><Clock size={26}/></span><h1>{draft.title}</h1><p>问卷已停止收集，感谢关注。</p></div>}
  </main></div>;
}
