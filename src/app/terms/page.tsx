import type { Metadata } from "next";
import Link from "next/link";
import { Article } from "@/components/Article";
import { LEGAL_UPDATED, contactEmail, operator } from "@/lib/site";

export const metadata: Metadata = { title: "Terms and Conditions" };

export default function Page() {
  return (
    <Article title="Terms and Conditions">
      <p>Last updated: {LEGAL_UPDATED}</p>
      <p>These terms apply to your use of Film Picker, operated by {operator || "its owner"}. By using the site you agree to them. If you do not agree, please do not use it.</p>

      <h2>What Film Picker is</h2>
      <p>Film Picker helps you find movies. It does not host, stream or sell films. Where we show streaming options, they are only links to information about other services.</p>

      <h2>Accounts</h2>
      <p>You can use most of the site without an account. If you create one, give a correct email address, keep your password private and tell us if you think someone else has used your account. You may stop using your account at any time and ask us to delete it.</p>

      <h2>Acceptable use</h2>
      <ul>
        <li>Do not try to access other people's data or break the site's security.</li>
        <li>Do not scrape the site or send automated requests at a rate that harms it.</li>
        <li>Do not use the AI Assistant to produce unlawful content or to enter other people's personal information.</li>
      </ul>

      <h2>Movie data and availability</h2>
      <p>Movie information, images, ratings and streaming availability come from third parties and may be incomplete, wrong or out of date. Ratings shown are TMDB user ratings. Check a service before you rely on a film being available there.</p>

      <h2>AI features</h2>
      <p>The AI Assistant turns your text into search filters and may add short notes about films. Those notes are produced by a language model and can be inaccurate. All films shown come from TMDB. Recommendations are suggestions, not advice.</p>

      <h2>Attribution</h2>
      <p>This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability data is provided by JustWatch. Film titles, posters and descriptions belong to their respective owners.</p>

      <h2>Our content</h2>
      <p>The Film Picker software, design and written content belong to {operator || "its owner"}. You may use the site for personal, non-commercial purposes.</p>

      <h2>No warranty and limits on liability</h2>
      <p>The site is provided as it is and as available, without promises that it will be uninterrupted or error free. To the extent the law allows, we are not liable for losses arising from your use of the site. Nothing here limits rights you have under law that cannot be excluded.</p>

      <h2>Changes and ending use</h2>
      <p>We may change the site or these terms. The date at the top shows the latest version, and continuing to use the site means you accept it. We may suspend access for misuse.</p>

      <h2>Contact</h2>
      <p>{contactEmail ? <>Write to <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.</> : <>See the <Link href="/contact">contact page</Link>.</>} Related: <Link href="/privacy">Privacy Policy</Link>.</p>
    </Article>
  );
}
