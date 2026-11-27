import { useQuery } from "@tanstack/react-query";
import { useLandingLocale } from "@/contexts/LandingLocaleContext";
import { applyArabicTranslation } from "@/lib/landingTranslation";
import { fetchLandingTranslation } from "@/lib/landingTranslationApi";
import { fetchLpLandingHeader } from "@/lib/lpLandingSectionsDb";

export function usePublicLpHeader() {
  const { locale } = useLandingLocale();
  return useQuery({
    queryKey: ["lp-landing-header-public", locale],
    queryFn: async () => {
      try {
        const header = await fetchLpLandingHeader();
        if (!header || locale !== "ar") return header;
        try {
          const row = await fetchLandingTranslation("header");
          return applyArabicTranslation(header, row?.payload ?? null);
        } catch {
          return header;
        }
      } catch {
        return null;
      }
    },
    staleTime: 60_000,
  });
}
