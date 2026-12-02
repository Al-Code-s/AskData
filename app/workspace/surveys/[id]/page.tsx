import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { Shell } from "@/components/shell";
import { Editor } from "@/components/editor";
import { db } from "@/lib/db";
import { accepts } from "@/lib/records";
import { currentUser } from "@/lib/security";
import { draftSchema } from "@/lib/survey";
export default async function SurveyPage({params}:{params:Promise<{id:string}>}) {
  const user = await currentUser();
  if (!user) redirect("/auth");
  const survey = await db.survey.findFirst({where:{id:(await params).id,ownerId:user.id}});
  if (!survey) notFound();
  const hdr = await headers();
  const base = (process.env.APP_URL || ("http://"+(hdr.get("host") || "localhost:3000"))).replace(/\/$/,"");
  const qr = survey.publishedAt ? await QRCode.toDataURL(base+"/s/"+survey.slug,{width:320,margin:2}) : null;
  const deadline = survey.closesAt ? new Date(survey.closesAt.getTime()+8*3_600_000).toISOString() : null;
  return <Shell user={user} active="workspace"><Editor id={survey.id} draft={draftSchema.parse(survey.draft)} deadline={deadline} slug={survey.slug}
    published={Boolean(survey.publishedAt)} open={accepts(survey)} qr={qr} base={base}/></Shell>;
}
