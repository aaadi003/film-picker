import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { Article } from "@/components/Article";
import { contactEmail, operator } from "@/lib/site";

export const metadata = pageMeta("/privacy");

export default function Page() {
  return (
    <Article title="Privacy Policy">
      <p>Last updated 29 December 2026</p>
      <p>
        Film Picker is operated by {operator || "its owner"}. This page explains what information the site handles, where it goes and how to have it removed.
        {contactEmail ? <> Contact: <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.</> : <> Contact details are on the <Link href="/contact">contact page</Link>.</>}
      </p>

      <h2>What we collect</h2>
      <ul>
        <li><strong>Without an account:</strong> your watchlist, ratings, watched and rejected films, recent recommendations and preferences are saved in your browser (localStorage). We do not receive this data except as described under "Requests to our server".</li>
        <li><strong>With an account:</strong> your email address, password (stored by Supabase as a hash, never in plain text), display name, short bio, preferences, watchlist, ratings, watched and rejected films, and a list of films recently recommended to you.</li>
        <li><strong>Technical logs:</strong> our hosting provider may log your IP address, browser and the pages requested, for security and troubleshooting.</li>
      </ul>
      <p>We do not run advertising or analytics trackers, and we do not sell personal data.</p>

      <h2>Requests to our server</h2>
      <p>When you search or ask for recommendations, your browser sends the search text or filters to our server. For personalised results it also sends the IDs of films you have watched, rejected or recently seen, and genres you rated highly. The server uses them to answer the request and does not store them.</p>

      <p>AI conversations are kept in this tab’s session storage, separately for each account. Use Clear in the assistant to remove a chat. Signing out also clears it. Your typed requests stay out of the page address.</p>

      <h2>Services that receive data</h2>
      <ul>
        <li><strong>TMDB</strong> provides all movie information. Search text and filters are forwarded to TMDB by our server. Posters and photos load directly from TMDB, so TMDB sees your IP address.</li>
        <li><strong>Google (Gemini API)</strong> receives what you type into the AI Assistant, up to six of your earlier messages from the same chat, the filters derived from them, and the titles, genres and synopsis excerpts of candidate films. Do not type personal or sensitive information into the assistant.</li>
        <li><strong>Supabase</strong> stores account data and handles sign-in.</li>
        <li><strong>YouTube</strong> (youtube-nocookie.com) loads only after you press Watch Trailer, and then receives your IP address.</li>
        <li><strong>JustWatch</strong> supplies streaming availability through TMDB.</li>
        <li><strong>Our hosting provider</strong> serves the site and processes requests on our behalf.</li>
      </ul>

      <h2>How long we keep it</h2>
      <p>Account data is kept until you ask us to delete it. Data in your browser stays until you clear it. Recommendation history can be cleared from your profile at any time.</p>

      <h2>Your choices</h2>
      <ul>
        <li>Edit your profile and preferences on the <Link href="/profile">profile page</Link>.</li>
        <li>Clear recommendation history on the profile page, or clear your browser data to remove guest data.</li>
        <li>To access, correct or delete your account and everything linked to it, contact us. We delete on request.</li>
      </ul>

      <h2>Children</h2>
      <p>Film Picker is not directed at children.</p>

      <h2>Changes</h2>
      <p>If this policy changes, the date at the top changes with it.</p>
    </Article>
  );
}
