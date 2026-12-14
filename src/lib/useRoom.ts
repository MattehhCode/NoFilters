"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ensureUser, supabase } from "./supabase";
import type { Player, Room } from "@/types/game";
import { GAME_CONFIG } from "@/lib/gameConfig";

export function useRoom(code: string) {
  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [userId, setUserId] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latest.current;
    try {
      const uid = await ensureUser();
      const [r, p] = await Promise.all([
        supabase().from("rooms").select("*").eq("code", code).maybeSingle(),
        supabase().from("players").select("*").eq("room_code", code).order("joined_at"),
      ]);
      if (r.error || p.error) throw new Error((r.error ?? p.error)!.message);
      if (request !== latest.current) return; // risposta superata da una più recente
      setUserId(uid);
      setRoom(r.data as Room | null);
      setPlayers((p.data ?? []) as Player[]);
      setError("");
    } catch (e) {
      if (request === latest.current) setError((e as Error).message);
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [code]);

  const me = players.find((p) => p.user_id === userId) ?? null;
  const isMember = me !== null;

  useEffect(() => {
    refresh();
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refresh]);

  // Realtime rispetta la RLS: ci si iscrive solo dopo essere entrati nella stanza.
  useEffect(() => {
    if (!isMember) return;
    const channel = supabase()
      .channel(`room:${code}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "rooms", filter: `code=eq.${code}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "players", filter: `room_code=eq.${code}` }, refresh)
      // gli eventi DELETE non si possono filtrare
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "players" }, refresh)
      .subscribe((status) => status === "SUBSCRIBED" && refresh());
    return () => {
      supabase().removeChannel(channel);
    };
  }, [code, isMember, refresh]);

  useEffect(() => {
    if (!isMember) return;
    let active = true;
    const heartbeat = async () => {
      try {
        const { error } = await supabase().rpc("heartbeat_room", { p_code: code });
        if (active && error) setError(error.message);
      } catch (e) {
        if (active) setError((e as Error).message);
      }
    };
    void heartbeat();
    const timer = window.setInterval(heartbeat, GAME_CONFIG.heartbeatMs);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [code, isMember]);

  return { room, players, me, loading, error, refresh };
}
