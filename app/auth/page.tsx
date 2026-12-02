import { redirect } from "next/navigation";
import { Brand } from "@/components/shell";
import { AuthForm } from "@/components/auth";
import { currentUser } from "@/lib/security";
export default async function Auth({searchParams}:{searchParams:Promise<{mode?:string}>}) {
  const user = await currentUser();
  if(user) redirect(user.admin ? "/admin" : "/workspace");
  const mode = (await searchParams).mode;
  return <main className="auth-page"><Brand/><AuthForm key={mode} mode={mode==="register" || mode==="reset" ? mode : "login"}/></main>;
}
