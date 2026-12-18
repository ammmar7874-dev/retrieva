// Retrieva core RAG engine — original implementation.
// Chunking + BM25 retrieval + extractive answering, all in TypeScript so the
// demo runs with zero keys. The Python service in services/api mirrors this
// pipeline with LangChain + FAISS for production use.

export type Doc = {
  id: string;
  title: string;
  collection: string;
  source: string;
  addedAt: string;
  body: string;
};

export type Chunk = {
  id: string;
  docId: string;
  docTitle: string;
  heading: string;
  index: number;
  text: string;
  chars: number;
  tokens: number;
};

export type ScoredChunk = Chunk & { score: number; norm: number; matched: string[] };

export const SEED_DOCS: Doc[] = [
  {
    id: "northgate-handbook",
    title: "Northgate Clinic — Patient Handbook 2026",
    collection: "Healthcare",
    source: "Clinic administration, rev. 11",
    addedAt: "2026-11-28",
    body: `## Appointments and cancellations
Northgate Clinic opens Monday to Friday, 8:00am to 6:30pm, and Saturday 9:00am to 1:00pm for pre-booked appointments only. Standard GP appointments last 12 minutes; if you have more than one problem to discuss, ask reception for a double appointment of 24 minutes so the clinician is not rushed. You can book up to 28 days ahead online, by phone on 01632 960 417, or at the front desk.

If you cannot attend, please cancel at least 24 hours before your appointment so the slot can be offered to another patient. In November 2026, 317 appointments were missed without notice, which is roughly 26 clinical hours lost. Patients who miss three appointments in a rolling six-month period without cancelling may be asked to book on the day only.

## Fees for non-NHS services
Some services fall outside NHS provision and carry a fee. A private medical certificate costs £38, a fit-to-fly letter £52, and a full medical report for insurance purposes £118. Travel vaccinations are charged per dose: hepatitis B is £41, rabies £67 per dose across a three-dose course, and yellow fever £74 including the certificate. Payment is taken at reception by card; we stopped accepting cheques in March 2025.

## Repeat prescriptions
Repeat prescriptions take two working days to process, so order at least 48 hours before you run out. Requests made after 4:00pm count from the next working day. Controlled medicines, including tramadol and diazepam, cannot be ordered through the app and need a clinician review every 90 days. If your pharmacy is closed, the late-night pharmacy on Fenwick Road dispenses until 11:00pm, seven days a week.

## Test results
Blood test results usually return within 3 to 5 working days; imaging reports from the hospital can take up to 14 days. We only contact you if a result needs action, but you can view every result in the patient app once a clinician has filed it. If you have not heard anything after 10 working days and you are worried, call reception and ask for the results line rather than booking a new appointment.

## Out of hours and emergencies
When the clinic is closed, call NHS 111 for urgent advice that cannot wait until morning. For chest pain, signs of stroke, severe bleeding or difficulty breathing, always dial 999 first and do not drive yourself to hospital. The nearest urgent treatment centre is at St Cuthbert's, open 8:00am to 10:00pm daily, and it can X-ray limbs and stitch wounds without an appointment.

## Registering and records
New patients need proof of address dated within the last three months and photo ID; we register people living inside the practice boundary, roughly within 3.2 miles of the clinic. Your summary care record is shared with other NHS services unless you opt out at reception. Subject access requests for a full copy of your record are free and we respond within 30 calendar days.`,
  },
  {
    id: "fernholt-security",
    title: "Fernholt Systems — Information Security Policy v4.2",
    collection: "Engineering",
    source: "Security office, approved 2026-09-14",
    addedAt: "2026-12-02",
    body: `## Scope and ownership
This policy applies to every Fernholt Systems employee, contractor and intern who touches production data or customer systems. The Head of Security, currently Ingrid Halvorsen, owns the policy and reviews it every six months or after any severity-1 incident, whichever comes first. Exceptions need written approval with an expiry date no longer than 90 days.

## Authentication and access
Multi-factor authentication is mandatory on every account that can reach production, using a hardware key or authenticator app; SMS codes were retired in January 2026 after a SIM-swap attempt against a support engineer. Passwords must be at least 14 characters and are screened against known breach corpora at creation. Access follows least privilege: production database access is granted just-in-time for a maximum of 4 hours and every session is logged.

## Encryption and data handling
Customer data is encrypted at rest with AES-256 and in transit with TLS 1.3; TLS 1.2 is the minimum accepted for legacy integrations and anything older is rejected at the load balancer. Backups are taken every 6 hours, retained for 35 days, and restore-tested on the first Tuesday of each month. Production data must never be copied to a laptop, and test environments use synthetic data generated by the seedsmith tool.

## Incident response
Anyone who suspects a security incident must page the on-call engineer and notify security@fernholt.example within one hour of discovery — speed matters more than certainty, and nobody is punished for a false alarm. Confirmed personal-data breaches are assessed against the 72-hour regulatory notification clock from the moment of confirmation. A blameless post-incident review is published internally within 10 working days.

## Vendors and subprocessors
New subprocessors that handle customer data need a security review, a signed DPA, and entry in the public subprocessor list at least 30 days before first use. Vendor access to our systems expires automatically after 90 days unless renewed. In 2026 we reviewed 41 vendors and rejected 6, mostly for refusing breach-notification terms shorter than 72 hours.

## Devices and remote work
Company laptops are encrypted, managed, and auto-lock after 5 minutes idle. Public Wi-Fi is fine only through the company VPN, which must be on before opening email or chat. Lost or stolen devices must be reported within 2 hours so remote wipe can start while the battery lasts.`,
  },
  {
    id: "aldermere-prospectus",
    title: "University of Aldermere — MSc Data Science Prospectus 2026/27",
    collection: "Education",
    source: "Admissions office, entry September 2027",
    addedAt: "2026-12-05",
    body: `## Programme overview
The MSc Data Science at Aldermere is a 12-month, full-time programme taught on the Kingsway campus, with an optional 18-month route including a placement year. The 2026 cohort had 87 students from 23 countries. Teaching runs in three terms: foundations from September to December, specialisms from January to April, and the dissertation from May to August.

## Entry requirements
Applicants need a bachelor's degree at 2:1 level or above in a numerate subject — computer science, mathematics, statistics, engineering or economics are typical. We accept applicants with a 2:2 plus at least two years of relevant data work. Every applicant must show evidence of programming in Python and of undergraduate-level statistics; a short online maths diagnostic is sent after application and takes about 40 minutes.

## English language
If English is not your first language, you need IELTS 6.5 overall with no band below 6.0, or an equivalent such as TOEFL iBT 88 or Duolingo 120. Scores must be less than two years old at the start of the course. Applicants who narrowly miss the requirement can take the 10-week pre-sessional English course, which costs £3,450 and guarantees progression if passed at 60 percent.

## Fees and funding
Tuition for September 2027 entry is £14,750 for home students and £27,900 for international students, payable in three instalments. The Aldermere Excellence Scholarship covers 25 percent of tuition for around 14 students each year and is decided on the strength of the personal statement — no separate application is needed. Alumni of Aldermere receive an automatic 15 percent discount.

## Modules and dissertation
Core modules are Statistical Learning, Data Engineering with Python, and Machine Learning Systems, each worth 30 credits. Options include Natural Language Processing, Bayesian Methods, and Geospatial Analytics. The dissertation is 60 credits and roughly 12,000 words; past topics include forecasting A&E waiting times and detecting crop stress from satellite imagery. Industry partners offered 31 dissertation briefs in 2026.

## Deadlines and applying
Applications for September 2027 close on 31 January 2027 for international applicants who need a visa, and 30 June 2027 for home applicants. Decisions are normally returned within 6 weeks. A deposit of £2,000 secures a place and is deducted from the first tuition instalment; it is refundable if a visa application is refused.`,
  },
  {
    id: "harbourlight-repairs",
    title: "Harbourlight Housing — Tenant Repairs Guide",
    collection: "Housing",
    source: "Resident services, edition 7",
    addedAt: "2026-12-09",
    body: `## Reporting a repair
Report repairs through the resident portal, by phone on 0800 555 214, or in person at the Saltmarsh office. You will get a reference number starting with HL- and a text message confirming the appointment window, which is either 8:00am–12:00pm or 12:00pm–5:00pm. Please keep the reference number; quoting it cuts the average call by about four minutes.

## Emergency repairs
Emergencies are problems that risk safety or serious damage: a burst pipe flooding the flat, total loss of heating in winter, a broken front-door lock, or sparking electrics. We attend emergencies within 4 hours, day or night, and make the home safe on that first visit even if the full repair needs a second appointment. A dripping tap is not an emergency, however annoying.

## Routine repairs and timescales
Routine repairs — a sticking window, a faulty extractor fan, a cracked tile — are completed within 28 calendar days, and 91 percent were finished inside that target last year. Planned works such as kitchen replacements run on a 5-year programme; your block's year is shown in the portal. If we miss an appointment without telling you, you are entitled to a £25 voucher.

## Damp and mould
Tell us as soon as mould appears; do not wait for it to spread. A surveyor visits within 14 days, and where mould is severe we treat it within 7 days of the report under our damp charter. Keep trickle vents open and dry clothes near an open window where you can — a load of washing releases roughly 2 litres of water into the air. Painting over mould without treating the cause is not an acceptable repair and our contractors are instructed not to do it.

## What tenants are responsible for
Tenants replace light bulbs, unblock sinks caused by grease or hair, and maintain their own appliances and floor coverings. Garden fences between two Harbourlight homes are our responsibility; fences facing a public footpath are shared. If a repair is needed because of damage rather than wear, we may recharge the cost, but we always agree this with you before work starts.

## Heating and hot water
Boilers are serviced every 12 months and we need access for the safety check; after three missed appointments we can apply for a court access order, which nobody wants. If your heating fails between November and February and someone in the home is over 75 or under 5, the job is upgraded to urgent and attended within 24 hours.`,
  },
];

// ---------- chunking ----------

export function estimateTokens(text: string): number {
  return Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length * 1.33));
}

export function chunkDocument(doc: Doc, chunkSize: number, overlap: number): Chunk[] {
  const sections: { heading: string; text: string }[] = [];
  let heading = "Opening";
  let buf: string[] = [];
  for (const line of doc.body.split("\n")) {
    if (line.startsWith("## ")) {
      if (buf.join(" ").trim()) sections.push({ heading, text: buf.join("\n").trim() });
      heading = line.replace(/^##\s*/, "").trim();
      buf = [];
    } else buf.push(line);
  }
  if (buf.join(" ").trim()) sections.push({ heading, text: buf.join("\n").trim() });

  const chunks: Chunk[] = [];
  let idx = 0;
  for (const sec of sections) {
    const paras = sec.text.split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " ").trim()).filter(Boolean);
    let cur = "";
    const flush = () => {
      const text = cur.trim();
      if (!text) return;
      chunks.push({
        id: `${doc.id}#${idx}`,
        docId: doc.id,
        docTitle: doc.title,
        heading: sec.heading,
        index: idx,
        text,
        chars: text.length,
        tokens: estimateTokens(text),
      });
      idx += 1;
      cur = overlap > 0 ? text.slice(-overlap) : "";
    };
    for (const para of paras) {
      if (para.length > chunkSize) {
        // long paragraph: sentence-pack it
        const sentences = para.match(/[^.!?]+[.!?]+["']?\s*/g) || [para];
        for (const s of sentences) {
          if (cur && cur.length + s.length > chunkSize) flush();
          cur += (cur && !cur.endsWith(" ") ? " " : "") + s.trim();
        }
      } else {
        if (cur && cur.length + para.length + 1 > chunkSize) flush();
        cur += (cur && !cur.endsWith(" ") ? " " : "") + para;
      }
    }
    // flush remainder without carrying overlap into the next section
    const tail = cur.trim();
    if (tail && tail.length > overlap + 20) {
      chunks.push({
        id: `${doc.id}#${idx}`,
        docId: doc.id,
        docTitle: doc.title,
        heading: sec.heading,
        index: idx,
        text: tail,
        chars: tail.length,
        tokens: estimateTokens(tail),
      });
      idx += 1;
    }
    cur = "";
  }
  return chunks;
}

export function chunkAll(docs: Doc[], chunkSize: number, overlap: number): Chunk[] {
  return docs.flatMap((d) => chunkDocument(d, chunkSize, overlap));
}

// ---------- BM25 retrieval ----------

const STOP = new Set(
  "the a an and or of to in is are was were be been for on with as at by it its this that from you your we our they their he she his her not no do does did can could should would will shall may might must if then than so such into about over under after before between within without per via what when where which who whom why how".split(" ")
);

/** Light stemming so emergencies/emergency, breaches/breach, scores/score meet. */
const NO_STEM = new Set(["ielts", "msc", "aes", "nhs", "tls", "mfa"]);

export function stem(t: string): string {
  if (NO_STEM.has(t)) return t;
  if (t.length > 4 && t.endsWith("ies")) return t.slice(0, -3) + "y";
  if (t.length > 5 && t.endsWith("ing")) return t.slice(0, -3);
  if (t.length > 4 && t.endsWith("ed")) return t.slice(0, -2);
  // breaches -> breach, but scores -> score (not "scor")
  if (t.length > 4 && /(s|x|z|ch|sh)es$/.test(t)) return t.slice(0, -2);
  if (t.length > 3 && t.endsWith("s") && !t.endsWith("ss")) return t.slice(0, -1);
  return t;
}

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g) || [])
    .map((t) => stem(t.replace(/'s$/, "")))
    .filter((t) => t.length > 1 && !STOP.has(t));
}

/** notified/notification, regulators/regulatory — shared-prefix soft match. */
export function softMatch(a: string, b: string): boolean {
  if (a === b) return true;
  const n = Math.min(a.length, b.length);
  if (n < 6) return false;
  let i = 0;
  while (i < n && a[i] === b[i]) i += 1;
  return i >= 5;
}

export function retrieve(chunks: Chunk[], query: string, topK: number, threshold: number): ScoredChunk[] {
  const qTerms = [...new Set(tokenize(query))];
  if (!qTerms.length || !chunks.length) return [];
  const N = chunks.length;
  const docTokens = chunks.map((c) => tokenize(c.heading + " " + c.text));
  const avgLen = docTokens.reduce((a, t) => a + t.length, 0) / N || 1;
  const df = new Map<string, number>();
  for (const toks of docTokens) for (const t of new Set(toks)) df.set(t, (df.get(t) || 0) + 1);

  const k1 = 1.5;
  const b = 0.75;
  const scored: ScoredChunk[] = chunks.map((chunk, i) => {
    const toks = docTokens[i];
    const tf = new Map<string, number>();
    for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
    let score = 0;
    const matched: string[] = [];
    for (const term of qTerms) {
      let f = tf.get(term) || 0;
      // soft prefix matches count at reduced weight (notified ~ notification)
      if (!f) {
        for (const [tok, count] of tf) if (softMatch(term, tok)) f += count * 0.55;
      }
      if (!f) continue;
      matched.push(term);
      const n = df.get(term) || 1;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      // idf exponent >1 so rare, decisive terms (IELTS, AES-256) outrank
      // repeated generic ones (data, science, document)
      score += Math.pow(idf, 2.0) * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * toks.length) / avgLen)));
    }
    // small heading boost: a term in the section heading is a strong signal
    const headingTerms = new Set(tokenize(chunk.heading));
    for (const term of qTerms) if (headingTerms.has(term)) score *= 1.12;
    const norm = score / (score + 4);
    return { ...chunk, score, norm, matched };
  });

  return scored
    .filter((c) => c.score > 0 && c.norm >= threshold)
    .sort((a, b2) => b2.score - a.score)
    .slice(0, topK);
}

// ---------- extractive answering (demo mode) ----------

export type AnswerPart = { text: string; cite: number }; // cite = 1-based rank, 0 = none

export function extractiveAnswer(query: string, hits: ScoredChunk[]): { parts: AnswerPart[]; groundedness: number } {
  if (!hits.length) {
    return {
      parts: [{ text: "I searched the whole shelf and nothing in these documents answers that. Try different words, lower the score threshold, or add a document that covers it — I would rather say so than invent an answer.", cite: 0 }],
      groundedness: 0,
    };
  }
  const qTerms = [...new Set(tokenize(query))];
  const candidates: { text: string; cite: number; score: number }[] = [];
  hits.forEach((hit, rank) => {
    // split on sentence ends, but never inside decimals like TLS 1.3 or £2,000.50
    const sentences = hit.text.split(/(?<=[.!?])\s+(?=[A-Z0-9"'])/).filter(Boolean);
    for (const raw of sentences) {
      const s = raw.trim();
      if (s.length < 30) continue;
      const sTerms = tokenize(s);
      const overlap = qTerms.filter((q) => sTerms.some((t) => softMatch(q, t))).length;
      const wantsNumber = /\b(how|when|what)\b/i.test(query) && /\d/.test(s) ? 1.6 : 0;
      const thinEvidence = overlap <= 1 ? 2.2 : 0;
      const score = overlap * 2 + hit.norm * 3 + wantsNumber - thinEvidence - Math.max(0, s.length - 260) / 220;
      candidates.push({ text: s, cite: rank + 1, score });
    }
  });
  candidates.sort((a, b) => b.score - a.score);
  const picked = candidates.slice(0, 4).sort((a, b) => a.cite - b.cite);
  const seen = new Set<string>();
  const parts: AnswerPart[] = [];
  for (const p of picked) {
    const key = p.text.slice(0, 60);
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push({ text: p.text, cite: p.cite });
  }
  const groundedness = Math.round(
    (hits.reduce((a, h, i) => a + h.norm / (i + 1), 0) / hits.reduce((a, _h, i) => a + 1 / (i + 1), 0)) * 100
  );
  return { parts, groundedness };
}

export function followUps(hits: ScoredChunk[], docs: Doc[]): string[] {
  const out: string[] = [];
  const headings = new Set<string>();
  for (const h of hits) {
    const doc = docs.find((d) => d.id === h.docId);
    if (!doc) continue;
    for (const line of doc.body.split("\n")) {
      if (line.startsWith("## ")) headings.add(line.replace(/^##\s*/, "").trim());
    }
  }
  for (const h of headings) {
    if (hits.some((x) => x.heading === h)) continue;
    out.push(`What does the document say about ${h.toLowerCase()}?`);
    if (out.length >= 3) break;
  }
  return out;
}

// ---------- evaluation presets ----------

export type EvalCase = { q: string; expectDoc: string; note: string };

export const EVAL_CASES: EvalCase[] = [
  { q: "How much notice do I need to cancel a clinic appointment?", expectDoc: "northgate-handbook", note: "24-hour cancellation rule" },
  { q: "How long do repeat prescriptions take to process?", expectDoc: "northgate-handbook", note: "two working days" },
  { q: "What encryption is used for customer data at rest?", expectDoc: "fernholt-security", note: "AES-256" },
  { q: "Within how many hours must a data breach be notified to regulators?", expectDoc: "fernholt-security", note: "72-hour clock" },
  { q: "What IELTS score is needed for the MSc Data Science?", expectDoc: "aldermere-prospectus", note: "6.5, no band below 6.0" },
  { q: "When do international applications close for September entry?", expectDoc: "aldermere-prospectus", note: "31 January 2027" },
  { q: "How quickly are emergency housing repairs attended?", expectDoc: "harbourlight-repairs", note: "within 4 hours" },
  { q: "What happens after severe mould is reported?", expectDoc: "harbourlight-repairs", note: "treated within 7 days" },
];

export const SUGGESTED_QUESTIONS = [
  "How much notice do I need to cancel a clinic appointment?",
  "What IELTS score does Aldermere require?",
  "How fast must a security incident be reported at Fernholt?",
  "How quickly are emergency repairs attended?",
];

export function docHeadings(doc: Doc): string[] {
  return doc.body.split("\n").filter((l) => l.startsWith("## ")).map((l) => l.replace(/^##\s*/, "").trim());
}

export function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}
