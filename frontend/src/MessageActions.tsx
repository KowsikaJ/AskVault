import { useEffect, useState } from "react";
import { deleteChat, Feedback, sendFeedback } from "./api";

type Props = {
  id: string;
  text: string;
  feedback: Feedback;
  onFeedback: (feedback: Feedback) => void;
  onDelete: () => void;
};

export default function MessageActions({ id, text, feedback, onFeedback, onDelete }: Props) {
  const [note, setNote] = useState("");

  // Hide the "Copied" message after 2 seconds.
  useEffect(() => {
    if (note !== "Copied") return;
    const timer = setTimeout(() => setNote(""), 2000);
    return () => clearTimeout(timer);
  }, [note]);

  async function run(action: () => Promise<void>) {
    setNote("");
    try {
      await action();
    } catch (e) {
      setNote((e as Error).message);
    }
  }

  const copy = () =>
    run(async () => {
      await navigator.clipboard.writeText(text);
      setNote("Copied");
    });

  const rate = (value: "UP" | "DOWN") =>
    run(async () => {
      const next = feedback === value ? null : value;
      await sendFeedback(id, next);
      onFeedback(next);
    });

  const remove = () =>
    run(async () => {
      if (!window.confirm("Delete this question and answer?")) return;
      await deleteChat(id);
      onDelete();
    });

  return (
    <div className="actions">
      <button type="button" onClick={copy}>Copy</button>
      <button type="button" aria-label="Helpful" aria-pressed={feedback === "UP"} onClick={() => rate("UP")}>👍</button>
      <button type="button" aria-label="Not helpful" aria-pressed={feedback === "DOWN"} onClick={() => rate("DOWN")}>👎</button>
      <button type="button" onClick={remove}>Delete</button>
      <span role="status">{note}</span>
    </div>
  );
}
