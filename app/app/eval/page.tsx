"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import { EVAL_CASES, retrieve } from "@/lib/rag";
import { ScoreBar } from "@/components/ui";

type Result = {
  q: string;
  expectTitle: string;
  note: string;
  hit: boolean;
  rank: number; // 1-based, 0 = not found
  topTitle: string;
  topScore: number;
  topNorm: number;
};

export default function EvalPage() {
  const { docs, chunks, settings } = useStore();
  const [results, setResults] = useState<Result[] | null>(null);
  const [running, setRunning] = useState(false);
  const [ranAt, setRanAt] = useState("");

  function run() {
    setRunning(true);
    setResults(null);
    // small staged reveal so the run reads as work, not magic
    const out: Result[] = EVAL_CASES.map((c) => {
      const hits = retrieve(chunks, c.q, settings.topK, settings.threshold);
      const rank = hits.findIndex((h) => h.docId === c.expectDoc) + 1;
      return {
        q: c.q,
        expectTitle: docs.find((d) => d.id === c.expectDoc)?.title || c.expectDoc,
        note: c.note,
        hit: rank > 0,
        rank,
        topTitle: hits[0]?.docTitle || "— nothing retrieved —",
        topScore: hits[0]?.score || 0,
        topNorm: hits[0]?.norm || 0,
      };
    });
    out.forEach((r, i) => {
      setTimeout(() => {
        setResults((prev) => [...(prev || []), r]);
        if (i === out.length - 1) {
          setRunning(false);
          setRanAt(new Date().toLocaleTimeString());
        }
      }, 260 * (i + 1));
    });
  }

  const done = results?.length === EVAL_CASES.length;
  const hits = results?.filter((r) => r.hit).length || 0;
  const recall = done ? hits / EVAL_CASES.length : null;
  const mrr = done
    ? results!.reduce((a, r) => a + (r.rank > 0 ? 1 / r.rank : 0), 0) / EVAL_CASES.length
    : null;

  return (
    <>
      <div className="main-head">
        <div>
          <span className="eyebrow">Index 04 · Evaluation</span>
          <h1>Does retrieval actually work?</h1>
          <p>
            Eight questions with known answers, run against the live index at your current dials
            (top-{settings.topK}, threshold {settings.threshold.toFixed(2)}, {settings.chunkSize}-char chunks).
            Change a dial, run again, compare.
          </p>
        </div>
        <div className="spacer" />
        <button className="btn amber" onClick={run} disabled={running}>
          {running ? "Examining…" : results ? "Run the exam again" : "Run the exam →"}
        </button>
      </div>

      <div className="stat-strip">
        <div className="stat">
          <div className="v">{recall !== null ? `${Math.round(recall * 100)}%` : "—"}</div>
          <div className="l">Recall@{settings.topK}</div>
        </div>
        <div className="stat">
          <div className="v">{mrr !== null ? mrr.toFixed(2) : "—"}</div>
          <div className="l">Mean reciprocal rank</div>
        </div>
        <div className="stat">
          <div className="v">{done ? `${hits}/${EVAL_CASES.length}` : "—"}</div>
          <div className="l">Questions passed</div>
        </div>
        <div className="stat">
          <div className="v">{ranAt || "—"}</div>
          <div className="l">Last examined</div>
        </div>
      </div>

      <section className="panel" style={{ padding: 0, overflow: "hidden" }}>
        <div className="table-scroll">
          <table className="eval-table">
            <thead>
              <tr>
                <th>Question</th>
                <th>Expected document</th>
                <th>Top result</th>
                <th>Verdict</th>
              </tr>
            </thead>
            <tbody>
              {EVAL_CASES.map((c, i) => {
                const r = results?.[i];
                return (
                  <tr key={c.q}>
                    <td>
                      {c.q}
                      <div className="mono" style={{ color: "var(--muted)", marginTop: 4 }}>answer: {c.note}</div>
                    </td>
                    <td className="mono">{docs.find((d) => d.id === c.expectDoc)?.title || c.expectDoc}</td>
                    <td>
                      {r ? (
                        <span style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                          <span style={{ flex: "1 1 auto", minWidth: 0, overflowWrap: "break-word" }}>{r.topTitle}</span>
                          <ScoreBar norm={r.topNorm} score={r.topScore} />
                        </span>
                      ) : (
                        <span style={{ color: "var(--muted)", fontStyle: "italic" }}>{running ? "checking…" : "not run yet"}</span>
                      )}
                    </td>
                    <td>
                      {r ? (
                        r.hit
                          ? <span className="stamp ok">Hit · rank {r.rank}</span>
                          : <span className="stamp bad">Miss</span>
                      ) : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {settings.marginNotes && (
        <p className="margin-note" style={{ marginTop: 22 }}>
          honest note: these questions were written against the seed documents — delete a document and watch its rows fail. That is the point of an eval.
        </p>
      )}
    </>
  );
}
