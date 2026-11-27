import { useQuery } from "@tanstack/react-query";
import { useLandingLocale } from "@/contexts/LandingLocaleContext";
import { applyArabicTranslation } from "@/lib/landingTranslation";
import { fetchLandingTranslation } from "@/lib/landingTranslationApi";
import { fetchLpLandingFooter } from "@/lib/lpLandingSectionsDb";

export function usePublicLpFooter() {
  const { locale } = useLandingLocale();
  return useQuery({
    queryKey: ["lp-landing-footer-public", locale],
    queryFn: async () => {
      try {
        const footer = await fetchLpLandingFooter();
        if (!footer || locale !== "ar") return footer;
        try {
          const row = await fetchLandingTranslation("footer");
          return applyArabicTranslation(footer, row?.payload ?? null);
        } catch {
          return footer;
        }
      } catch {
        return null;
      }
    },
    staleTime: 60_000,
  });
}
