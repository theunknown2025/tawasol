import { useCallback, useEffect, useState } from "react";
import { placeWidgets } from "@/lib/dashboardGrid";
import { supabase } from "@/lib/supabase";
import type {
  DashboardAudience,
  DashboardWidget,
  DashboardWidgetColors,
  ProjetDashboard,
  ProjetDashboardInput,
} from "@/types/projetDashboard";
import { DEFAULT_WIDGET_COLORS } from "@/types/projetDashboard";

function parseColors(value: unknown): DashboardWidgetColors {
  const row = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const pick = (key: keyof DashboardWidgetColors) => {
    const raw = row[key];
    return typeof raw === "string" && /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : DEFAULT_WIDGET_COLORS[key];
  };
  return {
    card: pick("card"),
    border: pick("border"),
    barTrack: pick("barTrack"),
    bar: pick("bar"),
    text: pick("text"),
  };
}

function parseWidgets(value: unknown): DashboardWidget[] {
  if (!Array.isArray(value)) return [];
  const items: Omit<DashboardWidget, "x" | "y" | "w" | "h">[] = [];
  const layouts: Array<Pick<DashboardWidget, "x" | "y" | "w" | "h"> | null> = [];
  value.forEach((raw, index) => {
    if (!raw || typeof raw !== "object") return;
    const row = raw as Record<string, unknown>;
    const kpiId = typeof row.kpi_id === "string" ? row.kpi_id : "";
    if (!kpiId) return;
    const nums = ["x", "y", "w", "h"].map((key) => Number(row[key]));
    items.push({
      id: typeof row.id === "string" ? row.id : `widget-${index}`,
      kpi_id: kpiId,
      plan_item_id: typeof row.plan_item_id === "string" ? row.plan_item_id : null,
      step_name: typeof row.step_name === "string" ? row.step_name : "",
      kpi_nom: typeof row.kpi_nom === "string" ? row.kpi_nom : "",
      colors: parseColors(row.colors),
    });
    layouts.push(
      nums.every((n) => Number.isFinite(n))
        ? { x: nums[0], y: nums[1], w: nums[2], h: nums[3] }
        : null
    );
  });
  return placeWidgets(items, layouts);
}

function mapRow(row: Record<string, unknown>): ProjetDashboard | null {
  const audience = row.audience === "admin" || row.audience === "member" ? row.audience : null;
  if (!audience || typeof row.id !== "string" || typeof row.projet_id !== "string") return null;
  return {
    id: row.id,
    nom: typeof row.nom === "string" ? row.nom : "",
    audience: audience as DashboardAudience,
    projet_id: row.projet_id,
    widgets: parseWidgets(row.widgets),
    created_at: typeof row.created_at === "string" ? row.created_at : "",
    updated_at: typeof row.updated_at === "string" ? row.updated_at : "",
  };
}

export function useProjetDashboards() {
  const [dashboards, setDashboards] = useState<ProjetDashboard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboards = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: fetchErr } = await supabase
      .from("projet_dashboards")
      .select("*")
      .order("updated_at", { ascending: false });
    if (fetchErr) {
      setError(fetchErr.message);
      setDashboards([]);
      setLoading(false);
      return;
    }
    setDashboards(
      ((data ?? []) as Record<string, unknown>[])
        .map(mapRow)
        .filter((row): row is ProjetDashboard => row !== null)
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchDashboards();
  }, [fetchDashboards]);

  const saveDashboard = async (
    input: ProjetDashboardInput,
    id?: string
  ): Promise<{ error: string | null }> => {
    const payload = {
      nom: input.nom.trim(),
      audience: input.audience,
      projet_id: input.projet_id,
      widgets: input.widgets,
      updated_at: new Date().toISOString(),
    };
    if (id) {
      const { error: updErr } = await supabase.from("projet_dashboards").update(payload).eq("id", id);
      if (updErr) return { error: updErr.message };
    } else {
      const { error: insErr } = await supabase.from("projet_dashboards").insert(payload);
      if (insErr) return { error: insErr.message };
    }
    await fetchDashboards();
    return { error: null };
  };

  const deleteDashboard = async (id: string): Promise<{ error: string | null }> => {
    const { error: delErr } = await supabase.from("projet_dashboards").delete().eq("id", id);
    if (delErr) return { error: delErr.message };
    await fetchDashboards();
    return { error: null };
  };

  return { dashboards, loading, error, fetchDashboards, saveDashboard, deleteDashboard };
}
