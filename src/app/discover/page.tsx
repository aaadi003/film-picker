import { pageMeta } from "@/lib/seo";
import { connection } from "next/server";
import { DiscoverView } from "@/components/DiscoverView";

export const metadata = pageMeta("/discover");

export default async function Page() {
  await connection();
  return <DiscoverView />;
}
