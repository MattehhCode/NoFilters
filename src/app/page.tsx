"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AccountPanel } from "@/components/AccountPanel";
import { Logo } from "@/components/Logo";
import { ProfileForm } from "@/components/ProfileForm";
import { rpc } from "@/lib/supabase";

export default function Home() {
  const router = useRouter();
  const helpDialog = useRef<HTMLDialogElement>(null);
  const [code, setCode] = useState("");

  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between p-4 sm:p-6">
        <button
          type="button"
          aria-label="Come si gioca"
          title="Come si gioca"
          aria-haspopup="dialog"
          onClick={() => helpDialog.current?.showModal()}
          className="pointer-events-auto grid size-11 place-items-center rounded-full border border-white/10 bg-white/5 text-nf-gray transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-nf-red"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5 stroke-current" strokeWidth="1.8">
            <circle cx="12" cy="12" r="9" />
            <path strokeLinecap="round" d="M12 11v5m0-8h.01" />
          </svg>
        </button>
        <AccountPanel />
      </header>

      <section className="my-auto flex w-full max-w-xs flex-col items-center gap-4 py-6 text-center">
        <div className="space-y-1">
          <Logo />
          <p className="italic text-nf-gray">&quot;Dillo come viene&quot;</p>
        </div>
        <p className="text-sm text-nf-gray">3–8 giocatori · accesso ospite</p>

        <ProfileForm
          submitLabel="Crea stanza"
          onSubmit={async (nickname, emoji) => {
            const newCode = await rpc<string>("create_room", { p_nickname: nickname, p_emoji: emoji });
            router.push(`/room/${newCode}`);
          }}
        />

        <div className="flex w-full items-center gap-3 text-xs uppercase tracking-wider text-nf-gray">
          <span className="h-px flex-1 bg-white/10" />
          oppure entra in una stanza
          <span className="h-px flex-1 bg-white/10" />
        </div>
        <form
          className="flex w-full flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            if (code.length === 4) router.push(`/room/${code}`);
          }}
        >
          <input
            className="field min-w-0 flex-1 uppercase"
            placeholder="Codice stanza"
            aria-label="Codice stanza"
            maxLength={4}
            autoCapitalize="characters"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          />
          <button className="btn-secondary sm:max-w-36" disabled={code.length !== 4}>
            Unisciti
          </button>
        </form>
        <p className="text-xs text-nf-gray">Per rientrare, usa lo stesso browser e dispositivo.</p>
      </section>

      <dialog
        ref={helpDialog}
        aria-labelledby="how-to-play-title"
        className="m-auto w-[min(90vw,28rem)] max-w-none rounded-2xl border border-white/10 bg-[#141520] p-0 text-nf-white shadow-2xl backdrop:bg-black/70"
      >
        <div className="space-y-5 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="how-to-play-title" className="text-xl font-bold">Come si gioca</h2>
              <p className="mt-1 text-sm text-nf-gray">Bastano tre passaggi.</p>
            </div>
            <button
              type="button"
              aria-label="Chiudi istruzioni"
              onClick={() => helpDialog.current?.close()}
              className="grid size-9 shrink-0 place-items-center rounded-full text-nf-gray hover:bg-white/10 hover:text-white"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5 stroke-current" strokeWidth="2">
                <path strokeLinecap="round" d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <ol className="space-y-3 text-sm">
            <li><b className="text-nf-red">1.</b> Crea una stanza e invita almeno due amici.</li>
            <li><b className="text-nf-red">2.</b> A turno, il giudice fa una domanda e gli altri rispondono.</li>
            <li><b className="text-nf-red">3.</b> Il giudice sceglie la risposta migliore: vince chi fa più punti.</li>
          </ol>
          <p className="text-xs text-nf-gray">Puoi giocare come ospite; per rientrare usa lo stesso dispositivo.</p>
        </div>
      </dialog>
    </>
  );
}
