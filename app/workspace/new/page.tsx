import { redirect } from "next/navigation";
import { AiCreate } from "@/components/create";
import { Shell } from "@/components/shell";
import { currentUser } from "@/lib/security";
export default async function NewPage() {
  const user = await currentUser();
  if(!user) redirect("/auth");
  return <Shell user={user} active="workspace"><div className="page-heading"><div><h1>AI 创建问卷</h1><p>生成后可以修改题目和选项，再发布问卷。</p></div></div><AiCreate/></Shell>;
}
