import type { Player, Room } from "@/types/game";

export function Turn({ room, players, me, onNext }: {
  room: Room; players: Player[]; me: Player; onNext: () => void;
}) {
  const judge = players.find((p) => p.id === room.current_judge_id);
  return (
    <>
      <p className="text-nf-gray">Round {room.current_round} di {room.total_rounds}</p>
      <section className="card text-center">
        <p className="text-nf-gray">Il Giudice è</p>
        <p className="text-3xl font-black">{judge?.emoji} {judge?.nickname}</p>
        <p className="mt-3 text-nf-red">{judge?.id === me.id ? "Tocca a te!" : "Preparati a rispondere"}</p>
      </section>
      {room.host_id === me.id && (
        <button className="btn" onClick={onNext}>
          {room.current_round >= room.total_rounds ? "Termina partita" : "Prossimo giudice ➡️"}
        </button>
      )}
    </>
  );
}
