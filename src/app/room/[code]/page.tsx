"use client";
import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lobby } from "@/components/Lobby";
import { Logo } from "@/components/Logo";
import { ProfileForm } from "@/components/ProfileForm";
import { RoomAudio } from "@/components/RoomAudio";
import { Turn } from "@/components/Turn";
import { rpc } from "@/lib/supabase";
import { useRoom } from "@/lib/useRoom";

export default function RoomPage({ params }: { params: Promise<{ code: string }> }) {
  const code = use(params).code.toUpperCase();
  const router = useRouter();
  const { room, players, me, loading, error, refresh } = useRoom(code);
  const [actionError, setActionError] = useState("");

  async function run(action: () => Promise<unknown>) {
    setActionError("");
    try {
      await action();
      await refresh();
    } catch (e) {
      setActionError((e as Error).message);
    }
  }

  async function saveBackgroundAudio(audioUrl: string | null) {
    await rpc("set_room_background_audio", { p_code: code, p_audio_url: audioUrl });
    await refresh();
  }

  let content;
  if (loading) {
    content = <p>Caricamento…</p>;
  } else if (!me || !room) {
    // chi non è ancora membro non può leggere la stanza: se non esiste, lo dice join_room
    content = (
      <>
        <p>Entra nella stanza <b>{code}</b></p>
        <ProfileForm
          submitLabel="Entra"
          onSubmit={async (nickname, emoji) => {
            await rpc("join_room", { p_code: code, p_nickname: nickname, p_emoji: emoji });
            await refresh();
          }}
        />
        <Link href="/" className="text-nf-gray underline">Torna alla home</Link>
      </>
    );
  } else if (room.status === "lobby") {
    content = (
      <Lobby room={room} players={players} me={me}
        onStart={() => run(() => rpc("start_game", { p_code: code }))}
        onLeave={() => run(async () => {
          await rpc("leave_room", { p_code: code });
          router.push("/");
        })} />
    );
  } else if (room.status !== "ended") {
    content = (
      <Turn room={room} players={players} onRoomRefresh={refresh} />
    );
  } else {
    content = (
      <>
        <p className="text-2xl font-bold">Partita finita 🏁</p>
        <section className="card w-full">
          <h2 className="mb-3 text-xl font-bold">Classifica finale</h2>
          <ol className="space-y-2">
            {[...players].sort((a, b) => b.score - a.score).map((player) => (
              <li key={player.id}>{player.emoji} {player.nickname} — {player.score} punti</li>
            ))}
          </ol>
        </section>
        <Link href="/" className="btn text-center">Nuova partita</Link>
      </>
    );
  }

  return (
    <>
      <Logo />
      {room && me && room.status !== "ended" && (
        <RoomAudio
          audioUrl={room.background_audio_url}
          isHost={room.host_id === me.id}
          onSave={saveBackgroundAudio}
        />
      )}
      {content}
      {(error || actionError) && <p role="alert" className="text-nf-red">{error || actionError}</p>}
    </>
  );
}
