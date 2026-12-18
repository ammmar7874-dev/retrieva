"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import { PROVIDERS, Provider, askProvider } from "@/lib/llm";
import { retrieve } from "@/lib/rag";

export default function SettingsPage() {
  const { settings, setSettings, chunks, resetLibrary, clearChat, toast } = useStore();
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState("");

  async function testKey() {
    if (!settings.apiKey.trim()) { toast("Paste a key first — Groq and Gemini both have free tiers"); return; }
    setTesting(true);
    setTestResult("");
    try {
      const hits = retrieve(chunks, "How much notice to cancel a clinic appointment?", 2, 0);
      const reply = await askProvider(settings.provider, settings.apiKey.trim(), settings.model,
        "How much notice do I need to cancel a clinic appointment?", hits);
      setTestResult(reply);
      toast(`${PROVIDERS[settings.provider].label} key works — generative answers are live`);
    } catch (err) {
      setTestResult("");
      toast(`Key test failed: ${err instanceof Error ? err.message : "network error"}. Live free AI and demo mode still work.`);
    } finally {
      setTesting(false);
    }
  }

  return (
    <>
      <div className="main-head">
        <div>
          <span className="eyebrow">Index 05 · Settings &amp; engines</span>
          <h1>Engines &amp; keys</h1>
          <p>
            Three honest engines: live free AI with no key at all, verbatim extractive demo,
            or your own provider key. Retrieval and citations stay exactly the same either way.
          </p>
        </div>
        <div className="spacer" />
        <span className={`stamp ${settings.engine === "demo" ? "amber" : "ok"}`}>
          {settings.engine === "live" ? "Live free AI" : settings.engine === "byok" ? (settings.apiKey ? "Your key connected" : "BYOK · no key") : "Demo extractive"}
        </span>
      </div>

      <section className="panel" style={{ marginBottom: 26 }}>
        <h3>Answer engine</h3>
        <p className="panel-sub">
          The badge on every answer names which engine produced it. Live free AI uses the
          Pollinations keyless API (rate-limited, roughly one question per 45 seconds) and
          falls back to extractive quotes — labelled — if it cannot answer.
        </p>
        <div className="engine-switch" role="group" aria-label="Answer engine">
          <button type="button" className={settings.engine === "live" ? "on" : ""} onClick={() => setSettings({ engine: "live" })}>● Live free AI</button>
          <button type="button" className={settings.engine === "demo" ? "on" : ""} onClick={() => setSettings({ engine: "demo" })}>Demo extractive</button>
          <button type="button" className={settings.engine === "byok" ? "on" : ""} onClick={() => setSettings({ engine: "byok" })}>Your API key</button>
        </div>
        <div className="toggle-row" style={{ marginTop: 10 }}>
          <div>
            <div style={{ fontWeight: 800 }}>Semantic retrieval</div>
            <div style={{ color: "var(--muted)", fontSize: 14 }}>
              Embed chunks with MiniLM in your browser (~23MB once) instead of BM25 keywords.
              Falls back to BM25, labelled, if the model cannot load.
            </div>
          </div>
          <button className={`switch ${settings.retrieval === "semantic" ? "on" : ""}`} role="switch"
            aria-checked={settings.retrieval === "semantic"} aria-label="Toggle semantic retrieval"
            onClick={() => setSettings({ retrieval: settings.retrieval === "semantic" ? "bm25" : "semantic" })} />
        </div>
      </section>

      <section className="panel" style={{ marginBottom: 26 }}>
        <h3>Bring your own key</h3>
        <p className="panel-sub">
          Your key is stored only in this browser&apos;s localStorage and sent directly to the
          provider you pick. It never touches our server — there isn&apos;t one.
        </p>
        <div className="provider-grid">
          {(Object.keys(PROVIDERS) as Provider[]).map((p) => (
            <button key={p} className={`provider-card ${settings.provider === p ? "on" : ""}`}
              onClick={() => setSettings({ provider: p, model: "", engine: "byok" })}>
              <span className="p-name">{PROVIDERS[p].label}</span>
              <span className="p-note" style={{ display: "block" }}>{PROVIDERS[p].freeNote}</span>
              <span className="p-model" style={{ display: "block" }}>{PROVIDERS[p].defaultModel}</span>
            </button>
          ))}
        </div>
        <div className="field">
          <label htmlFor="api-key">{PROVIDERS[settings.provider].label} API key</label>
          <input id="api-key" type="password" value={settings.apiKey} autoComplete="off"
            onChange={(e) => setSettings({ apiKey: e.target.value })}
            placeholder={PROVIDERS[settings.provider].keyHint} />
          <span className="hint">Leave empty to stay in extractive demo mode. Clearing this field disconnects instantly.</span>
        </div>
        <div className="field">
          <label htmlFor="model">Model (optional)</label>
          <input id="model" value={settings.model} onChange={(e) => setSettings({ model: e.target.value })}
            placeholder={PROVIDERS[settings.provider].defaultModel} />
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
          <button className="btn amber" onClick={testKey} disabled={testing}>
            {testing ? "Asking the provider…" : "Test key with a real question"}
          </button>
          {settings.apiKey && (
            <button className="btn ghost" onClick={() => { setSettings({ apiKey: "" }); setTestResult(""); toast("Key removed — back to demo mode"); }}>
              Remove key
            </button>
          )}
        </div>
        {testResult && (
          <div style={{ marginTop: 20, borderLeft: "4px solid var(--red)", padding: "4px 0 4px 18px", fontSize: 17.5, lineHeight: 1.65 }}>
            <span className="eyebrow" style={{ marginBottom: 8 }}>Provider reply</span>
            <p style={{ margin: 0 }}>{testResult}</p>
          </div>
        )}
      </section>

      <div className="two-col">
        <section className="panel">
          <h3>Retrieval defaults</h3>
          <p className="panel-sub">Shared by Ask, Chunk lab and Evaluation. Saved automatically.</p>
          <div className="control">
            <div className="c-head"><label htmlFor="s-cs">Chunk size</label><span className="c-val">{settings.chunkSize} chars</span></div>
            <input id="s-cs" type="range" min={300} max={1600} step={50} value={settings.chunkSize}
              onChange={(e) => setSettings({ chunkSize: Number(e.target.value) })} />
          </div>
          <div className="control">
            <div className="c-head"><label htmlFor="s-ov">Chunk overlap</label><span className="c-val">{settings.overlap} chars</span></div>
            <input id="s-ov" type="range" min={0} max={300} step={10} value={settings.overlap}
              onChange={(e) => setSettings({ overlap: Number(e.target.value) })} />
          </div>
          <div className="control">
            <div className="c-head"><label htmlFor="s-k">Top-k passages</label><span className="c-val">{settings.topK}</span></div>
            <input id="s-k" type="range" min={1} max={10} step={1} value={settings.topK}
              onChange={(e) => setSettings({ topK: Number(e.target.value) })} />
          </div>
          <div className="control" style={{ marginBottom: 0 }}>
            <div className="c-head"><label htmlFor="s-th">Score threshold</label><span className="c-val">{settings.threshold.toFixed(2)}</span></div>
            <input id="s-th" type="range" min={0} max={0.85} step={0.05} value={settings.threshold}
              onChange={(e) => setSettings({ threshold: Number(e.target.value) })} />
          </div>
        </section>

        <section className="panel">
          <h3>Reading room preferences</h3>
          <p className="panel-sub">Small mercies, remembered between visits.</p>
          <div className="toggle-row">
            <div className="t-main">
              <div className="t-title">Margin notes</div>
              <div className="t-sub">Small red index notes that explain each screen.</div>
            </div>
            <button className={`switch ${settings.marginNotes ? "on" : ""}`} role="switch" aria-checked={settings.marginNotes}
              aria-label="Toggle index notes" onClick={() => setSettings({ marginNotes: !settings.marginNotes })} />
          </div>
          <div className="toggle-row">
            <div className="t-main">
              <div className="t-title">Conversation</div>
              <div className="t-sub">Clear the current transcript from this browser.</div>
            </div>
            <button className="btn ghost small" onClick={() => { clearChat(); toast("Conversation cleared"); }}>Clear chat</button>
          </div>
          <div className="toggle-row" style={{ borderBottom: "none" }}>
            <div className="t-main">
              <div className="t-title">Seed documents</div>
              <div className="t-sub">Restore the four original volumes, removing your additions.</div>
            </div>
            <button className="btn ghost small" onClick={resetLibrary}>Restore</button>
          </div>
        </section>
      </div>
    </>
  );
}
