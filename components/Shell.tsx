"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { SUGGESTED_QUESTIONS } from "@/lib/rag";

const NAV = [
  { href: "/app", label: "Ask", no: "01" },
  { href: "/app/documents", label: "Documents", no: "02" },
  { href: "/app/chunks", label: "Chunk lab", no: "03" },
  { href: "/app/eval", label: "Evaluation", no: "04" },
  { href: "/app/settings", label: "Settings & keys", no: "05" },
];

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { setPaletteOpen, docs, chunks, settings } = useStore();
  const chunkCount = (docId: string) => chunks.filter((c) => c.docId === docId).length;
  const engineLabel = settings.engine === "live" ? "Live free AI" : settings.engine === "byok" ? (settings.apiKey ? "Your key" : "BYOK · no key") : "Demo extractive";
  return (
    <div className="shell">
      <header className="index-bar">
        <Link href="/" className="brand" aria-label="Retrieva home">
          <img src="/logo.png" alt="Retrieva logo" className="logo-img" width={34} height={34} />
          <span>
            <span className="brand-name">Retrieva</span>
            <span className="brand-sub" style={{ display: "block" }}>Archival index</span>
          </span>
        </Link>
        <nav aria-label="Retrieva sections">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={pathname === n.href ? "active" : ""}>
              <span className="no">{n.no}</span>{n.label}
            </Link>
          ))}
        </nav>
      </header>
      <div className="shell-body">
        <aside className="doc-rail" aria-label="Indexed documents">
          <h5>Index — {docs.length} documents</h5>
          {docs.map((d, i) => (
            <Link key={d.id} href="/app/documents" className="rail-doc">
              <span className="no">{String(i + 1).padStart(2, "0")}</span>
              <span style={{ minWidth: 0 }}>
                <span className="t" style={{ display: "block" }}>{d.title}</span>
                <span className="m" style={{ display: "block" }}>{d.collection} · {chunkCount(d.id)} chunks</span>
              </span>
            </Link>
          ))}
          <div className="rail-foot">
            <button className="kbd-btn" onClick={() => setPaletteOpen(true)}>
              <span style={{ flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                Search the index…
              </span>
              <span className="kbd">⌘K</span>
            </button>
            <div className="reader-line">
              <b>demo@retrieva.app</b><br />
              {docs.length} documents · {chunks.length} chunks<br />
              Engine: {engineLabel} · {settings.retrieval === "semantic" ? "Semantic" : "BM25"}
            </div>
          </div>
        </aside>
        <main className="main">{children}</main>
      </div>
      <Palette />
    </div>
  );
}

type Item = { kind: string; title: string; sub: string; action: () => void };

function Palette() {
  const { paletteOpen, setPaletteOpen, docs, setPendingQuestion } = useStore();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (paletteOpen) { setQ(""); setSel(0); setTimeout(() => inputRef.current?.focus(), 30); }
  }, [paletteOpen]);

  const items: Item[] = useMemo(() => {
    const go = (href: string) => () => { setPaletteOpen(false); router.push(href); };
    const ask = (question: string) => () => { setPaletteOpen(false); setPendingQuestion(question); router.push("/app"); };
    const all: Item[] = [
      ...NAV.map((n) => ({ kind: "Go to", title: n.label, sub: n.href, action: go(n.href) })),
      ...SUGGESTED_QUESTIONS.map((s) => ({ kind: "Ask", title: s, sub: "runs real retrieval", action: ask(s) })),
      ...docs.map((d) => ({ kind: "Doc", title: d.title, sub: d.collection, action: go("/app/documents") })),
      { kind: "Go to", title: "Landing page", sub: "/", action: go("/") },
    ];
    const needle = q.trim().toLowerCase();
    return needle ? all.filter((i) => (i.title + " " + i.sub).toLowerCase().includes(needle)) : all;
  }, [q, docs, router, setPaletteOpen, setPendingQuestion]);

  if (!paletteOpen) return null;
  return (
    <div className="overlay" onClick={() => setPaletteOpen(false)} role="dialog" aria-label="Command palette">
      <div className="palette" onClick={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => { setQ(e.target.value); setSel(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(items.length - 1, s + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
            if (e.key === "Enter" && items[sel]) items[sel].action();
          }}
          placeholder="Jump to a section, a document, or ask a question…"
        />
        <div className="items">
          {items.length === 0 && <div className="empty-note">Nothing in the index matches “{q}”.</div>}
          {items.map((item, i) => (
            <button key={`${item.kind}-${item.title}-${i}`} className={`item ${i === sel ? "sel" : ""}`}
              onMouseEnter={() => setSel(i)} onClick={item.action}>
              <span className="i-kind">{item.kind}</span>
              <span className="i-main">
                <span className="i-title" style={{ display: "block" }}>{item.title}</span>
                <span className="i-sub" style={{ display: "block" }}>{item.sub}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
