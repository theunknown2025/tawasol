import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Outlet } from "react-router-dom";
import {
  isLandingLocale,
  LANDING_ARABIC_ENABLED,
  LANDING_LOCALE_STORAGE_KEY,
  landingCopy,
  type LandingCopy,
  type LandingLocale,
} from "@/i18n/landingCopy";

type LandingLocaleContextValue = {
  locale: LandingLocale;
  setLocale: (locale: LandingLocale) => void;
  dir: "ltr" | "rtl";
  t: LandingCopy;
  /** True only inside the public-site provider. The editor stays in French. */
  active: boolean;
};

const fallback: LandingLocaleContextValue = {
  locale: "fr",
  setLocale: () => {},
  dir: "ltr",
  t: landingCopy.fr,
  active: false,
};

const LandingLocaleContext = createContext<LandingLocaleContextValue | null>(null);

function readStoredLocale(): LandingLocale {
  if (!LANDING_ARABIC_ENABLED) return "fr";
  try {
    const stored = window.localStorage.getItem(LANDING_LOCALE_STORAGE_KEY);
    return isLandingLocale(stored) ? stored : "fr";
  } catch {
    return "fr";
  }
}

export function LandingLocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<LandingLocale>(readStoredLocale);

  const setLocale = useCallback((next: LandingLocale) => {
    if (!LANDING_ARABIC_ENABLED && next === "ar") return;
    setLocaleState(next);
    try {
      window.localStorage.setItem(LANDING_LOCALE_STORAGE_KEY, next);
    } catch {
      /* private mode / blocked storage */
    }
  }, []);

  const value = useMemo<LandingLocaleContextValue>(
    () => ({
      locale,
      setLocale,
      dir: locale === "ar" ? "rtl" : "ltr",
      t: landingCopy[locale],
      active: true,
    }),
    [locale, setLocale],
  );

  return <LandingLocaleContext.Provider value={value}>{children}</LandingLocaleContext.Provider>;
}

/** Wraps public routes so the language choice is shared and remembered. */
export function PublicLocaleLayout() {
  return (
    <LandingLocaleProvider>
      <Outlet />
    </LandingLocaleProvider>
  );
}

export function useLandingLocale(): LandingLocaleContextValue {
  return useContext(LandingLocaleContext) ?? fallback;
}
