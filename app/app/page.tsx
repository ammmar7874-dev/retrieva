"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useStore, download, ChatTurn } from "@/lib/store";
import { retrieve, extractiveAnswer, followUps, SUGGESTED_QUESTIONS, ScoredChunk } from "@/lib/rag";
import { askProvider, askPollinations, PROVIDERS } from "@/lib/llm";
import { semanticRetrieve } from "@/lib/semantic";
import { ScoreBar, Marked } from "@/components/ui";

/** Render answer text, turning [n] markers into clickable citation chips. */
function AnswerText({ text, onCite, streaming }: { text: string; onCite: (n: number) => void; streaming?: boolean }) {
  const parts = text.split(/(\[\d+\])/g);
  return (
    <>
      {parts.map((p, i) => {
        const m = p.match(/^\[(\d+)\]$/);
        if (m) {
          return (
            <button key={i} className="cite-chip" onClick={() => onCite(Number(m[1]))} title={`Jump to source ${m[1]}`}>
              {m[1]}
            </button>
          );
        }
        return <span key={i}>{p}</span>;
      })}
      {streaming && <span className="caret" />}
    </>
  );
}

export default function AskPage() {
  const { docs, chunks, settings, setSettings, chat, setChat, clearChat, toast, pendingQuestion, setPendingQuestion } = useStore();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [lastHits, setLastHits] = useState<ScoredChunk[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>(SUGGESTED_QUESTIONS);
  const [flashId, setFlashId] = useState<string>("");
  const [status, setStatus] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const logEnd = useRef<HTMLDivElement>(null);

  const scrollToSource = useCallback((n: number) => {
    const hit = lastHits[n - 1];
    if (!hit) return;
    const el = document.getElementById(`source-${hit.id}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setFlashId(hit.id);
      setTimeout(() => setFlashId(""), 2000);
    }
  }, [lastHits]);

  const ask = useCallback(async (question: string) => {
    const clean = question.trim();
    if (!clean || busy) return;
    setBusy(true);
    setQ("");
    const t0 = performance.now();
    let hits: ScoredChunk[] = [];
    let retrievalLabel = "BM25";
    if (settings.retrieval === "semantic") {
      try {
        setStatus("Loading semantic embeddings…");
        hits = await semanticRetrieve(chunks, clean, settings.topK, settings.threshold, setStatus);
        retrievalLabel = "Semantic · MiniLM embeddings";
      } catch (err) {
        hits = retrieve(chunks, clean, settings.topK, settings.threshold);
        retrievalLabel = "BM25 (semantic model failed to load)";
        toast(`Semantic model failed (${err instanceof Error ? err.message : "network"}) — used BM25 instead`);
      }
    } else {
      hits = retrieve(chunks, clean, settings.topK, settings.threshold);
    }
    setStatus("");
    setLastHits(hits);
    const userTurn: ChatTurn = { id: `u-${Date.now()}`, role: "user", text: clean, at: new Date().toISOString() };
    setChat((prev) => [...prev, userTurn]);

    let answerText = "";
    let mode = "Demo extractive";
    const demo = extractiveAnswer(clean, hits);
    const demoText = demo.parts.map((p) => p.text + (p.cite > 0 ? ` [${p.cite}]` : "")).join(" ");

    if (!hits.length) {
      answerText = demoText;
      mode = "Demo extractive · no passage matched";
    } else if (settings.engine === "live") {
      try {
        setStatus("Calling live free AI (Pollinations, no key)…");
        answerText = await askPollinations(clean, hits);
        mode = "Live free AI · Pollinations";
      } catch (err) {
        answerText = demoText;
        mode = "Demo extractive · live AI unavailable";
        toast(`Live free AI unavailable (${err instanceof Error ? err.message : "network"}) — answered extractively instead`);
      }
      setStatus("");
    } else if (settings.engine === "byok") {
      if (!settings.apiKey.trim()) {
        answerText = demoText;
        mode = "Demo extractive · no key saved";
        toast("No API key saved yet — add one in Settings, or switch to Live free AI");
      } else {
        try {
          setStatus(`Calling ${PROVIDERS[settings.provider].label} with your key…`);
          answerText = await askProvider(settings.provider, settings.apiKey.trim(), settings.model, clean, hits);
          mode = `${PROVIDERS[settings.provider].label} · your key`;
        } catch (err) {
          answerText = demoText;
          mode = "Demo extractive · provider failed";
          toast(`Provider call failed (${err instanceof Error ? err.message : "network"}) — answered extractively instead`);
        }
        setStatus("");
      }
    } else {
      answerText = demoText;
    }
    mode = `${mode} · ${retrievalLabel}`;
    const ms = Math.round(performance.now() - t0);

    // typewriter stream
    setStreamText("");
    let n = 0;
    if (timer.current) clearInterval(timer.current);
    await new Promise<void>((resolve) => {
      timer.current = setInterval(() => {
        n += 16;
        setStreamText(answerText.slice(0, n));
        if (n >= answerText.length) {
          if (timer.current) clearInterval(timer.current);
          resolve();
        }
      }, 22);
    });
    setStreamText("");

    const turn: ChatTurn = {
      id: `a-${Date.now()}`,
      role: "assistant",
      text: answerText,
      cites: hits.map((h, i) => ({ n: i + 1, chunkId: h.id, docTitle: h.docTitle, heading: h.heading, score: h.score })),
      groundedness: demo.groundedness,
      mode,
      ms,
      at: new Date().toISOString(),
    };
    setChat((prev) => [...prev, turn]);
    const fu = followUps(hits, docs);
    setSuggestions(fu.length ? fu : SUGGESTED_QUESTIONS);
    setBusy(false);
  }, [busy, chunks, settings, docs, setChat, toast]);

  useEffect(() => {
    if (pendingQuestion) {
      const question = pendingQuestion;
      setPendingQuestion("");
      ask(question);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingQuestion]);

  useEffect(() => {
    logEnd.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [chat.length, streamText]);

  function exportChat() {
    if (!chat.length) { toast("Nothing to export yet — ask the index something first"); return; }
    const md = [
      "# Retrieva — index transcript",
      "",
      `Exported ${new Date().toLocaleString()} · ${docs.length} documents · ${chunks.length} chunks indexed`,
      "",
      ...chat.flatMap((t) => [
        t.role === "user" ? `## Question\n\n${t.text}` : `## Answer (${t.mode || "demo"} · groundedness ${t.groundedness ?? "—"}%)\n\n${t.text}`,
        ...(t.cites?.length
          ? ["", "**Sources:**", ...t.cites.map((c) => `${c.n}. ${c.docTitle} — § ${c.heading} (BM25 ${c.score.toFixed(2)})`)]
          : []),
        "",
      ]),
    ].join("\n");
    download("retrieva-transcript.md", md);
    toast("Transcript downloaded as Markdown");
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    ask(q);
  }

  return (
    <>
      <div className="main-head">
        <div>
          <span className="eyebrow">Index 01 · Ask</span>
          <h1>Ask the index</h1>
          <p>
            {docs.length} documents, {chunks.length} chunks indexed. Every answer names the engine that produced it and cites the passages it came from — click a red citation to inspect the evidence.
          </p>
        </div>
        <div className="spacer" />
        <span className={`stamp ${settings.engine === "demo" ? "amber" : "ok"}`}>
          {settings.engine === "live" ? "Live free AI · no key" : settings.engine === "byok" ? (settings.apiKey ? `${PROVIDERS[settings.provider].label} · your key` : "BYOK · no key saved") : "Demo extractive"}
        </span>
        <button className="btn ghost small" onClick={exportChat}>Export .md</button>
        {chat.length > 0 && (
          <button className="btn ghost small" onClick={() => { clearChat(); setLastHits([]); toast("Conversation cleared"); }}>
            Clear
          </button>
        )}
      </div>

      <div className="ask-grid">
        <section className="panel" aria-label="Conversation">
          <div className="chat-log">
            {chat.length === 0 && !busy && (
              <div className="empty-note">
                <span className="big">The index is open.</span>
                Ask about clinic cancellations, IELTS scores, breach clocks or emergency repairs — or add your own document and interrogate that instead. Live free AI is on by default; it needs no key.
              </div>
            )}
            {chat.map((t) => (
              <div key={t.id} className={`turn ${t.role}`}>
                <div className="who-line">
                  <span className="who">{t.role === "user" ? "Reader" : "Retrieva"}</span>
                  {t.mode && <span className="chip">{t.mode}</span>}
                </div>
                <div className="bubble">
                  {t.role === "assistant"
                    ? <AnswerText text={t.text} onCite={scrollToSource} />
                    : t.text}
                </div>
                {t.role === "assistant" && t.groundedness !== undefined && (
                  <div className="meta-line">
                    <span className="ground">
                      <span className="track"><span className="fill" style={{ width: `${t.groundedness}%`, display: "block" }} /></span>
                      <span className="lbl">Groundedness {t.groundedness}%</span>
                    </span>
                    {t.ms !== undefined && <span className="chip">{t.ms >= 1000 ? `${(t.ms / 1000).toFixed(1)}s` : `${t.ms} ms`}</span>}
                    {t.cites && t.cites.length > 0 && (
                      <span className="chip">{t.cites.length} source{t.cites.length === 1 ? "" : "s"} cited</span>
                    )}
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <div className="turn assistant">
                <div className="who-line"><span className="who">Retrieva</span><span className="chip">retrieving…</span></div>
                <div className="bubble">
                  {streamText
                    ? <AnswerText text={streamText} onCite={scrollToSource} streaming />
                    : <span style={{ color: "var(--muted)", fontStyle: "italic" }}>{status || `Scanning ${chunks.length} chunks for the passage that answers you`}<span className="caret" /></span>}
                </div>
              </div>
            )}
            <div ref={logEnd} />
          </div>

          <div style={{ marginTop: 24 }}>
            <div className="c-head"><label>Answer engine</label><span className="c-val">{settings.engine === "live" ? "free · no key" : settings.engine === "byok" ? "your key" : "verbatim quotes"}</span></div>
            <div className="engine-switch" role="group" aria-label="Answer engine">
              <button type="button" className={settings.engine === "live" ? "on" : ""} onClick={() => setSettings({ engine: "live" })}>● Live free AI</button>
              <button type="button" className={settings.engine === "demo" ? "on" : ""} onClick={() => setSettings({ engine: "demo" })}>Demo extractive</button>
              <button type="button" className={settings.engine === "byok" ? "on" : ""} onClick={() => setSettings({ engine: "byok" })}>Your API key</button>
            </div>
            <div className="status-line">
              <span className={`dot ${busy ? "busy" : ""}`} />
              <span>{status || (settings.engine === "live"
                ? "Pollinations keyless API · rate-limited ~1 question/45s · falls back honestly"
                : settings.engine === "byok"
                  ? (settings.apiKey ? `${PROVIDERS[settings.provider].label} key saved in this browser only` : "No key saved — add one in Settings")
                  : "Sentences quoted verbatim from retrieved passages · works offline")}</span>
            </div>
          </div>

          <form className="ask-box" onSubmit={onSubmit}>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="e.g. How long do repeat prescriptions take?"
              aria-label="Your question"
              disabled={busy}
            />
            <button className="btn amber" type="submit" disabled={busy || !q.trim()}>
              {busy ? "Reading…" : "Ask →"}
            </button>
          </form>
          <div className="followups">
            {suggestions.map((s) => (
              <button key={s} className="preset" onClick={() => ask(s)} disabled={busy}>{s}</button>
            ))}
          </div>
        </section>

        <aside className="rail" aria-label="Retrieved sources">
          <section className="panel">
            <h3>Retrieval dials</h3>
            <p className="panel-sub">Applied live to the next question.</p>
            <div className="control">
              <div className="c-head"><label>Retrieval method</label><span className="c-val">{settings.retrieval === "semantic" ? "embeddings" : "keywords"}</span></div>
              <div className="engine-switch" role="group" aria-label="Retrieval method">
                <button type="button" className={settings.retrieval === "bm25" ? "on" : ""} onClick={() => setSettings({ retrieval: "bm25" })}>BM25</button>
                <button type="button" className={settings.retrieval === "semantic" ? "on" : ""} onClick={() => setSettings({ retrieval: "semantic" })}>Semantic</button>
              </div>
              <div className="c-hint">Semantic downloads MiniLM (~23MB) once and embeds in your browser; if it fails, BM25 takes over and says so.</div>
            </div>
            <div className="control">
              <div className="c-head"><label htmlFor="topk">Top-k passages</label><span className="c-val">{settings.topK}</span></div>
              <input id="topk" type="range" min={1} max={10} step={1} value={settings.topK}
                onChange={(e) => setSettings({ topK: Number(e.target.value) })} />
              <div className="c-hint">More passages, wider net — and more chances to cite loosely.</div>
            </div>
            <div className="control" style={{ marginBottom: 0 }}>
              <div className="c-head"><label htmlFor="threshold">Score threshold</label><span className="c-val">{settings.threshold.toFixed(2)}</span></div>
              <input id="threshold" type="range" min={0} max={0.85} step={0.05} value={settings.threshold}
                onChange={(e) => setSettings({ threshold: Number(e.target.value) })} />
              <div className="c-hint">Raise it and weak evidence is refused rather than quoted.</div>
            </div>
          </section>

          {lastHits.length > 0 ? (
            lastHits.map((h, i) => (
              <article key={h.id} id={`source-${h.id}`} className={`source-card ${flashId === h.id ? "flash" : ""}`}>
                <div className="sc-head">
                  <span className="cite-chip" style={{ verticalAlign: "middle" }}>{i + 1}</span>
                  <span className="sc-title" title={h.docTitle}>{h.docTitle}</span>
                  <ScoreBar norm={h.norm} score={h.score} />
                </div>
                <div className="sc-heading">§ {h.heading}</div>
                <p className="sc-text"><Marked text={h.text} terms={h.matched} /></p>
                <div className="sc-foot">
                  <span className="matched">
                    {h.matched.map((m) => <span key={m} className="term">{m}</span>)}
                  </span>
                  <span className="chip">chunk {h.index + 1} · {h.tokens} tok</span>
                </div>
              </article>
            ))
          ) : (
            <section className="panel">
              <h3>Evidence tray</h3>
              <p className="panel-sub" style={{ marginBottom: 0 }}>
                Retrieved passages land here with their scores and matched terms highlighted — the paper trail behind every answer.
              </p>
              {settings.marginNotes && (
                <p className="margin-note" style={{ marginTop: 16 }}>← start with a suggested question, watch the evidence fill</p>
              )}
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
