import type { ProjetKpi } from "@/types/projet";

export function firstNumber(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = value.replace(/\s/g, "").replace(",", ".").match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const n = Number(match[0]);
  return Number.isFinite(n) ? n : null;
}

/** Expected result, then objectif, when that figure is a positive number. */
export function kpiTarget(kpi: Pick<ProjetKpi, "resultat_escompte" | "objectif">): number | null {
  const expected = firstNumber(kpi.resultat_escompte);
  if (expected != null && expected > 0) return expected;
  const objectif = firstNumber(kpi.objectif);
  if (objectif != null && objectif > 0) return objectif;
  return null;
}

export function parseAmount(value: string | null | undefined): number | null {
  if (!value?.trim()) return null;
  const n = Number(value.trim().replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/**
 * Average progress of the KPIs that have a numeric target.
 * `achievedByKpi` is the history total plus any amount still being typed.
 */
export function stepAvancementPercent(
  kpis: Pick<ProjetKpi, "id" | "resultat_escompte" | "objectif">[],
  achievedByKpi: Record<string, number>
): number | null {
  const percents: number[] = [];
  for (const kpi of kpis) {
    if (!kpi.id) continue;
    const target = kpiTarget(kpi);
    if (target == null) continue;
    const achieved = achievedByKpi[kpi.id] ?? 0;
    percents.push(Math.max(0, Math.min(100, (achieved / target) * 100)));
  }
  if (percents.length === 0) return null;
  return Math.round(percents.reduce((sum, n) => sum + n, 0) / percents.length);
}
