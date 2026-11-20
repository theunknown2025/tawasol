export type DashboardAudience = "member" | "admin";

export interface DashboardWidgetColors {
  card: string;
  border: string;
  barTrack: string;
  bar: string;
  text: string;
}

export const DEFAULT_WIDGET_COLORS: DashboardWidgetColors = {
  card: "#ffffff",
  border: "#a8a29e",
  barTrack: "#e7e5e4",
  bar: "#2a9d8f",
  text: "#1c1917",
};

export interface DashboardWidget {
  id: string;
  kpi_id: string;
  plan_item_id: string | null;
  step_name: string;
  kpi_nom: string;
  /** Column in a 12-column grid */
  x: number;
  /** Row */
  y: number;
  /** Width in columns */
  w: number;
  /** Height in rows */
  h: number;
  colors: DashboardWidgetColors;
}

export interface ProjetDashboard {
  id: string;
  nom: string;
  audience: DashboardAudience;
  projet_id: string;
  widgets: DashboardWidget[];
  created_at: string;
  updated_at: string;
}

export interface ProjetDashboardInput {
  nom: string;
  audience: DashboardAudience;
  projet_id: string;
  widgets: DashboardWidget[];
}
