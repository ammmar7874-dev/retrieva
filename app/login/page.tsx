"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("demo@retrieva.app");
  const [password, setPassword] = useState("demo1234");
  const [busy, setBusy] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setTimeout(() => router.push("/app"), 650);
  }

  return (
    <div className="login-wrap">
      <form className="login-card rise" onSubmit={submit}>
        <Link href="/" className="brand">
          <img src="/logo.png" alt="Retrieva logo" className="logo-img lg" width={52} height={52} />
          <span>
            <span className="brand-name">Retrieva</span>
            <span className="brand-sub" style={{ display: "block" }}>Archival index · sign in</span>
          </span>
        </Link>
        <h1>Sign in to the index</h1>
        <p className="sub">
          Demo credentials are already filled in. Any details work — this demo keeps everything in your browser.
        </p>
        <div className="field">
          <label htmlFor="email">Reader email</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          <span className="hint">Demo login: demo@retrieva.app / demo1234</span>
        </div>
        <button className="btn amber" type="submit" disabled={busy} style={{ width: "100%", justifyContent: "center" }}>
          {busy ? "Opening the index…" : "Enter Retrieva →"}
        </button>
        <p style={{ margin: "18px 0 0", fontSize: 14.5, color: "var(--muted)", textAlign: "center" }}>
          Just browsing? <Link href="/" className="link-btn">Back to the index</Link>
        </p>
      </form>
    </div>
  );
}
