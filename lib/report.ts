import { db } from "./db";
import { Answers, draftSchema } from "./survey";
export async function reportVersions(surveyId:string) {
  const versions = await db.surveyVersion.findMany({where:{surveyId},orderBy:{number:"desc"},include:{responses:{orderBy:{createdAt:"asc"}}}});
  return versions.map(v => ({id:v.id,number:v.number,draft:draftSchema.parse(v.content),
    rows:v.responses.map(r => ({...r,answers:r.answers as Answers}))}));
}
export function variables(draft:ReturnType<typeof draftSchema.parse>) {
  return draft.questions.flatMap((q,i) => {
    const name = "Q" + (i+1);
    if (q.type === "multiple") return q.options.map((o,j) => ({
      name:name+"_"+(j+1),label:q.title+" · "+o.label,labels:{"0":"未选","1":"选择"} as Record<string,string>,
      value:(a:Answers) => Array.isArray(a[q.id]) ? Number(a[q.id].includes(o.id)) : null
    }));
    return [{
      name,label:q.title,labels:q.type === "single" ? Object.fromEntries(q.options.map(o => [o.code,o.label])) as Record<string,string> : null,
      value:(a:Answers) => q.type === "single" ? q.options.find(o => o.id === a[q.id])?.code ?? null : typeof a[q.id] === "string" ? a[q.id] as string : null
    }];
  });
}
