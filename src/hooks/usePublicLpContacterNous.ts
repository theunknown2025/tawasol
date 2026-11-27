import { useQuery } from "@tanstack/react-query";
import { useLandingLocale } from "@/contexts/LandingLocaleContext";
import { applyArabicTranslation } from "@/lib/landingTranslation";
import { fetchLandingTranslation } from "@/lib/landingTranslationApi";
import { fetchLpLandingContacterNous } from "@/lib/lpLandingSectionsDb";

export function usePublicLpContacterNous() {
  const { locale } = useLandingLocale();
  return useQuery({
    queryKey: ["lp-landing-contacter-nous-public", locale],
    queryFn: async () => {
      try {
        const contact = await fetchLpLandingContacterNous();
        if (!contact || locale !== "ar") return contact;
        try {
          const row = await fetchLandingTranslation("contacter-nous");
          return applyArabicTranslation(contact, row?.payload ?? null);
        } catch {
          return contact;
        }
      } catch {
        return null;
      }
    },
    staleTime: 60_000,
  });
}
