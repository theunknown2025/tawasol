import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  fetchAllLpLandingResolved,
  upsertLpLandingAProposRemess,
  upsertLpLandingEquipeRemess,
  upsertLpLandingEquipe,
  upsertLpLandingNosMembres,
  upsertLpLandingNosPartenaires,
  upsertLpLandingGalerie,
  upsertLpLandingContacterNous,
  upsertLpLandingFooter,
  upsertLpLandingHeader,
  upsertLpLandingHero,
  upsertLpLandingMotDuPresident,
  upsertLpLandingRemessEnChiffres,
} from "@/lib/lpLandingSectionsDb";
import type { LandingPageSectionLabel } from "./LandingPage/landingPageSectionLabels";
import {
  createDefaultSectionOrder,
  createDefaultSectionVisibility,
  PUBLIC_LANDING_ALL_SECTIONS_QUERY_KEY,
  PUBLIC_LANDING_VISIBILITY_QUERY_KEY,
  type LandingSectionVisibilityMap,
} from "@/lib/lpLandingSectionVisibility";
import { upsertLpLandingSectionSettings } from "@/lib/lpLandingSectionVisibilityApi";
import {
  DEFAULT_A_PROPOS_REMESS_CONTENT,
  DEFAULT_EQUIPE_REMESS_CONTENT,
  DEFAULT_EQUIPE_CONTENT,
  DEFAULT_NOS_MEMBRES_CONTENT,
  DEFAULT_NOS_PARTENAIRES_CONTENT,
  DEFAULT_GALERIE_CONTENT,
  DEFAULT_CONTACTER_NOUS_CONTENT,
  DEFAULT_FOOTER_CONTENT,
  DEFAULT_HEADER_CONTENT,
  DEFAULT_HERO_CONTENT,
  DEFAULT_MOT_DU_PRESIDENT_CONTENT,
  DEFAULT_REMESS_EN_CHIFFRES_CONTENT,
  type AProposRemessContent,
  type EquipeRemessContent,
  type EquipeContent,
  type NosMembresContent,
  type NosPartenairesContent,
  type GalerieContent,
  type ContacterNousContent,
  type FooterContent,
  type HeaderContent,
  type HeroSectionContent,
  type MotDuPresidentContent,
  type RemessEnChiffresContent,
} from "./types";

/** Postgrest / Auth errors are often plain objects, not `Error` instances. */
function formatCaughtError(reason: unknown): string {
  if (reason instanceof Error && reason.message.trim()) {
    return reason.message.trim();
  }
  if (reason && typeof reason === "object") {
    const o = reason as Record<string, unknown>;
    if (typeof o.message === "string" && o.message.trim()) {
      const parts: string[] = [o.message.trim()];
      if (typeof o.details === "string" && o.details.trim()) {
        parts.push(o.details.trim());
      }
      if (typeof o.hint === "string" && o.hint.trim()) {
        parts.push(`Astuce : ${o.hint.trim()}`);
      }
      if (typeof o.code === "string" && o.code.trim()) {
        parts.push(`Code : ${o.code.trim()}`);
      }
      return parts.join(" — ");
    }
    if (typeof o.code === "string" && o.code.trim()) {
      return `Erreur (code ${o.code.trim()})`;
    }
  }
  if (typeof reason === "string" && reason.trim()) {
    return reason.trim();
  }
  try {
    return JSON.stringify(reason);
  } catch {
    return "Erreur inconnue";
  }
}

type LpLandingContentValue = {
  /** Données chargées depuis Supabase (ou défauts si vide / erreur). */
  lpLandingReady: boolean;
  lpLandingLoadError: string | null;
  /** Sauvegarde manuelle : toutes les sections persistées. */
  lpLandingSaving: boolean;
  saveLpLandingToDb: () => Promise<void>;
  reloadLpLandingFromDb: () => Promise<void>;
  header: HeaderContent;
  setHeader: (next: HeaderContent | ((prev: HeaderContent) => HeaderContent)) => void;
  hero: HeroSectionContent;
  setHero: (next: HeroSectionContent | ((prev: HeroSectionContent) => HeroSectionContent)) => void;
  motDuPresident: MotDuPresidentContent;
  setMotDuPresident: (
    next: MotDuPresidentContent | ((prev: MotDuPresidentContent) => MotDuPresidentContent),
  ) => void;
  aProposRemess: AProposRemessContent;
  setAProposRemess: (
    next: AProposRemessContent | ((prev: AProposRemessContent) => AProposRemessContent),
  ) => void;
  remessEnChiffres: RemessEnChiffresContent;
  setRemessEnChiffres: (
    next: RemessEnChiffresContent | ((prev: RemessEnChiffresContent) => RemessEnChiffresContent),
  ) => void;
  equipeRemess: EquipeRemessContent;
  setEquipeRemess: (
    next: EquipeRemessContent | ((prev: EquipeRemessContent) => EquipeRemessContent),
  ) => void;
  equipe: EquipeContent;
  setEquipe: (next: EquipeContent | ((prev: EquipeContent) => EquipeContent)) => void;
  nosMembres: NosMembresContent;
  setNosMembres: (
    next: NosMembresContent | ((prev: NosMembresContent) => NosMembresContent),
  ) => void;
  nosPartenaires: NosPartenairesContent;
  setNosPartenaires: (
    next: NosPartenairesContent | ((prev: NosPartenairesContent) => NosPartenairesContent),
  ) => void;
  galerie: GalerieContent;
  setGalerie: (next: GalerieContent | ((prev: GalerieContent) => GalerieContent)) => void;
  contacterNous: ContacterNousContent;
  setContacterNous: (
    next: ContacterNousContent | ((prev: ContacterNousContent) => ContacterNousContent),
  ) => void;
  footer: FooterContent;
  setFooter: (next: FooterContent | ((prev: FooterContent) => FooterContent)) => void;
  sectionVisibility: LandingSectionVisibilityMap;
  setSectionVisibility: (
    next:
      | LandingSectionVisibilityMap
      | ((prev: LandingSectionVisibilityMap) => LandingSectionVisibilityMap),
  ) => void;
  /** Persiste immédiatement la carte de visibilité et rafraîchit la page publique. */
  persistSectionVisibility: (next: LandingSectionVisibilityMap) => Promise<void>;
  /** Même ordre que les sections de la landing. */
  sectionOrder: LandingPageSectionLabel[];
  persistSectionOrder: (next: readonly LandingPageSectionLabel[]) => Promise<void>;
};

const LpLandingContentContext = createContext<LpLandingContentValue | null>(null);

export function LpLandingContentProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [lpLandingReady, setLpLandingReady] = useState(false);
  const [lpLandingLoadError, setLpLandingLoadError] = useState<string | null>(null);
  const [lpLandingSaving, setLpLandingSaving] = useState(false);
  const [header, setHeaderState] = useState<HeaderContent>(DEFAULT_HEADER_CONTENT);
  const [hero, setHeroState] = useState<HeroSectionContent>(DEFAULT_HERO_CONTENT);
  const [motDuPresident, setMotDuPresidentState] = useState<MotDuPresidentContent>(
    DEFAULT_MOT_DU_PRESIDENT_CONTENT,
  );
  const [aProposRemess, setAProposRemessState] = useState<AProposRemessContent>(
    DEFAULT_A_PROPOS_REMESS_CONTENT,
  );
  const [remessEnChiffres, setRemessEnChiffresState] = useState<RemessEnChiffresContent>(
    DEFAULT_REMESS_EN_CHIFFRES_CONTENT,
  );
  const [equipeRemess, setEquipeRemessState] = useState<EquipeRemessContent>(
    DEFAULT_EQUIPE_REMESS_CONTENT,
  );
  const [equipe, setEquipeState] = useState<EquipeContent>(DEFAULT_EQUIPE_CONTENT);
  const [nosMembres, setNosMembresState] = useState<NosMembresContent>(DEFAULT_NOS_MEMBRES_CONTENT);
  const [nosPartenaires, setNosPartenairesState] = useState<NosPartenairesContent>(
    DEFAULT_NOS_PARTENAIRES_CONTENT,
  );
  const [galerie, setGalerieState] = useState<GalerieContent>(DEFAULT_GALERIE_CONTENT);
  const [contacterNous, setContacterNousState] = useState<ContacterNousContent>(
    DEFAULT_CONTACTER_NOUS_CONTENT,
  );
  const [footer, setFooterState] = useState<FooterContent>(DEFAULT_FOOTER_CONTENT);
  const [sectionVisibility, setSectionVisibilityState] = useState<LandingSectionVisibilityMap>(
    createDefaultSectionVisibility,
  );
  const [sectionOrder, setSectionOrderState] = useState<LandingPageSectionLabel[]>(
    createDefaultSectionOrder,
  );

  const loadFromDb = useCallback(async () => {
    setLpLandingLoadError(null);
    try {
      const merged = await fetchAllLpLandingResolved();
      setHeaderState(merged.header);
      setHeroState(merged.hero);
      setMotDuPresidentState(merged.motDuPresident);
      setAProposRemessState(merged.aProposRemess);
      setRemessEnChiffresState(merged.remessEnChiffres);
      setEquipeRemessState(merged.equipeRemess);
      setEquipeState(merged.equipe);
      setNosMembresState(merged.nosMembres);
      setNosPartenairesState(merged.nosPartenaires);
      setGalerieState(merged.galerie);
      setContacterNousState(merged.contacterNous);
      setFooterState(merged.footer);
      setSectionVisibilityState(merged.sectionVisibility);
      setSectionOrderState(merged.sectionOrder);
    } catch (e) {
      const msg = formatCaughtError(e);
      setLpLandingLoadError(msg);
      toast.error("Chargement landing", { description: msg });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await loadFromDb();
      if (!cancelled) {
        setLpLandingReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadFromDb]);

  const reloadLpLandingFromDb = useCallback(async () => {
    setLpLandingReady(false);
    await loadFromDb();
    setLpLandingReady(true);
  }, [loadFromDb]);

  const invalidatePublicLandingQueries = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: [...PUBLIC_LANDING_ALL_SECTIONS_QUERY_KEY] });
    void queryClient.invalidateQueries({ queryKey: [...PUBLIC_LANDING_VISIBILITY_QUERY_KEY] });
  }, [queryClient]);

  const saveLpLandingToDb = useCallback(async () => {
    setLpLandingSaving(true);
    try {
      await Promise.all([
        upsertLpLandingHeader(header),
        upsertLpLandingHero(hero),
        upsertLpLandingMotDuPresident(motDuPresident),
        upsertLpLandingAProposRemess(aProposRemess),
        upsertLpLandingRemessEnChiffres(remessEnChiffres),
        upsertLpLandingEquipeRemess(equipeRemess),
        upsertLpLandingEquipe(equipe),
        upsertLpLandingNosMembres(nosMembres),
        upsertLpLandingNosPartenaires(nosPartenaires),
        upsertLpLandingGalerie(galerie),
        upsertLpLandingContacterNous(contacterNous),
        upsertLpLandingFooter(footer),
        upsertLpLandingSectionSettings(sectionVisibility, sectionOrder),
      ]);
      invalidatePublicLandingQueries();
      toast.success("Modifications enregistrées", {
        description:
          "Toutes les sections configurées (dont la visibilité, REMESS en chiffres, le conseil, l’équipe, nos membres, nos partenaires, la galerie et Contacter nous) ont été sauvegardées.",
      });
    } catch (e) {
      const msg = formatCaughtError(e);
      toast.error("Échec de l’enregistrement", { description: msg });
      throw e;
    } finally {
      setLpLandingSaving(false);
    }
  }, [
    header,
    hero,
    motDuPresident,
    aProposRemess,
    remessEnChiffres,
    equipeRemess,
    equipe,
    nosMembres,
    nosPartenaires,
    galerie,
    contacterNous,
    footer,
    sectionVisibility,
    sectionOrder,
    invalidatePublicLandingQueries,
  ]);

  const setHeader = useCallback((next: HeaderContent | ((prev: HeaderContent) => HeaderContent)) => {
    setHeaderState(next);
  }, []);

  const setHero = useCallback(
    (next: HeroSectionContent | ((prev: HeroSectionContent) => HeroSectionContent)) => {
      setHeroState(next);
    },
    [],
  );

  const setMotDuPresident = useCallback(
    (next: MotDuPresidentContent | ((prev: MotDuPresidentContent) => MotDuPresidentContent)) => {
      setMotDuPresidentState(next);
    },
    [],
  );

  const setAProposRemess = useCallback(
    (next: AProposRemessContent | ((prev: AProposRemessContent) => AProposRemessContent)) => {
      setAProposRemessState(next);
    },
    [],
  );

  const setRemessEnChiffres = useCallback(
    (
      next:
        | RemessEnChiffresContent
        | ((prev: RemessEnChiffresContent) => RemessEnChiffresContent),
    ) => {
      setRemessEnChiffresState(next);
    },
    [],
  );

  const setEquipeRemess = useCallback(
    (next: EquipeRemessContent | ((prev: EquipeRemessContent) => EquipeRemessContent)) => {
      setEquipeRemessState(next);
    },
    [],
  );

  const setEquipe = useCallback(
    (next: EquipeContent | ((prev: EquipeContent) => EquipeContent)) => {
      setEquipeState(next);
    },
    [],
  );

  const setNosMembres = useCallback(
    (next: NosMembresContent | ((prev: NosMembresContent) => NosMembresContent)) => {
      setNosMembresState(next);
    },
    [],
  );

  const setNosPartenaires = useCallback(
    (next: NosPartenairesContent | ((prev: NosPartenairesContent) => NosPartenairesContent)) => {
      setNosPartenairesState(next);
    },
    [],
  );

  const setGalerie = useCallback(
    (next: GalerieContent | ((prev: GalerieContent) => GalerieContent)) => {
      setGalerieState(next);
    },
    [],
  );

  const setContacterNous = useCallback(
    (next: ContacterNousContent | ((prev: ContacterNousContent) => ContacterNousContent)) => {
      setContacterNousState(next);
    },
    [],
  );

  const setFooter = useCallback((next: FooterContent | ((prev: FooterContent) => FooterContent)) => {
    setFooterState(next);
  }, []);

  const setSectionVisibility = useCallback(
    (
      next:
        | LandingSectionVisibilityMap
        | ((prev: LandingSectionVisibilityMap) => LandingSectionVisibilityMap),
    ) => {
      setSectionVisibilityState(next);
    },
    [],
  );

  const persistSectionVisibility = useCallback(
    async (next: LandingSectionVisibilityMap) => {
      const previous = sectionVisibility;
      setSectionVisibilityState(next);
      try {
        const saved = await upsertLpLandingSectionSettings(next, sectionOrder);
        setSectionVisibilityState(saved.visibility);
        setSectionOrderState(saved.order);
        invalidatePublicLandingQueries();
        toast.success("Visibilité mise à jour", {
          description: "La page d’accueil et le menu Accueil ont été actualisés.",
        });
      } catch (e) {
        setSectionVisibilityState(previous);
        const msg = formatCaughtError(e);
        toast.error("Visibilité non enregistrée", { description: msg });
        throw e;
      }
    },
    [invalidatePublicLandingQueries, sectionOrder, sectionVisibility],
  );

  const persistSectionOrder = useCallback(
    async (next: readonly LandingPageSectionLabel[]) => {
      const previous = sectionOrder;
      setSectionOrderState([...next]);
      try {
        const saved = await upsertLpLandingSectionSettings(sectionVisibility, next);
        setSectionVisibilityState(saved.visibility);
        setSectionOrderState(saved.order);
        invalidatePublicLandingQueries();
      } catch (e) {
        setSectionOrderState(previous);
        const msg = formatCaughtError(e);
        toast.error("Ordre non enregistré", { description: msg });
        throw e;
      }
    },
    [invalidatePublicLandingQueries, sectionOrder, sectionVisibility],
  );

  const value = useMemo(
    () => ({
      lpLandingReady,
      lpLandingLoadError,
      lpLandingSaving,
      saveLpLandingToDb,
      reloadLpLandingFromDb,
      header,
      setHeader,
      hero,
      setHero,
      motDuPresident,
      setMotDuPresident,
      aProposRemess,
      setAProposRemess,
      remessEnChiffres,
      setRemessEnChiffres,
      equipeRemess,
      setEquipeRemess,
      equipe,
      setEquipe,
      nosMembres,
      setNosMembres,
      nosPartenaires,
      setNosPartenaires,
      galerie,
      setGalerie,
      contacterNous,
      setContacterNous,
      footer,
      setFooter,
      sectionVisibility,
      setSectionVisibility,
      persistSectionVisibility,
      sectionOrder,
      persistSectionOrder,
    }),
    [
      lpLandingReady,
      lpLandingLoadError,
      lpLandingSaving,
      saveLpLandingToDb,
      reloadLpLandingFromDb,
      header,
      setHeader,
      hero,
      setHero,
      motDuPresident,
      setMotDuPresident,
      aProposRemess,
      setAProposRemess,
      remessEnChiffres,
      setRemessEnChiffres,
      equipeRemess,
      setEquipeRemess,
      equipe,
      setEquipe,
      nosMembres,
      setNosMembres,
      nosPartenaires,
      setNosPartenaires,
      galerie,
      setGalerie,
      contacterNous,
      setContacterNous,
      footer,
      setFooter,
      sectionVisibility,
      setSectionVisibility,
      persistSectionVisibility,
      sectionOrder,
      persistSectionOrder,
    ],
  );

  return (
    <LpLandingContentContext.Provider value={value}>{children}</LpLandingContentContext.Provider>
  );
}

export function useLpLandingContent() {
  const ctx = useContext(LpLandingContentContext);
  if (!ctx) {
    throw new Error("useLpLandingContent doit être utilisé dans LpLandingContentProvider");
  }
  return ctx;
}
