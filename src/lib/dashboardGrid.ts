import type { DashboardWidget } from "@/types/projetDashboard";

export const DASHBOARD_COLS = 12;
export const DASHBOARD_ROW_HEIGHT = 36;
export const DASHBOARD_GAP = 10;
export const DEFAULT_WIDGET_W = 4;
export const DEFAULT_WIDGET_H = 4;
export const MIN_WIDGET_W = 3;
export const MIN_WIDGET_H = 3;

export type GridRect = Pick<DashboardWidget, "x" | "y" | "w" | "h">;

export function rectsOverlap(a: GridRect, b: GridRect) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function rectFits(rect: GridRect, others: GridRect[]) {
  if (rect.w < 1 || rect.h < 1 || rect.x < 0 || rect.y < 0) return false;
  if (rect.x + rect.w > DASHBOARD_COLS) return false;
  return !others.some((other) => rectsOverlap(rect, other));
}

export function findSlot(others: GridRect[], w: number, h: number) {
  const maxY = others.reduce((max, rect) => Math.max(max, rect.y + rect.h), 0);
  for (let y = 0; y <= maxY + 1; y += 1) {
    for (let x = 0; x <= DASHBOARD_COLS - w; x += 1) {
      if (rectFits({ x, y, w, h }, others)) return { x, y };
    }
  }
  return { x: 0, y: maxY };
}

function clampSpan(value: unknown, fallback: number, min: number, max: number) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function placeWidgets(
  items: Omit<DashboardWidget, "x" | "y" | "w" | "h">[],
  layouts: Array<Partial<GridRect> | null>
): DashboardWidget[] {
  const placed: DashboardWidget[] = [];
  items.forEach((item, index) => {
    const hint = layouts[index];
    const w = clampSpan(hint?.w, DEFAULT_WIDGET_W, MIN_WIDGET_W, DASHBOARD_COLS);
    const h = clampSpan(hint?.h, DEFAULT_WIDGET_H, MIN_WIDGET_H, 12);
    const hinted =
      hint && Number.isFinite(Number(hint.x)) && Number.isFinite(Number(hint.y))
        ? {
            x: Math.max(0, Math.round(Number(hint.x))),
            y: Math.max(0, Math.round(Number(hint.y))),
            w,
            h,
          }
        : null;
    const rect =
      hinted && hinted.x + hinted.w <= DASHBOARD_COLS && rectFits(hinted, placed)
        ? hinted
        : { ...findSlot(placed, w, h), w, h };
    placed.push({ ...item, ...rect });
  });
  return placed;
}
