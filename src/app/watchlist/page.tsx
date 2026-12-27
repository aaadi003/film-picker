import { noIndex } from "@/lib/seo";
import type { Metadata } from "next";
import { WatchlistView } from "@/components/WatchlistView";

export const metadata: Metadata = { robots: noIndex, title: "My Watchlist" };

export default function Page() {
  return <WatchlistView />;
}
