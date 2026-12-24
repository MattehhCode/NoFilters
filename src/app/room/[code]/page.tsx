"use client";
import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lobby } from "@/components/Lobby";
import { Logo } from "@/components/Logo";
import { ProfileForm } from "@/components/ProfileForm";
import { RoomMedia } from "@/components/RoomMedia";
import { Turn } from "@/components/Turn";
import { FinalTiebreak } from "@/components/FinalTiebreak";
import { FinalCard } from "@/components/FinalCard";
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

  async function saveBackgroundMedia(mediaUrl: string | null) {
    await rpc("set_room_background_media", { p_code: code, p_media_url: mediaUrl });
    await refresh();
  }

  let content;
  if (loading) {
    content = <p>Caricamento…</p>;
  } else if (!me || !room) {
    // chi non è ancora membro non può leggere la stanza: se non esiste, lo dice join_room
    content = (
      <>
        <section className="card space-y-4">
          <div className="text-center">
            <h1 className="text-xl font-bold">Entra nella stanza</h1>
            <p className="mt-1 text-sm text-nf-gray">Codice <b className="tracking-wider text-white">{code}</b></p>
          </div>
          <ProfileForm
            submitLabel="Entra"
            onSubmit={async (nickname, emoji) => {
              await rpc("join_room", { p_code: code, p_nickname: nickname, p_emoji: emoji });
              await refresh();
            }}
          />
          <Link href="/" className="block text-center text-sm text-nf-gray underline">Torna alla home</Link>
        </section>
      </>
    );
  } else if (room.status === "lobby") {
    content = (
      <Lobby room={room} players={players} me={me}
        onStart={() => run(() => rpc("start_game", { p_code: code }))}
        onRoomRefresh={refresh}
        onLeave={() => run(async () => {
          await rpc("leave_room", { p_code: code });
          router.push("/");
        })} />
    );
  } else if (
    room.status === "final_tiebreak_answering" ||
    room.status === "final_tiebreak_voting"
  ) {
    content = <FinalTiebreak room={room} players={players} onRoomRefresh={refresh} />;
  } else if (room.status !== "ended") {
    content = (
      <Turn room={room} players={players} onRoomRefresh={refresh} />
    );
  } else {
    content = (
      <>
        <p className="text-2xl font-bold">Partita finita 🏁</p>
        <FinalCard room={room} players={players} me={me} />
      </>
    );
  }

  return (
    <>
      {room?.status === "lobby" ? <div className="pt-8"><Logo /></div> : <Logo />}
      {room && me && room.status !== "ended" && (
        <RoomMedia
          mediaUrl={room.background_media_url}
          isHost={room.host_id === me.id}
          onSave={saveBackgroundMedia}
        />
      )}
      {content}
      {(error || actionError) && <p role="alert" className="text-nf-red">{error || actionError}</p>}
    </>
  );
}
