import { pageMeta } from "@/lib/seo";
import { connection } from "next/server";
import { AssistantView } from "@/components/AssistantView";

export const metadata = pageMeta("/assistant");

export default async function Page() {
  await connection();
  return <AssistantView />;
}
