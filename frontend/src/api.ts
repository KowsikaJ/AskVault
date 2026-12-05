export type Source = { source: string; page: number };
export type Answer = { answer: string; sources: Source[] };
export type Session = { token: string; name: string; role: string };
export type Chat = { question: string; answer: string; sources: Source[] };

const KEY = "knowflow-session";

export function loadSession(): Session | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
}

export function saveSession(session: Session | null) {
  if (session) localStorage.setItem(KEY, JSON.stringify(session));
  else localStorage.removeItem(KEY);
}

const MESSAGES: Record<number, string> = {
  400: "Please check your input.",
  401: "Invalid email or password.",
  403: "Only an admin can do this.",
  409: "This email is already registered.",
};

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const session = loadSession();
  const isAuthCall = url === "/api/auth/login" || url === "/api/auth/register";
  const headers = new Headers(init.headers);
  if (session && !isAuthCall) headers.set("Authorization", `Bearer ${session.token}`);
  const response = await fetch(url, { ...init, headers });
  if (response.status === 401 && !isAuthCall) {
    saveSession(null);
    window.location.reload();
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    const detail = typeof data?.detail === "string" ? data.detail : null;
    throw new Error(detail ?? MESSAGES[response.status] ?? "Request failed. Are all services running?");
  }
  return data as T;
}

const post = <T>(url: string, body: object) =>
  request<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

export const register = (name: string, email: string, password: string) =>
  post<{ email: string; role: string }>("/api/auth/register", { name, email, password });
export const login = (email: string, password: string) =>
  post<Session>("/api/auth/login", { email, password });
export const listDocuments = () => request<string[]>("/api/documents");
export const loadHistory = () => request<Chat[]>("/api/history");
export const askQuestion = (question: string) => post<Answer>("/api/ask", { question });
export const deleteDocument = (name: string) =>
  request<{ deleted: string }>(`/api/documents/${encodeURIComponent(name)}`, { method: "DELETE" });

export function uploadDocument(file: File) {
  const form = new FormData();
  form.append("file", file);
  return request<{ name: string; chunks: number }>("/api/upload", { method: "POST", body: form });
}
