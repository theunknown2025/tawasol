import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

const LIVE_TABLES = [
  "publications",
  "publication_comments",
  "profiles",
  "projets",
  "projet_plan_items",
  "personnel",
  "staff_functions",
  "chat_messages",
  "chat_conversations",
  "chat_conversation_members",
] as const;

export const LIVE_REFRESH_EVENT = "tawasol-live-refresh";

/** Keeps open screens in sync without a manual reload. */
export default function PlatformLiveSync() {
  const queryClient = useQueryClient();
  const { user, refreshProfile } = useAuth();
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!user) return;

    const schedule = () => {
      if (timer.current != null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        void queryClient.invalidateQueries({ refetchType: "active" });
        void refreshProfile();
        window.dispatchEvent(new Event(LIVE_REFRESH_EVENT));
      }, 400);
    };

    const channels = LIVE_TABLES.map((table) =>
      supabase
        .channel(`live:${table}`)
        .on("postgres_changes", { event: "*", schema: "public", table }, schedule)
        .subscribe()
    );

    const poll = window.setInterval(() => {
      if (document.visibilityState === "visible") schedule();
    }, 12000);

    const onFocus = () => schedule();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);

    return () => {
      if (timer.current != null) window.clearTimeout(timer.current);
      window.clearInterval(poll);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      for (const channel of channels) void supabase.removeChannel(channel);
    };
  }, [user, queryClient, refreshProfile]);

  return null;
}
