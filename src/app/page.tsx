"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AccountPanel } from "@/components/AccountPanel";
import { Logo } from "@/components/Logo";
import { ProfileForm } from "@/components/ProfileForm";
import { rpc } from "@/lib/supabase";

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");

  return (
    <>
      <Logo />
      <p className="italic text-nf-gray">&quot;Dillo come viene&quot;</p>
      <section className="card space-y-2">
        <h1 className="text-xl font-bold">Un party game da 3 a 8 giocatori</h1>
        <p className="text-sm text-nf-gray">
          Crea una stanza e condividi il codice, oppure inserisci quello ricevuto. A turno,
          una persona fa da giudice e gli altri rispondono entro il tempo: il giudice sceglie
          la risposta migliore.
        </p>
        <p className="text-sm text-nf-gray">
          Non serve un account. Per rientrare, usa lo stesso browser e dispositivo.
        </p>
      </section>
      <ProfileForm
        submitLabel="🎮 Crea Stanza"
        onSubmit={async (nickname, emoji) => {
          const newCode = await rpc<string>("create_room", { p_nickname: nickname, p_emoji: emoji });
          router.push(`/room/${newCode}`);
        }}
      />
      <form
        className="flex w-full max-w-xs flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 4) router.push(`/room/${code}`);
        }}
      >
        <input className="field min-w-0 uppercase" placeholder="CODICE" aria-label="Codice stanza" maxLength={4}
          value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
        <button className="btn" disabled={code.length !== 4}>🔗 Unisciti</button>
      </form>
      <AccountPanel />
    </>
  );
}
