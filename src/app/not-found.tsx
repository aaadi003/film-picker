import Link from "next/link";

export default function NotFound() {
  return (
    <div className="shell py-24 text-center">
      <h1 className="h-page">Page not found</h1>
      <p className="mt-3 text-muted">That address doesn't match any page on Film Picker.</p>
      <Link href="/" className="btn btn-primary mt-6">Back home</Link>
    </div>
  );
}
