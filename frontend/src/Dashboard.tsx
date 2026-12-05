import { useCallback, useEffect, useState } from "react";
import { getStats, Stats } from "./api";

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setError("");
    getStats().then(setStats).catch((e: Error) => setError(e.message));
  }, []);

  useEffect(load, [load]);

  if (error) return <div className="dashboard"><p className="error" role="alert">{error}</p><button onClick={load}>Retry</button></div>;
  if (!stats) return <div className="dashboard"><p>Loading...</p></div>;

  const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
  const cards = [
    ["Users", stats.users],
    ["Documents", stats.documents ?? "Unavailable"],
    ["Questions asked", stats.questions],
    ["Helpful answers", stats.helpful],
    ["Not helpful", stats.notHelpful],
    ["Average response time", stats.questions ? seconds(stats.averageMillis) : "-"],
  ];

  return (
    <div className="dashboard">
      <header>
        <h2>Admin dashboard</h2>
        <button onClick={load}>Refresh</button>
      </header>

      <div className="cards">
        {cards.map(([label, value]) => (
          <div className="stat" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      <h3>Users</h3>
      <div className="table">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead>
          <tbody>
            {stats.userList.map((u) => (
              <tr key={u.email}><td>{u.name}</td><td>{u.email}</td><td>{u.role}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Recent questions</h3>
      {stats.recent.length === 0 ? (
        <p>No questions yet.</p>
      ) : (
        <div className="table">
          <table>
            <thead><tr><th>Asked</th><th>User</th><th>Question</th><th>Time</th></tr></thead>
            <tbody>
              {stats.recent.map((q, i) => (
                <tr key={i}>
                  <td>{new Date(q.createdAt).toLocaleString()}</td>
                  <td>{q.email}</td>
                  <td>{q.question}</td>
                  <td>{seconds(q.millis)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
