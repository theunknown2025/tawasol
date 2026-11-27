import { cn } from "@/lib/utils";
import { useLandingLocale } from "@/contexts/LandingLocaleContext";
import { LANDING_ARABIC_ENABLED } from "@/i18n/landingCopy";

/**
 * One control for the other language: Arabic on a French page, French on an Arabic page.
 * Hidden in the landing editor, which is outside the locale provider.
 */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale, t, active } = useLandingLocale();
  if (!active || !LANDING_ARABIC_ENABLED) return null;

  const next = locale === "ar" ? "fr" : "ar";
  const label = next === "ar" ? "عربي" : "FR";

  return (
    <button
      type="button"
      lang={next}
      onClick={() => setLocale(next)}
      aria-label={t.language}
      className={cn(
        "inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground shadow-sm transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        next === "ar" && "font-arabic",
        className,
      )}
    >
      {label}
    </button>
  );
}
