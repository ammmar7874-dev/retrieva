"use client";

import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";

export default function ChunksPage() {
  const { docs, chunks, settings, setSettings } = useStore();
  const [docFilter, setDocFilter] = useState("all");
  const [showAll, setShowAll] = useState(false);

  const visible = chunks.filter((c) => docFilter === "all" || c.docId === docFilter);
  const shown = showAll ? visible : visible.slice(0, 24);
  const avgTokens = chunks.length ? Math.round(chunks.reduce((a, c) => a + c.tokens, 0) / chunks.length) : 0;
  const avgChars = chunks.length ? Math.round(chunks.reduce((a, c) => a + c.chars, 0) / chunks.length) : 0;
  const perDoc = useMemo(
    () => docs.map((d) => ({ doc: d, n: chunks.filter((c) => c.docId === d.id).length })),
    [docs, chunks]
  );

  return (
    <>
      <div className="main-head">
        <div>
          <span className="eyebrow">Index 03 · Chunk lab</span>
          <h1>Under the magnifier</h1>
          <p>
            Move the dials and the whole library re-chunks in front of you. Smaller chunks cite
            precisely but lose context; larger ones read better and rank blurrier.
          </p>
        </div>
      </div>

      <div className="stat-strip">
        <div className="stat"><div className="v">{chunks.length}</div><div className="l">Chunks now</div></div>
        <div className="stat"><div className="v">≈{avgTokens}</div><div className="l">Avg tokens / chunk</div></div>
        <div className="stat"><div className="v">{avgChars}</div><div className="l">Avg characters</div></div>
        <div className="stat"><div className="v">{settings.chunkSize}</div><div className="l">Target size (chars)</div></div>
      </div>

      <div className="two-col">
        <aside className="rail">
          <section className="panel">
            <h3>Splitting dials</h3>
            <p className="panel-sub">Re-chunking is instant — it all happens in your browser.</p>
            <div className="control">
              <div className="c-head"><label htmlFor="cs">Chunk size</label><span className="c-val">{settings.chunkSize} chars</span></div>
              <input id="cs" type="range" min={300} max={1600} step={50} value={settings.chunkSize}
                onChange={(e) => setSettings({ chunkSize: Number(e.target.value) })} />
              <div className="c-hint">Paragraph-aware: sections are never split across headings.</div>
            </div>
            <div className="control">
              <div className="c-head"><label htmlFor="ov">Overlap</label><span className="c-val">{settings.overlap} chars</span></div>
              <input id="ov" type="range" min={0} max={300} step={10} value={settings.overlap}
                onChange={(e) => setSettings({ overlap: Number(e.target.value) })} />
              <div className="c-hint">The tail of each chunk repeats into the next, so boundary facts stay findable.</div>
            </div>
            <div style={{ display: "grid", gap: 8 }}>
              {perDoc.map(({ doc, n }) => (
                <button key={doc.id} className="source-row" onClick={() => setDocFilter(docFilter === doc.id ? "all" : doc.id)}
                  style={docFilter === doc.id ? { borderColor: "var(--ink)", background: "var(--highlight)" } : undefined}>
                  <span className="src-main">
                    <span className="src-title" style={{ display: "block" }}>{doc.title}</span>
                    <span className="src-head" style={{ display: "block" }}>{doc.collection}</span>
                  </span>
                  <span className="chip">{n} chunks</span>
                </button>
              ))}
              {docFilter !== "all" && (
                <button className="link-btn" style={{ justifySelf: "start" }} onClick={() => setDocFilter("all")}>
                  Show the whole library
                </button>
              )}
            </div>
          </section>
          {settings.marginNotes && (
            <p className="margin-note" style={{ padding: "0 6px" }}>
              try 350 chars, then ask about the 72-hour breach clock — precision goes up, context thins out
            </p>
          )}
        </aside>

        <section aria-label="Chunks">
          <div className="chunk-list">
            {shown.map((c) => (
              <article key={c.id} className="chunk-row">
                <div className="cr-head">
                  <span className="cr-id">{c.id}</span>
                  <span className="chip">§ {c.heading}</span>
                  <span style={{ flex: "1 1 auto" }} />
                  <span className="chip">{c.chars} chars</span>
                  <span className="chip">≈ {c.tokens} tokens</span>
                </div>
                <p className="cr-text">{c.text}</p>
                <div className="cr-meta">
                  <span className="chip">{c.docTitle}</span>
                </div>
              </article>
            ))}
          </div>
          {visible.length > shown.length && (
            <button className="btn ghost" style={{ marginTop: 20 }} onClick={() => setShowAll(true)}>
              Show remaining {visible.length - shown.length} chunks
            </button>
          )}
          {visible.length === 0 && (
            <div className="panel empty-note"><span className="big">No chunks here.</span>The library is empty — add a document first.</div>
          )}
        </section>
      </div>
    </>
  );
}
