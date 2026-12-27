import { pageMeta } from "@/lib/seo";
import { TogetherView } from "@/components/TogetherView";

export const metadata = pageMeta("/together");

export default function Page() {
  return <TogetherView />;
}
