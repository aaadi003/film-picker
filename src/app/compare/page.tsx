import { pageMeta } from "@/lib/seo";
import { connection } from "next/server";
import { CompareView } from "@/components/CompareView";

export const metadata = pageMeta("/compare");

export default async function Page() {
  await connection();
  return <CompareView />;
}
