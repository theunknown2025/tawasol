import {
  LANDING_PAGE_SECTION_LABELS,
  type LandingPageSectionLabel,
} from "@/pages/super-admin/LP_Manager/LandingPage/landingPageSectionLabels";
import { LANDING_PAGE_SECTION_ANCHOR_ID } from "@/pages/super-admin/LP_Manager/LandingPage/landingPageSectionAnchors";

/** true = section affichée sur la page principale ; false = masquée. */
export type LandingSectionVisibilityMap = Record<LandingPageSectionLabel, boolean>;

/** Clé réservée dans le payload de visibilité : ordre d’affichage des sections. */
export const LANDING_SECTION_ORDER_KEY = "__order";

/** Header et Hero restent en tête de page et de la barre d’édition. */
export const PINNED_LANDING_SECTION_LABELS = ["Header", "Hero"] as const satisfies readonly LandingPageSectionLabel[];

export type LandingSectionSettings = {
  visibility: LandingSectionVisibilityMap;
  order: LandingPageSectionLabel[];
};

export const PUBLIC_LANDING_VISIBILITY_QUERY_KEY = ["lp-landing-section-visibility-public"] as const;
export const PUBLIC_LANDING_ALL_SECTIONS_QUERY_KEY = ["public-landing", "all-sections"] as const;

/** Toutes les sections visibles par défaut (comportement historique). */
export function createDefaultSectionVisibility(): LandingSectionVisibilityMap {
  return Object.fromEntries(
    LANDING_PAGE_SECTION_LABELS.map((label) => [label, true]),
  ) as LandingSectionVisibilityMap;
}

export function mergeSectionVisibilityPayload(raw: unknown): LandingSectionVisibilityMap {
  const defaults = createDefaultSectionVisibility();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return defaults;
  const r = raw as Record<string, unknown>;
  const next = { ...defaults };
  for (const label of LANDING_PAGE_SECTION_LABELS) {
    if (typeof r[label] === "boolean") {
      next[label] = r[label];
    }
  }
  return next;
}

const LANDING_LABEL_SET = new Set<string>(LANDING_PAGE_SECTION_LABELS);

export function createDefaultSectionOrder(): LandingPageSectionLabel[] {
  return [...LANDING_PAGE_SECTION_LABELS];
}

/** Header et Hero restent aux deux premières places ; le reste suit l’ordre enregistré. */
export function normalizeLandingSectionOrder(
  order: readonly LandingPageSectionLabel[],
): LandingPageSectionLabel[] {
  const pinned = PINNED_LANDING_SECTION_LABELS.filter((label) =>
    LANDING_PAGE_SECTION_LABELS.includes(label),
  );
  const pinnedSet = new Set<string>(pinned);
  const rest = order.filter((label) => !pinnedSet.has(label));
  return [...pinned, ...rest];
}

export function mergeSectionOrder(raw: unknown): LandingPageSectionLabel[] {
  const defaults = createDefaultSectionOrder();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return defaults;
  const value = (raw as Record<string, unknown>)[LANDING_SECTION_ORDER_KEY];
  if (!Array.isArray(value)) return defaults;
  const seen = new Set<LandingPageSectionLabel>();
  const order: LandingPageSectionLabel[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !LANDING_LABEL_SET.has(item)) continue;
    const label = item as LandingPageSectionLabel;
    if (seen.has(label)) continue;
    seen.add(label);
    order.push(label);
  }
  for (const label of defaults) {
    if (!seen.has(label)) order.push(label);
  }
  return normalizeLandingSectionOrder(order);
}

export function packSectionSettingsPayload(
  visibility: LandingSectionVisibilityMap,
  order: readonly LandingPageSectionLabel[],
): Record<string, unknown> {
  return {
    ...mergeSectionVisibilityPayload(visibility),
    [LANDING_SECTION_ORDER_KEY]: mergeSectionOrder({
      [LANDING_SECTION_ORDER_KEY]: [...order],
    }),
  };
}

export function parseLandingSectionSettings(raw: unknown): LandingSectionSettings {
  return {
    visibility: mergeSectionVisibilityPayload(raw),
    order: mergeSectionOrder(raw),
  };
}

export function orderLandingLabels<T extends LandingPageSectionLabel>(
  labels: readonly T[],
  order: readonly LandingPageSectionLabel[],
): T[] {
  const rank = new Map(order.map((label, index) => [label, index]));
  return [...labels].sort((a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0));
}

/** Affiché uniquement si explicitement true (défaut = true si clé absente). */
export function isLandingSectionVisible(
  visibility: LandingSectionVisibilityMap | null | undefined,
  label: LandingPageSectionLabel,
): boolean {
  if (!visibility) return true;
  const value = visibility[label];
  if (typeof value !== "boolean") return true;
  return value === true;
}

/** Ancre HTML → label de section (pour filtrer le mega-menu Accueil). */
const ANCHOR_TO_SECTION_LABEL = Object.fromEntries(
  LANDING_PAGE_SECTION_LABELS.map((label) => [LANDING_PAGE_SECTION_ANCHOR_ID[label], label]),
) as Record<string, LandingPageSectionLabel>;

export function landingSectionLabelFromAnchorId(
  anchorId: string,
): LandingPageSectionLabel | undefined {
  return ANCHOR_TO_SECTION_LABEL[anchorId];
}
