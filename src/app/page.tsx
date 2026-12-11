"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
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
      <ProfileForm
        submitLabel="🎮 Crea Stanza"
        onSubmit={async (nickname, emoji) => {
          const newCode = await rpc<string>("create_room", { p_nickname: nickname, p_emoji: emoji });
          router.push(`/room/${newCode}`);
        }}
      />
      <form
        className="flex w-full max-w-xs gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 4) router.push(`/room/${code}`);
        }}
      >
        <input className="field uppercase" placeholder="CODICE" aria-label="Codice stanza" maxLength={4}
          value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
        <button className="btn" disabled={code.length !== 4}>🔗 Unisciti</button>
      </form>
    </>
  );
}
