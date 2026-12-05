"""KnowFlow AI - RAG pipeline used by the API."""
import json
import os
import re
import urllib.error
import urllib.request

CHUNK_SIZE = 800      # characters per chunk
CHUNK_OVERLAP = 150   # characters shared by neighbouring chunks
TOP_K = 8             # chunks fetched by vector search
KEEP = 3              # best chunks sent to the LLM after reranking
MODEL = os.getenv("KNOWFLOW_MODEL", "llama3.2")
OLLAMA_URL = "http://localhost:11434/api/chat"
DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "chroma_db")
NOT_FOUND = "I couldn't find this in the documents."


class RagError(Exception):
    """A problem that can be shown to the user."""


def chunk_text(text, size=CHUNK_SIZE, overlap=CHUNK_OVERLAP):
    """Split text into overlapping pieces."""
    text = "\n".join(" ".join(l.split()) for l in text.splitlines() if l.strip())
    chunks = []
    start = 0
    while start < len(text):
        chunks.append(text[start:start + size])
        if start + size >= len(text):
            break
        start += size - overlap
    return chunks


def read_pdf(path):
    """Return (page_number, text), keeping table columns separated by |."""
    from pypdf import PdfReader
    pages = []
    for n, page in enumerate(PdfReader(path).pages, start=1):
        text = page.extract_text(extraction_mode="layout") or ""
        lines = [re.sub(r" {2,}", " | ", l.strip()) for l in text.splitlines() if l.strip()]
        pages.append((n, "\n".join(lines)))
    return pages


def get_collection():
    """Open the local vector database. Chroma embeds text with a free local model."""
    import chromadb
    client = chromadb.PersistentClient(path=DB_PATH)
    return client.get_or_create_collection("documents", metadata={"hnsw:space": "cosine"})


def ingest(path):
    name = os.path.basename(path)
    ids, docs, metas = [], [], []
    for page, text in read_pdf(path):
        for i, chunk in enumerate(chunk_text(text)):
            ids.append(f"{name}-p{page}-c{i}")
            docs.append(chunk)
            metas.append({"source": name, "page": page})
    if not docs:
        raise RagError("No text found. This may be a scanned PDF, which needs OCR.")
    collection = get_collection()
    collection.delete(where={"source": name})  # avoid stale chunks on re-upload
    collection.add(ids=ids, documents=docs, metadatas=metas)
    return len(docs)


def build_prompt(question, docs, metas):
    context = "\n\n".join(
        f"[{m['source']}, page {m['page']}]\n{d}" for d, m in zip(docs, metas))
    return f"""You answer questions using only the context below.
You may make simple deductions from it. For example, "Monday to Friday"
means 5 days.
If there are several questions, answer each one.
Answer exactly what is asked (for example, "when" needs a time or condition).
In tables, columns are separated by |. The first row names the columns.
Never answer "no" just because something is not mentioned.
Cite the document and page, like [file.pdf, page 3].
If the context does not state the answer, reply exactly:
{NOT_FOUND}

<context>
{context}
</context>

Question: {question}"""


def generate(prompt):
    """Send the prompt to a free local model through Ollama."""
    body = {"model": MODEL, "stream": False, "options": {"temperature": 0},
            "messages": [{"role": "user", "content": prompt}]}
    request = urllib.request.Request(
        OLLAMA_URL, data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=300) as response:
            return json.load(response)["message"]["content"]
    except urllib.error.HTTPError as e:
        raise RagError(f"Ollama error: {e.read().decode()}")
    except urllib.error.URLError:
        raise RagError("Cannot reach Ollama. Install it and make sure it is running.")


def list_documents():
    metas = get_collection().get(include=["metadatas"])["metadatas"]
    return sorted({m["source"] for m in metas})


STOP = set("a an the is are can be of in on to for per how many much what which when do does i my taken".split())

def keywords(text):
    return {w.rstrip("s") for w in re.findall(r"[a-z0-9]+", text.lower()) if w not in STOP}

def rerank(question, docs, metas, keep=KEEP):
    wanted = keywords(question)
    pairs = sorted(zip(docs, metas), key=lambda p: -len(wanted & keywords(p[0])))[:keep]
    return [d for d, _ in pairs], [m for _, m in pairs]


def ask(question):
    result = get_collection().query(query_texts=[question], n_results=TOP_K)
    docs, metas = result["documents"][0], result["metadatas"][0]
    if not docs:
        raise RagError("Upload a document first.")
    docs, metas = rerank(question, docs, metas)
    answer = generate(build_prompt(question, docs, metas)).strip()
    passages = {}
    if NOT_FOUND not in answer:
        for text, m in zip(docs, metas):
            passages.setdefault((m["source"], m["page"]), []).append(text)
    return {"answer": answer,
            "sources": [{"source": s, "page": p, "text": "\n...\n".join(t)}
                        for (s, p), t in sorted(passages.items())]}


def delete_document(name):
    """Remove a document's chunks. Returns False if it does not exist."""
    if name not in list_documents():
        return False
    get_collection().delete(where={"source": name})
    return True
