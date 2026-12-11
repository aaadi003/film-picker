import type { Metadata } from "next";
import { RouletteView } from "@/components/RouletteView";

export const metadata: Metadata = { title: "Movie Roulette" };

export default function Page() {
  return <RouletteView />;
}
