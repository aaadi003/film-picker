"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { LogoMark } from "./Logo";
import { useLibrary } from "./Providers";
import { EmptyState } from "./States";

type Mode = "login" | "signup" | "forgot" | "reset";
const TITLES: Record<Mode, [string, string]> = {
  login: ["Welcome back", "Log in"], signup: ["Create your account", "Sign up"],
  forgot: ["Reset your password", "Send reset link"], reset: ["Choose a new password", "Save password"],
};

const MIN_PASSWORD = 10;
const MAX_PASSWORD = 72; // Supabase hashes passwords with bcrypt, which ignores anything past 72 bytes.

export function AuthView({ initial = "login" }: { initial?: Mode }) {
  const router = useRouter();
  const { user, ready } = useLibrary();
  const [mode, setMode] = useState<Mode>(initial);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [fails, setFails] = useState(0);
  const [lockedUntil, setLockedUntil] = useState(0);

  useEffect(() => { if (ready && user && (mode === "login" || mode === "signup")) router.replace("/profile"); }, [ready, user, mode, router]);

  const [google, setGoogle] = useState(false);
  useEffect(() => {
    if (!supabase) return;
    const controller = new AbortController();
    fetch(new URL("/auth/v1/settings", process.env.NEXT_PUBLIC_SUPABASE_URL!), {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! }, signal: controller.signal,
    }).then(r => r.json()).then(data => setGoogle(data.external?.google === true)).catch(() => {});
    return () => controller.abort();
  }, []);

  async function signInGoogle() {
    setBusy(true);
    setError("");
    try {
      const { error } = await supabase!.auth.signInWithOAuth({
        provider: "google", options: { redirectTo: window.location.origin + "/profile" },
      });
      if (error) throw error;
    } catch {
      setError("Google sign-in is unavailable. Try signing in with email.");
      setBusy(false);
    }
  }

  if (!supabase) {
    return <div className="shell py-16"><EmptyState title="Accounts aren't set up">Add your Supabase URL and anon key to enable sign-in. Everything else works as a guest. <br /><Link href="/" className="btn btn-primary mt-4">Continue as guest</Link></EmptyState></div>;
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(""); setNotice("");
    if (mode === "login" && Date.now() < lockedUntil) { setError("Too many attempts. Wait 30 seconds and try again."); return; }
    setBusy(true);
    const auth = supabase!.auth;
    const origin = window.location.origin;
    const cleanEmail = email.trim().toLowerCase();
    try {
      if ((mode === "signup" || mode === "reset") && password.length < MIN_PASSWORD) throw new Error(`Use at least ${MIN_PASSWORD} characters.`);
      if (mode === "login") {
        const { error } = await auth.signInWithPassword({ email: cleanEmail, password });
        if (error) throw error;
        setFails(0);
      } else if (mode === "signup") {
        const { data, error } = await auth.signUp({ email: cleanEmail, password, options: { emailRedirectTo: `${origin}/profile` } });
        if (error) throw error;
        if (!data.session) setNotice("Check your email to confirm your account, then log in.");
      } else if (mode === "forgot") {
        const { error } = await auth.resetPasswordForEmail(cleanEmail, { redirectTo: `${origin}/reset-password` });
        if (error) throw error;
        setNotice("If that address has an account, a reset link is on its way.");
      } else {
        const { error } = await auth.updateUser({ password });
        if (error) throw error;
        setNotice("Password updated.");
        setPassword("");
      }
    } catch (e) {
      setError((e as Error).message);
      if (mode === "login") {
        const n = fails + 1;
        if (n >= 5) { setLockedUntil(Date.now() + 30000); setFails(0); } else setFails(n);
      }
    }
    finally { setBusy(false); }
  };

  const expired = mode === "reset" && ready && !user;

  return (
    <div className="shell !max-w-md py-14">
      <form onSubmit={submit} className="panel space-y-5 p-7">
        <LogoMark size={48} />
        <h1 className="font-display text-2xl font-extrabold">{TITLES[mode][0]}</h1>
        {google && (mode === "login" || mode === "signup") && (
          <button type="button" disabled={busy} onClick={signInGoogle} className="btn btn-ghost w-full">Continue with Google</button>
        )}
        {expired && <p className="text-sm text-amber-200">Open this page from the link in your reset email. Links expire, so you may need a new one. <Link className="underline" href="/login">Back to log in</Link></p>}
        {mode !== "reset" && <div><label className="label" htmlFor="email">Email</label><input id="email" type="email" required maxLength={254} autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} /></div>}
        {mode !== "forgot" && <div><label className="label" htmlFor="password">{mode === "reset" ? "New password" : "Password"}</label><input id="password" type="password" required minLength={mode === "login" ? 1 : MIN_PASSWORD} maxLength={MAX_PASSWORD} autoComplete={mode === "login" ? "current-password" : "new-password"} className="field" value={password} onChange={(e) => setPassword(e.target.value)} />{mode !== "login" && <p className="mt-1 text-xs text-muted">At least 10 characters.</p>}</div>}
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        {notice && <p role="status" className="text-sm text-emerald-300">{notice}</p>}
        <button className="btn btn-primary w-full" disabled={busy || expired}>{busy ? "Please wait…" : TITLES[mode][1]}</button>
        {mode !== "reset" && (
          <div className="flex flex-wrap justify-between gap-2 text-sm text-accent-soft">
            <button type="button" className="cursor-pointer underline" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); setNotice(""); }}>{mode === "login" ? "Create an account" : "I have an account"}</button>
            {mode === "login" && <button type="button" className="cursor-pointer underline" onClick={() => { setMode("forgot"); setError(""); setNotice(""); }}>Forgot password?</button>}
          </div>
        )}
      </form>
    </div>
  );
}
