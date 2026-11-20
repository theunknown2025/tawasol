import { useEffect } from "react";
import { LIVE_REFRESH_EVENT } from "@/components/live/PlatformLiveSync";

/** Refetch local state when another user changes data. */
export function useLiveRefresh(onRefresh: () => void) {
  useEffect(() => {
    const handler = () => onRefresh();
    window.addEventListener(LIVE_REFRESH_EVENT, handler);
    return () => window.removeEventListener(LIVE_REFRESH_EVENT, handler);
  }, [onRefresh]);
}
