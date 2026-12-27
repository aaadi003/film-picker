import { pageMeta } from "@/lib/seo";
import { RouletteView } from "@/components/RouletteView";

export const metadata = pageMeta("/roulette");

export default function Page() {
  return <RouletteView />;
}
