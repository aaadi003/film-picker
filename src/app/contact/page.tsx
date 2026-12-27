import type { Metadata } from "next";
import { Article } from "@/components/Article";
import { contactEmail, operator } from "@/lib/site";

export const metadata: Metadata = { title: "Contact" };

export default function Page() {
  return (
    <Article title="Contact">
      {contactEmail
        ? <p>{operator ? `${operator}: ` : ""}Write to <a href={`mailto:${contactEmail}`}>{contactEmail}</a> for questions, bug reports, or requests to delete your account and data.</p>
        : <p>No contact address has been set for this site yet.</p>}
    </Article>
  );
}
