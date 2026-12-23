"use client";
import { useState } from "react";
import { EMOJIS } from "@/types/game";

export function ProfileForm({ submitLabel, onSubmit }: {
  submitLabel: string;
  onSubmit: (nickname: string, emoji: string) => Promise<void>;
}) {
  const [nickname, setNickname] = useState("");
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <form
      className="flex w-full max-w-xs flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          await onSubmit(nickname.trim(), emoji);
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <input className="field" placeholder="Il tuo nickname" aria-label="Nickname" maxLength={16}
        autoComplete="nickname" required value={nickname} onChange={(e) => setNickname(e.target.value)} />
      <div className="grid grid-cols-5 gap-2">
        {EMOJIS.map((x) => (
          <button key={x} type="button" aria-label={`Scegli emoji ${x}`} aria-pressed={x === emoji} onClick={() => setEmoji(x)}
            className={`rounded-xl border-2 py-2 text-2xl ${x === emoji ? "border-nf-red" : "border-transparent"}`}>
            {x}
          </button>
        ))}
      </div>
      <button className="btn" disabled={busy || !nickname.trim()}>{busy ? "Un attimo…" : submitLabel}</button>
      {error && <p role="alert" className="text-center text-nf-red">{error}</p>}
    </form>
  );
}
