import type { Metadata } from "next";
import { TogetherView } from "@/components/TogetherView";

export const metadata: Metadata = { title: "Couple & Group Mode" };

export default function Page() {
  return <TogetherView />;
}
