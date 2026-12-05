import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import { askQuestion, deleteDocument, listDocuments, loadHistory, Session, Source, uploadDocument } from "./api";

type Message = { role: "user" | "assistant" | "error"; text: string; sources?: Source[] };

type Props = { session: Session; onLogout: () => void };

export default function App({ session, onLogout }: Props) {
  const isAdmin = session.role === "ADMIN";
  const [documents, setDocuments] = useState<string[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [status, setStatus] = useState("");
  const [uploading, setUploading] = useState(false);
  const [thinking, setThinking] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listDocuments().then(setDocuments).catch((e: Error) => setStatus(e.message));
    loadHistory()
      .then((chats) => {
        const past = chats.flatMap((c): Message[] => [
          { role: "user", text: c.question },
          { role: "assistant", text: c.answer, sources: c.sources },
        ]);
        setMessages((current) => [...past, ...current]);
      })
      .catch((e: Error) => setStatus(e.message));
  }, []);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, thinking]);

  async function onUpload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatus(`Processing ${file.name}...`);
    try {
      const result = await uploadDocument(file);
      setDocuments(await listDocuments());
      setStatus(`Added ${result.name}`);
    } catch (e) {
      setStatus((e as Error).message);
    } finally {
      setUploading(false);
      input.value = "";
    }
  }

  async function onDelete(name: string) {
    if (!window.confirm(`Delete ${name}?`)) return;
    try {
      await deleteDocument(name);
      setDocuments(await listDocuments());
      setStatus(`Deleted ${name}`);
    } catch (e) {
      setStatus((e as Error).message);
    }
  }

  async function onAsk(event: FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (!text || thinking) return;
    setQuestion("");
    setMessages((m) => [...m, { role: "user", text }]);
    setThinking(true);
    try {
      const result = await askQuestion(text);
      setMessages((m) => [...m, { role: "assistant", text: result.answer, sources: result.sources }]);
    } catch (e) {
      setMessages((m) => [...m, { role: "error", text: (e as Error).message }]);
    } finally {
      setThinking(false);
    }
  }

  return (
    <div className="layout">
      <aside>
        <h1>KnowFlow AI</h1>
        {isAdmin && (
        <label className="upload">
          {uploading ? "Uploading..." : "Upload PDF"}
          <input type="file" accept=".pdf" onChange={onUpload} disabled={uploading} />
        </label>
        )}
        <p className="status" role="status">{status}</p>
        <h2>Documents</h2>
        {documents.length === 0 ? (
          <p className="muted">No documents yet.</p>
        ) : (
          <ul>
            {documents.map((d) => (
              <li key={d}>
                <span>{d}</span>
                {isAdmin && <button type="button" className="delete" aria-label={`Delete ${d}`} onClick={() => onDelete(d)}>
                  Delete
                </button>}
              </li>
            ))}
          </ul>
        )}
        <div className="user">
          <p>{session.name} ({session.role})</p>
          <button type="button" className="delete" onClick={onLogout}>Log out</button>
        </div>
      </aside>

      <main>
        <section className="messages" aria-live="polite">
          {messages.length === 0 && (
            <p className="empty">Upload a PDF, then ask a question about it.</p>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`message ${m.role}`}>
              <p>{m.text}</p>
              {!!m.sources?.length && (
                <div className="sources">
                  <span>Searched:</span>
                  {m.sources.map((s) => (
                    <span className="chip" key={`${s.source}-${s.page}`}>{s.source}, page {s.page}</span>
                  ))}
                </div>
              )}
            </div>
          ))}
          {thinking && <div className="message assistant"><p>Thinking...</p></div>}
          <div ref={end} />
        </section>

        <form onSubmit={onAsk}>
          <input
            type="text"
            aria-label="Your question"
            placeholder="Ask about your documents"
            maxLength={1000}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <button disabled={thinking || !question.trim()}>Ask</button>
        </form>
      </main>
    </div>
  );
}
