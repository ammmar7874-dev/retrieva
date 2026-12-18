"""
Retrieva API — production RAG service (original code).

Pipeline: LangChain document loaders -> RecursiveCharacterTextSplitter ->
embeddings -> FAISS vector store -> retriever -> LCEL chain with citations.

Runs free: embeddings default to a local sentence-transformers model, and the
LLM is bring-your-own-key (Groq / Gemini / OpenAI / Anthropic). With no key at
all, /ask falls back to an extractive answer composed from retrieved chunks,
mirroring the browser demo.

Run:  uvicorn main:app --reload --port 8000
"""

from __future__ import annotations

import os
import re
import time
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from langchain_community.document_loaders import PyPDFLoader, TextLoader
from langchain_community.vectorstores import FAISS
from langchain_core.documents import Document
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import RunnablePassthrough
from langchain_text_splitters import RecursiveCharacterTextSplitter

app = FastAPI(title="Retrieva API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------- embeddings
# Local, free, no key: sentence-transformers/all-MiniLM-L6-v2 (384 dims, which
# matches the pgvector schema in db/schema.sql). Swap for OpenAIEmbeddings by
# setting EMBEDDINGS=openai and OPENAI_API_KEY.

def build_embeddings():
    if os.getenv("EMBEDDINGS") == "openai":
        from langchain_openai import OpenAIEmbeddings

        return OpenAIEmbeddings(model="text-embedding-3-small")
    from langchain_huggingface import HuggingFaceEmbeddings

    return HuggingFaceEmbeddings(
        model_name="sentence-transformers/all-MiniLM-L6-v2",
        encode_kwargs={"normalize_embeddings": True},
    )


_embeddings = None
_store: Optional[FAISS] = None
_documents: dict[str, dict] = {}


def embeddings():
    global _embeddings
    if _embeddings is None:
        _embeddings = build_embeddings()
    return _embeddings


# ------------------------------------------------------------------- schemas

class IngestRequest(BaseModel):
    title: str
    collection: str = "My shelf"
    text: str = Field(min_length=80)
    chunk_size: int = 700
    chunk_overlap: int = 90


class AskRequest(BaseModel):
    question: str
    top_k: int = 4
    provider: Optional[str] = None  # groq | gemini | openai | anthropic
    api_key: Optional[str] = None   # BYOK, never stored server-side
    model: Optional[str] = None


# ------------------------------------------------------------------ pipeline

def split_document(title: str, collection: str, text: str,
                   chunk_size: int, chunk_overlap: int) -> list[Document]:
    """Section-aware splitting: '## Heading' lines become chunk metadata."""
    sections: list[tuple[str, str]] = []
    heading, buf = "Opening", []
    for line in text.splitlines():
        if line.startswith("## "):
            if "\n".join(buf).strip():
                sections.append((heading, "\n".join(buf).strip()))
            heading, buf = line[3:].strip(), []
        else:
            buf.append(line)
    if "\n".join(buf).strip():
        sections.append((heading, "\n".join(buf).strip()))

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
        separators=["\n\n", "\n", ". ", " ", ""],
    )
    chunks: list[Document] = []
    for section, body in sections:
        for piece in splitter.split_text(body):
            chunks.append(Document(
                page_content=piece,
                metadata={
                    "title": title,
                    "collection": collection,
                    "section": section,
                    "chunk_index": len(chunks),
                },
            ))
    return chunks


def load_file(path: str) -> str:
    """Loader dispatch for files dropped on the service (txt/md/pdf)."""
    if path.lower().endswith(".pdf"):
        pages = PyPDFLoader(path).load()
        return "\n\n".join(p.page_content for p in pages)
    docs = TextLoader(path, encoding="utf-8").load()
    return "\n\n".join(d.page_content for d in docs)


def build_llm(provider: str, api_key: str, model: Optional[str]):
    """BYOK chat model factory — keys arrive per-request and are never stored."""
    if provider == "groq":
        from langchain_groq import ChatGroq

        return ChatGroq(api_key=api_key, model=model or "llama-3.3-70b-versatile", temperature=0.2)
    if provider == "gemini":
        from langchain_google_genai import ChatGoogleGenerativeAI

        return ChatGoogleGenerativeAI(
            google_api_key=api_key, model=model or "gemini-2.0-flash", temperature=0.2
        )
    if provider == "openai":
        from langchain_openai import ChatOpenAI

        return ChatOpenAI(api_key=api_key, model=model or "gpt-4o-mini", temperature=0.2)
    if provider == "anthropic":
        from langchain_anthropic import ChatAnthropic

        return ChatAnthropic(
            api_key=api_key, model=model or "claude-3-5-haiku-latest", temperature=0.2
        )
    raise HTTPException(400, f"Unknown provider: {provider}")


PROMPT = ChatPromptTemplate.from_template(
    "You are Retrieva, a careful research assistant. Answer using ONLY the "
    "numbered sources below and cite every claim like [1] or [2]. If the "
    "sources do not contain the answer, say so plainly.\n\n"
    "SOURCES:\n{context}\n\nQUESTION: {question}"
)


def format_context(docs: list[Document]) -> str:
    return "\n\n".join(
        f"[{i + 1}] ({d.metadata['title']} — {d.metadata['section']})\n{d.page_content}"
        for i, d in enumerate(docs)
    )


def extractive_answer(question: str, docs: list[Document]) -> str:
    """Zero-key fallback: quote the most query-relevant sentences, cited."""
    terms = {t for t in re.findall(r"[a-z0-9]+", question.lower()) if len(t) > 2}
    picked: list[tuple[int, str]] = []
    for rank, doc in enumerate(docs, start=1):
        sentences = re.findall(r"[^.!?]+[.!?]+", doc.page_content)
        best = max(
            sentences,
            key=lambda s: len(terms & set(re.findall(r"[a-z0-9]+", s.lower()))),
            default="",
        ).strip()
        if best:
            picked.append((rank, f"{best} [{rank}]"))
    if not picked:
        return "Nothing on the shelf answers that yet."
    return " ".join(text for _, text in picked[:4])


# ------------------------------------------------------------------ endpoints

@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "retrieva-api",
        "documents": len(_documents),
        "index_ready": _store is not None,
    }


@app.post("/ingest")
def ingest(req: IngestRequest):
    global _store
    started = time.time()
    chunks = split_document(req.title, req.collection, req.text,
                            req.chunk_size, req.chunk_overlap)
    if not chunks:
        raise HTTPException(422, "No chunkable text found")
    if _store is None:
        _store = FAISS.from_documents(chunks, embeddings())
    else:
        _store.add_documents(chunks)
    doc_id = re.sub(r"[^a-z0-9]+", "-", req.title.lower()).strip("-")
    _documents[doc_id] = {
        "id": doc_id, "title": req.title, "collection": req.collection,
        "chunks": len(chunks), "words": len(req.text.split()),
    }
    return {**_documents[doc_id], "took_ms": round((time.time() - started) * 1000)}


@app.get("/documents")
def documents():
    return {"count": len(_documents), "documents": list(_documents.values())}


@app.get("/search")
def search(q: str, k: int = 4):
    if _store is None:
        raise HTTPException(409, "Index is empty — POST /ingest first")
    results = _store.similarity_search_with_score(q, k=k)
    return {
        "query": q,
        "sources": [
            {
                "cite": i + 1,
                "document": doc.metadata["title"],
                "section": doc.metadata["section"],
                "distance": round(float(score), 4),
                "text": doc.page_content,
            }
            for i, (doc, score) in enumerate(results)
        ],
    }


@app.post("/ask")
def ask(req: AskRequest):
    if _store is None:
        raise HTTPException(409, "Index is empty — POST /ingest first")
    retriever = _store.as_retriever(search_kwargs={"k": req.top_k})
    docs = retriever.invoke(req.question)

    if req.provider and req.api_key:
        llm = build_llm(req.provider, req.api_key, req.model)
        chain = (
            {"context": lambda _: format_context(docs), "question": RunnablePassthrough()}
            | PROMPT
            | llm
            | StrOutputParser()
        )
        answer = chain.invoke(req.question)
        mode = f"{req.provider} · BYOK"
    else:
        answer = extractive_answer(req.question, docs)
        mode = "extractive · no key"

    return {
        "question": req.question,
        "answer": answer,
        "mode": mode,
        "sources": [
            {
                "cite": i + 1,
                "document": d.metadata["title"],
                "section": d.metadata["section"],
                "text": d.page_content,
            }
            for i, d in enumerate(docs)
        ],
    }
