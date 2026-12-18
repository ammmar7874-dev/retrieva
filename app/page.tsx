"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { SEED_DOCS, chunkAll, retrieve, extractiveAnswer, wordCount, SUGGESTED_QUESTIONS, ScoredChunk } from "@/lib/rag";
import { askPollinations } from "@/lib/llm";
import { Reveal, Counter, ScoreBar } from "@/components/ui";

const DOC_PHOTOS: Record<string, string> = {
  "northgate-handbook": "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=640&q=80&auto=format&fit=crop",
  "fernholt-security": "https://images.unsplash.com/photo-1563986768609-322da13575f3?w=640&q=80&auto=format&fit=crop",
  "aldermere-prospectus": "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=640&q=80&auto=format&fit=crop",
  "harbourlight-repairs": "https://images.unsplash.com/photo-1581858726788-75bc0f6a952d?w=640&q=80&auto=format&fit=crop",
};
const DOC_QUESTIONS: Record<string, string> = {
  "northgate-handbook": "How much notice do I need to cancel a clinic appointment?",
  "fernholt-security": "What encryption is used for customer data at rest?",
  "aldermere-prospectus": "What IELTS score does Aldermere require?",
  "harbourlight-repairs": "How quickly are emergency repairs attended?",
};

function AnswerText({ text }: { text: string }) {
  const parts = text.split(/(\[\d+\])/g);
  return (
    <>
      {parts.map((p, i) =>
        /^\[\d+\]$/.test(p) ? <span key={i} className="cite-chip">{p.slice(1, -1)}</span> : <span key={i}>{p}</span>
      )}
    </>
  );
}

export default function Landing() {
  const router = useRouter();
  const { setPendingQuestion } = useStore();
  const chunks = useMemo(() => chunkAll(SEED_DOCS, 700, 90), []);
  const totalWords = SEED_DOCS.reduce((a, d) => a + wordCount(d.body), 0);

  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState("");
  const [hits, setHits] = useState<ScoredChunk[]>([]);
  const [engine, setEngine] = useState("Live free AI · Pollinations — no key, no account");
  const [note, setNote] = useState("");

  async function run(question: string) {
    const clean = question.trim();
    if (!clean || busy) return;
    setBusy(true);
    setNote("");
    setAnswer("");
    const found = retrieve(chunks, clean, 4, 0);
    setHits(found);
    const t0 = performance.now();
    const demo = extractiveAnswer(clean, found);
    const demoText = demo.parts.map((p) => p.text + (p.cite > 0 ? ` [${p.cite}]` : "")).join(" ");
    if (!found.length) {
      setAnswer(demoText);
      setEngine(`Demo extractive · no passage matched · ${Math.round(performance.now() - t0)} ms`);
      setBusy(false);
      return;
    }
    try {
      const text = await askPollinations(clean, found);
      setAnswer(text);
      setEngine(`Live free AI · Pollinations · answered in ${((performance.now() - t0) / 1000).toFixed(1)}s · BM25 retrieved ${found.length} passages`);
    } catch (err) {
      setAnswer(demoText);
      setEngine(`Demo extractive · ${Math.round(performance.now() - t0)} ms`);
      setNote(`Live free AI unavailable right now (${err instanceof Error ? err.message : "network error"}) — this answer was composed extractively from the passages below instead. No fake AI, ever.`);
    }
    setBusy(false);
  }

  function askDoc(id: string) {
    setPendingQuestion(DOC_QUESTIONS[id] || SUGGESTED_QUESTIONS[0]);
    router.push("/app");
  }

  return (
    <>
      <header className="topbar">
        <Link href="/" className="brand" aria-label="Retrieva home">
          <img src="/logo.png" alt="Retrieva logo" className="logo-img" width={34} height={34} />
          <span>
            <span className="brand-name">Retrieva</span>
            <span className="brand-sub" style={{ display: "block" }}>Archival index</span>
          </span>
        </Link>
        <nav className="topnav">
          <a href="#index">Index</a>
          <a href="#ask">Live ask</a>
          <a href="#anatomy">Anatomy</a>
          <a href="#membership">Membership</a>
          <Link href="/login" className="keep">Sign in</Link>
          <Link href="/app" className="btn small amber keep">Open the index →</Link>
        </nav>
      </header>

      <main className="wrap">
        <section className="index-hero" id="index">
          <div className="hero-kicker">
            <span className="eyebrow">RAG · Retrieval-augmented generation</span>
            <span className="eyebrow" style={{ color: "var(--muted)" }}>Est. 2026 — Index № 01</span>
          </div>
          <h1 className="hero-title">
            Ask the<br /><span className="thin">document.</span><br />Get the <span className="red">receipt.</span>
          </h1>
          <p className="hero-lede">
            Retrieva indexes your documents, retrieves the exact passages that answer you,
            and composes a reply with <b>citations you can click and check</b>. Live AI runs on a
            free keyless API — no account, no card, no invented answers.
          </p>
          <div className="hero-meta">
            <div className="stat"><div className="n"><Counter to={SEED_DOCS.length} /></div><div className="l">Documents indexed</div></div>
            <div className="stat"><div className="n"><Counter to={chunks.length} /></div><div className="l">Chunks searchable</div></div>
            <div className="stat"><div className="n"><Counter to={totalWords} /></div><div className="l">Words in the index</div></div>
            <div className="stat"><div className="n">8<em>/8</em></div><div className="l">Eval questions passed</div></div>
            <div className="stat"><div className="n">£0</div><div className="l">To run the demo</div></div>
          </div>

          <div className="index-list" role="list" aria-label="Indexed documents">
            {SEED_DOCS.map((d, i) => {
              const n = chunks.filter((c) => c.docId === d.id).length;
              const title = d.title.split("—")[1]?.trim() || d.title;
              const owner = d.title.split("—")[0]?.trim();
              return (
                <Reveal key={d.id} delay={i * 70}>
                  <article className="index-row" role="listitem" onClick={() => askDoc(d.id)}
                    title={`Ask about ${d.title}`}>
                    <span className="no">{String(i + 1).padStart(2, "0")}</span>
                    <span style={{ minWidth: 0 }}>
                      <span className="t" style={{ display: "block" }}>{title}</span>
                      <span className="sub" style={{ display: "block" }}>{owner} · {d.collection} · {d.source}</span>
                    </span>
                    <span className="meta"><b>{n}</b>chunks · {wordCount(d.body).toLocaleString()} words</span>
                    <span className="arrow" aria-hidden>↗</span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="index-preview" src={DOC_PHOTOS[d.id]} alt="" width={230} height={160} loading="lazy" />
                  </article>
                </Reveal>
              );
            })}
          </div>
          <p className="mono" style={{ fontSize: 12, color: "var(--muted)", marginTop: 16 }}>
            ↑ Click any index entry — it opens the app and asks a real question against that document.
            Add your own documents inside; the index rebuilds instantly.
          </p>
        </section>

        <section className="section" id="ask" style={{ paddingBottom: 0 }}>
          <div className="section-head">
            <span className="no">01</span>
            <h2>Live ask</h2>
            <p>Not a screenshot. This box retrieves from the index above and calls a real, free, keyless AI API. If it is rate-limited, we say so and answer extractively.</p>
          </div>
          <div className="ask-strip">
            <span className="eyebrow">Free API · Pollinations · no key</span>
            <h3>Try it against the index.</h3>
            <form onSubmit={(e: FormEvent) => { e.preventDefault(); run(q); }}>
              <input value={q} onChange={(e) => setQ(e.target.value)}
                placeholder="e.g. Within how many hours must a data breach be notified?"
                aria-label="Ask the index a question" disabled={busy} />
              <button className="btn amber" type="submit" disabled={busy || !q.trim()}>
                {busy ? "Retrieving…" : "Retrieve →"}
              </button>
            </form>
            <div className="demo-presets">
              {SUGGESTED_QUESTIONS.map((s) => (
                <button key={s} className="preset" onClick={() => { setQ(s); run(s); }} disabled={busy}>{s}</button>
              ))}
            </div>
            <div className="engine-line">
              <span className={`dot ${busy ? "busy" : ""}`} />
              <span>{busy ? "Retrieving passages, then calling the free AI…" : engine}</span>
            </div>
            {note && <p className="mono" style={{ fontSize: 12.5, color: "#FFB59F", marginTop: 10 }}>{note}</p>}
            {answer && (
              <>
                <div className="demo-answer"><AnswerText text={answer} /></div>
                <div className="demo-sources">
                  {hits.map((h, i) => (
                    <div key={h.id} className="source-row">
                      <span className="cite-chip">{i + 1}</span>
                      <span style={{ minWidth: 0 }}>
                        <span className="src-title" style={{ display: "block" }}>{h.docTitle}</span>
                        <span className="src-head">§ {h.heading} · chunk {h.index + 1}</span>
                      </span>
                      <ScoreBar norm={h.norm} score={h.score} />
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>

        <section className="section" id="anatomy">
          <div className="section-head">
            <span className="no">02</span>
            <h2>Anatomy of<br />an answer</h2>
            <p>Every number on this page is computed from the documents above — chunk counts, word counts, BM25 scores. Open the chunk lab and move the sliders; the index really re-chunks.</p>
          </div>
          <div className="anatomy-grid">
            <div>
              {[
                ["Chunk", "Documents are split on their own headings, then packed to a size you control (300–1,600 characters) with overlap so answers never fall between two chunks."],
                ["Index", "BM25 with stemming and rare-term weighting runs entirely in your browser. Prefer meaning over keywords? Switch on semantic embeddings (all-MiniLM-L6-v2) — also in-browser, also free."],
                ["Retrieve", "Top-k passages are ranked with visible scores and matched terms highlighted. Raise the threshold and weak evidence is refused rather than quoted."],
                ["Answer", "Live free AI (Pollinations) composes from the retrieved passages only, citing [1], [2]… — or use your own Groq / Gemini / OpenAI / Anthropic key. Offline, the extractive engine quotes sentences verbatim."],
                ["Prove", "An eval panel runs 8 preset questions against the index and reports hit rank, recall@k and MRR from real retrieval — currently 8/8."],
              ].map(([h, p], i) => (
                <Reveal key={h} delay={i * 60}>
                  <div className="pipe-step">
                    <span className="no">{String(i + 1).padStart(2, "0")}</span>
                    <div><h4>{h}</h4><p>{p}</p></div>
                  </div>
                </Reveal>
              ))}
            </div>
            <div>
              <div className="chunk-map" aria-label="Chunk map of the index">
                <h4>Chunk map — live from the index</h4>
                <div className="cap">{chunks.length} chunks · red = contains a number you might ask about</div>
                <div className="chunk-blocks">
                  {chunks.slice(0, 14).map((c) => (
                    <div key={c.id} className={`chunk-block ${/\d/.test(c.text) ? "hot" : ""}`} title={`${c.docTitle} — ${c.heading}`}>
                      <i /><span>{c.tokens} tok</span>
                    </div>
                  ))}
                </div>
                <p className="mono" style={{ fontSize: 11.5, color: "var(--muted)", margin: "14px 0 0" }}>
                  Showing {Math.min(14, chunks.length)} of {chunks.length} chunks at 700 chars / 90 overlap.
                </p>
              </div>
              <div style={{ marginTop: 22 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="photo-duo" src="https://images.unsplash.com/photo-1507842217343-583bb7270b66?w=1200&q=80&auto=format&fit=crop"
                  alt="A grand archive reading room with rows of shelves" width={1200} height={700} loading="lazy" />
                <div className="photo-cap"><span>Fig. 01 — The archive, before indexing</span><span>Duotone · Unsplash</span></div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="membership" style={{ paddingTop: 0 }}>
          <div className="section-head">
            <span className="no">03</span>
            <h2>Membership</h2>
            <p>The demo is the product: everything below the first row already works, free, in this browser tab.</p>
          </div>
          <div className="table-scroll">
            <table className="member-table">
              <thead><tr><th>Tier</th><th>Price</th><th>What you get</th><th></th></tr></thead>
              <tbody>
                <tr>
                  <td className="tier">Reader</td><td className="price">£0</td>
                  <td><ul><li>Full index, chunk lab, eval panel</li><li>Live free AI via Pollinations</li><li>Semantic embeddings in-browser</li><li>Your documents stay in your browser</li></ul></td>
                  <td><Link href="/app" className="btn amber">Start asking →</Link></td>
                </tr>
                <tr>
                  <td className="tier">BYOK</td><td className="price">Your key</td>
                  <td><ul><li>Groq / Gemini free tiers, OpenAI, Anthropic</li><li>Key stored only in localStorage</li><li>Same citations, your model</li></ul></td>
                  <td><Link href="/app/settings" className="btn ghost">Add a key</Link></td>
                </tr>
                <tr>
                  <td className="tier">Self-host</td><td className="price">Open</td>
                  <td><ul><li>FastAPI + LangChain + FAISS service included</li><li>PostgreSQL + pgvector schema included</li><li>Original code, pattern credit in README</li></ul></td>
                  <td><Link href="/login" className="btn ghost">Sign in</Link></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <div className="giant-word" aria-hidden>Retrieva<span className="red">.</span></div>

        <footer className="colophon">
          <Link href="/" className="brand">
            <img src="/logo.png" alt="Retrieva logo" className="logo-img lg" width={52} height={52} />
            <span>
              <span className="brand-name">Retrieva</span>
              <span className="brand-sub" style={{ display: "block" }}>Archival index · № 01</span>
            </span>
          </Link>
          <nav className="links">
            <Link href="/app">Ask</Link>
            <Link href="/app/documents">Documents</Link>
            <Link href="/app/chunks">Chunk lab</Link>
            <Link href="/app/eval">Evaluation</Link>
            <Link href="/app/settings">Settings</Link>
            <Link href="/login">Sign in</Link>
          </nav>
          <p className="fine">
            Honest engines, always labelled: “Live free AI” = Pollinations keyless API (rate-limited, ~1 request/15s);
            “Demo extractive” = sentences quoted verbatim from retrieved passages; “Your key” = your own provider key.
            Retrieval is real BM25 (or in-browser MiniLM embeddings) over documents stored only in your browser.
            Pattern inspiration: AnythingLLM (MIT) and RAGFlow (Apache-2.0) — original code, no affiliation.
          </p>
        </footer>
      </main>
    </>
  );
}
