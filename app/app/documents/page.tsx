"use client";

import { ChangeEvent, FormEvent, useMemo, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { Doc, docHeadings, wordCount } from "@/lib/rag";

export default function DocumentsPage() {
  const { docs, chunks, addDoc, deleteDoc, resetLibrary, toast } = useStore();
  const [query, setQuery] = useState("");
  const [collection, setCollection] = useState("All");
  const [viewing, setViewing] = useState<Doc | null>(null);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [newCollection, setNewCollection] = useState("My documents");
  const [body, setBody] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const collections = useMemo(() => ["All", ...new Set(docs.map((d) => d.collection))], [docs]);
  const visible = docs.filter((d) => {
    if (collection !== "All" && d.collection !== collection) return false;
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return (d.title + " " + d.body).toLowerCase().includes(needle);
  });
  const totalWords = docs.reduce((a, d) => a + wordCount(d.body), 0);

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      setBody(text);
      if (!title) setTitle(file.name.replace(/\.(txt|md)$/i, "").replace(/[-_]/g, " "));
      setAdding(true);
      toast(`Loaded “${file.name}” — ${wordCount(text).toLocaleString()} words ready to shelve`);
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function submitAdd(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || body.trim().length < 80) {
      toast("Give the document a title and at least a paragraph of text");
      return;
    }
    const doc: Doc = {
      id: `doc-${Date.now().toString(36)}`,
      title: title.trim(),
      collection: newCollection.trim() || "My documents",
      source: "Added by reader",
      addedAt: new Date().toISOString().slice(0, 10),
      body: body.trim(),
    };
    addDoc(doc);
    setTitle(""); setBody(""); setAdding(false);
    toast(`“${doc.title}” shelved and indexed — ask it something`);
  }

  return (
    <>
      <div className="main-head">
        <div>
          <span className="eyebrow">Index 02 · Documents</span>
          <h1>The library</h1>
          <p>Every document here is chunked and searchable the moment it lands. Headings written as <code>## Section</code> become citable chapters.</p>
        </div>
        <div className="spacer" />
        <button className="btn ghost small" onClick={resetLibrary}>Restore seed documents</button>
        <button className="btn amber small" onClick={() => setAdding(true)}>+ Add a document</button>
      </div>

      <div className="stat-strip">
        <div className="stat"><div className="n">{docs.length}</div><div className="l">Volumes</div></div>
        <div className="stat"><div className="n">{chunks.length}</div><div className="l">Chunks indexed</div></div>
        <div className="stat"><div className="n">{totalWords.toLocaleString()}</div><div className="l">Words indexed</div></div>
        <div className="stat"><div className="n">{collections.length - 1}</div><div className="l">Collections</div></div>
      </div>

      <div className="toolbar">
        <label className="search">
          <span aria-hidden>⌕</span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search titles and full text…" aria-label="Search documents" />
        </label>
        {collections.map((c) => (
          <button key={c} className={`preset ${collection === c ? "" : ""}`}
            style={collection === c ? { background: "var(--teal)", color: "var(--paper)" } : undefined}
            onClick={() => setCollection(c)}>
            {c}
          </button>
        ))}
        <input ref={fileRef} type="file" accept=".txt,.md,text/plain,text/markdown" hidden onChange={onFile} />
        <button className="btn ghost small" onClick={() => fileRef.current?.click()}>Upload .txt / .md</button>
      </div>

      {visible.length === 0 ? (
        <div className="panel empty-note">
          <span className="big">That shelf is empty.</span>
          No document matches “{query}”. Try fewer words, or add the document yourself.
        </div>
      ) : (
        <div className="doc-grid">
          {visible.map((d) => {
            const docChunks = chunks.filter((c) => c.docId === d.id).length;
            const excerpt = d.body.replace(/^##.*$/gm, "").replace(/\s+/g, " ").trim().slice(0, 190);
            return (
              <article key={d.id} className="doc-card">
                <span className="call-no" style={{ fontFamily: "var(--mono)", fontSize: 11, letterSpacing: "0.14em", color: "var(--rust)", textTransform: "uppercase" }}>
                  {d.collection} · shelved {d.addedAt}
                </span>
                <h3>{d.title}</h3>
                <p className="excerpt">{excerpt}…</p>
                <div className="headings">
                  {docHeadings(d).slice(0, 6).map((h) => <span key={h} className="chip">§ {h}</span>)}
                </div>
                <div className="dc-foot">
                  <span className="chip">{wordCount(d.body).toLocaleString()} words</span>
                  <span className="chip">{docChunks} chunks</span>
                  <span className="spacer" />
                  <button className="link-btn" onClick={() => setViewing(d)}>Read</button>
                  <button className="link-btn danger" onClick={() => deleteDoc(d.id)}>Remove</button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {viewing && (
        <div className="overlay" onClick={() => setViewing(null)} role="dialog" aria-label={viewing.title}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div className="grow">
                <span className="eyebrow">{viewing.collection} · {viewing.source}</span>
                <h2>{viewing.title}</h2>
              </div>
              <button className="x-btn" onClick={() => setViewing(null)} aria-label="Close">✕</button>
            </div>
            <div className="doc-body">
              {viewing.body.split("\n").map((line, i) => {
                if (line.startsWith("## ")) return <h4 key={i}>{line.replace(/^##\s*/, "")}</h4>;
                if (!line.trim()) return null;
                return <p key={i}>{line}</p>;
              })}
            </div>
          </div>
        </div>
      )}

      {adding && (
        <div className="overlay" onClick={() => setAdding(false)} role="dialog" aria-label="Add a document">
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submitAdd}>
            <div className="modal-head">
              <div className="grow">
                <span className="eyebrow">New acquisition</span>
                <h2>Shelve a document</h2>
              </div>
              <button type="button" className="x-btn" onClick={() => setAdding(false)} aria-label="Close">✕</button>
            </div>
            <div className="field">
              <label htmlFor="doc-title">Title</label>
              <input id="doc-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Acme Support Handbook — Refunds & Returns" />
            </div>
            <div className="field">
              <label htmlFor="doc-collection">Collection</label>
              <input id="doc-collection" value={newCollection} onChange={(e) => setNewCollection(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="doc-body">Full text — use ## for section headings</label>
              <textarea id="doc-body" rows={11} value={body} onChange={(e) => setBody(e.target.value)}
                placeholder={"## Refund window\nCustomers can return any item within 45 days…\n\n## Damaged items\nPhotograph the damage and…"} />
              <span className="hint">{wordCount(body).toLocaleString()} words · chunked and indexed instantly on save · stored only in your browser</span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              <button className="btn amber" type="submit">Index it →</button>
              <button className="btn ghost" type="button" onClick={() => fileRef.current?.click()}>Load from .txt / .md</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
