"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from "react";
import { Doc, SEED_DOCS, chunkAll, Chunk } from "./rag";
import type { Provider } from "./llm";

export type Settings = {
  chunkSize: number;
  overlap: number;
  topK: number;
  threshold: number;
  provider: Provider;
  engine: "live" | "demo" | "byok";
  retrieval: "bm25" | "semantic";
  apiKey: string;
  model: string;
  marginNotes: boolean;
};

export type ChatTurn = {
  id: string;
  role: "user" | "assistant";
  text: string;
  cites?: { n: number; chunkId: string; docTitle: string; heading: string; score: number }[];
  groundedness?: number;
  mode?: string;
  ms?: number;
  at: string;
};

export type Toast = { id: number; msg: string; undo?: () => void };

const DEFAULT_SETTINGS: Settings = {
  chunkSize: 700,
  overlap: 90,
  topK: 4,
  threshold: 0,
  provider: "groq",
  engine: "live",
  retrieval: "bm25",
  apiKey: "",
  model: "",
  marginNotes: true,
};

type Store = {
  docs: Doc[];
  chunks: Chunk[];
  settings: Settings;
  setSettings: (patch: Partial<Settings>) => void;
  addDoc: (doc: Doc) => void;
  deleteDoc: (id: string) => void;
  resetLibrary: () => void;
  chat: ChatTurn[];
  setChat: (fn: (prev: ChatTurn[]) => ChatTurn[]) => void;
  clearChat: () => void;
  toasts: Toast[];
  toast: (msg: string, undo?: () => void) => void;
  dismissToast: (id: number) => void;
  paletteOpen: boolean;
  setPaletteOpen: (v: boolean) => void;
  pendingQuestion: string;
  setPendingQuestion: (q: string) => void;
};

const Ctx = createContext<Store | null>(null);

const LS_DOCS = "retrieva-v1-docs";
const LS_SETTINGS = "retrieva-v2-settings";
const LS_CHAT = "retrieva-v1-chat";

export function StoreProvider({ children }: { children: ReactNode }) {
  const [docs, setDocs] = useState<Doc[]>(SEED_DOCS);
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [chat, setChatState] = useState<ChatTurn[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [pendingQuestion, setPendingQuestion] = useState("");
  const hydrated = useRef(false);
  const toastId = useRef(0);

  useEffect(() => {
    try {
      const d = localStorage.getItem(LS_DOCS);
      if (d) setDocs(JSON.parse(d));
      const s = localStorage.getItem(LS_SETTINGS);
      if (s) setSettingsState({ ...DEFAULT_SETTINGS, ...JSON.parse(s) });
      const c = localStorage.getItem(LS_CHAT);
      if (c) setChatState(JSON.parse(c));
    } catch { /* corrupted storage: fall back to seed */ }
    hydrated.current = true;
  }, []);

  useEffect(() => { if (hydrated.current) localStorage.setItem(LS_DOCS, JSON.stringify(docs)); }, [docs]);
  useEffect(() => { if (hydrated.current) localStorage.setItem(LS_SETTINGS, JSON.stringify(settings)); }, [settings]);
  useEffect(() => { if (hydrated.current) localStorage.setItem(LS_CHAT, JSON.stringify(chat.slice(-40))); }, [chat]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
      if (e.key === "Escape") setPaletteOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toast = useCallback((msg: string, undo?: () => void) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-3), { id, msg, undo }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
  }, []);

  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const setSettings = useCallback((patch: Partial<Settings>) => {
    setSettingsState((s) => ({ ...s, ...patch }));
  }, []);

  const addDoc = useCallback((doc: Doc) => setDocs((d) => [doc, ...d]), []);

  const deleteDoc = useCallback((id: string) => {
    setDocs((d) => {
      const removed = d.find((x) => x.id === id);
      if (removed) {
        toast(`Removed “${removed.title}” from the shelf`, () => setDocs((cur) => [removed, ...cur]));
      }
      return d.filter((x) => x.id !== id);
    });
  }, [toast]);

  const resetLibrary = useCallback(() => {
    setDocs(SEED_DOCS);
    toast("Library restored to the four seed volumes");
  }, [toast]);

  const setChat = useCallback((fn: (prev: ChatTurn[]) => ChatTurn[]) => setChatState(fn), []);
  const clearChat = useCallback(() => setChatState([]), []);

  const chunks = useMemo(
    () => chunkAll(docs, settings.chunkSize, settings.overlap),
    [docs, settings.chunkSize, settings.overlap]
  );

  const value: Store = {
    docs, chunks, settings, setSettings, addDoc, deleteDoc, resetLibrary,
    chat, setChat, clearChat, toasts, toast, dismissToast,
    paletteOpen, setPaletteOpen, pendingQuestion, setPendingQuestion,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
}

export function download(filename: string, content: string, type = "text/markdown") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
