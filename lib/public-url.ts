import { headers } from "next/headers";

export async function publicBaseUrl() {
  const host = (await headers()).get("host") || "localhost:3000";
  return (process.env.APP_URL || "http://" + host).replace(/\/$/, "");
}
