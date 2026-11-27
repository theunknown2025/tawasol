import { useQuery } from "@tanstack/react-query";
import {
  PUBLIC_LANDING_VISIBILITY_QUERY_KEY,
} from "@/lib/lpLandingSectionVisibility";
import { fetchLpLandingSectionSettingsResolved } from "@/lib/lpLandingSectionVisibilityApi";

export function usePublicLpSectionVisibility() {
  return useQuery({
    queryKey: PUBLIC_LANDING_VISIBILITY_QUERY_KEY,
    queryFn: fetchLpLandingSectionSettingsResolved,
    staleTime: 10_000,
    refetchOnMount: "always",
  });
}
