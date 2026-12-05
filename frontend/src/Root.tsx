import { FormEvent, useState } from "react";
import { loadSession, login, register, saveSession, Session } from "./api";
import App from "./App";

export default function Root() {
  const [session, setSession] = useState<Session | null>(loadSession);
  const [isNew, setIsNew] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function logout() {
    saveSession(null);
    setSession(null);
    setPassword("");
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (isNew) await register(name, email, password);
      const result = await login(email, password);
      saveSession(result);
      setSession(result);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (session) return <App session={session} onLogout={logout} />;

  return (
    <div className="auth">
      <form className="card" onSubmit={onSubmit}>
        <h1>KnowFlow AI</h1>
        <p>{isNew ? "Create your account" : "Sign in to continue"}</p>
        {isNew && (
          <input placeholder="Name" aria-label="Name" required value={name} onChange={(e) => setName(e.target.value)} />
        )}
        <input type="email" placeholder="Email" aria-label="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <input type="password" placeholder="Password" aria-label="Password" required minLength={isNew ? 8 : 1} maxLength={72}
          value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="error" role="alert">{error}</p>}
        <button disabled={busy}>{busy ? "Please wait..." : isNew ? "Register" : "Log in"}</button>
        <button type="button" className="link" onClick={() => { setIsNew(!isNew); setError(""); }}>
          {isNew ? "I already have an account" : "Create an account"}
        </button>
      </form>
    </div>
  );
}
