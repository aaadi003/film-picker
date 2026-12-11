import type { Metadata } from "next";
import { AuthView } from "@/components/AuthView";

export const metadata: Metadata = { title: "Reset password" };

export default function Page() {
  return <AuthView initial="reset" />;
}
