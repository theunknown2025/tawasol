import { getPlanDocumentSignedUrl, PMO_PLAN_DOCS_BUCKET } from "@/lib/pmoPlanDocumentsApi";
import { supabase } from "@/lib/supabase";

export interface KpiReport {
  id: string;
  kpi_id: string;
  plan_item_id: string | null;
  value: number;
  commentaire: string;
  storage_path: string | null;
  file_name: string | null;
  created_at: string;
}

function mapReport(row: Record<string, unknown>): KpiReport | null {
  if (typeof row.id !== "string" || typeof row.kpi_id !== "string") return null;
  const value = typeof row.value === "number" ? row.value : Number(row.value);
  if (!Number.isFinite(value)) return null;
  return {
    id: row.id,
    kpi_id: row.kpi_id,
    plan_item_id: typeof row.plan_item_id === "string" ? row.plan_item_id : null,
    value,
    commentaire: typeof row.commentaire === "string" ? row.commentaire : "",
    storage_path: typeof row.storage_path === "string" ? row.storage_path : null,
    file_name: typeof row.file_name === "string" ? row.file_name : null,
    created_at: typeof row.created_at === "string" ? row.created_at : "",
  };
}

export async function fetchKpiReports(kpiIds: string[]): Promise<KpiReport[]> {
  if (kpiIds.length === 0) return [];
  const { data, error } = await supabase
    .from("projet_kpi_reports")
    .select("id, kpi_id, plan_item_id, value, commentaire, storage_path, file_name, created_at")
    .in("kpi_id", kpiIds)
    .order("created_at", { ascending: false });
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).flatMap((row) => {
    const report = mapReport(row);
    return report ? [report] : [];
  });
}

export function totalsByKpi(reports: KpiReport[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const report of reports) {
    totals[report.kpi_id] = (totals[report.kpi_id] ?? 0) + report.value;
  }
  return totals;
}

export async function createKpiReport(input: {
  kpiId: string;
  planItemId: string;
  value: number;
  commentaire: string;
  file?: File | null;
}): Promise<{ error: string | null }> {
  let storagePath: string | null = null;
  let fileName: string | null = null;
  let mimeType: string | null = null;
  let fileSize: number | null = null;

  if (input.file) {
    const safeName = input.file.name.replace(/[^\w.\-()\s]/g, "_").slice(0, 180);
    storagePath = `kpi-reports/${input.kpiId}/${crypto.randomUUID()}_${safeName}`;
    const { error: upErr } = await supabase.storage
      .from(PMO_PLAN_DOCS_BUCKET)
      .upload(storagePath, input.file, { cacheControl: "3600", upsert: false });
    if (upErr) return { error: upErr.message };
    fileName = input.file.name;
    mimeType = input.file.type || null;
    fileSize = input.file.size;
  }

  const { data: userData } = await supabase.auth.getUser();
  const { error: insErr } = await supabase.from("projet_kpi_reports").insert({
    kpi_id: input.kpiId,
    plan_item_id: input.planItemId,
    value: input.value,
    commentaire: input.commentaire.trim(),
    storage_path: storagePath,
    file_name: fileName,
    mime_type: mimeType,
    file_size: fileSize,
    created_by: userData.user?.id ?? null,
  });
  if (insErr) {
    if (storagePath) await supabase.storage.from(PMO_PLAN_DOCS_BUCKET).remove([storagePath]);
    return { error: insErr.message };
  }
  return { error: null };
}

export async function openKpiReportDocument(storagePath: string) {
  return getPlanDocumentSignedUrl(storagePath);
}

/** Saves a KPI report file to the user's downloads. Returns an error message, or null. */
export async function downloadKpiReportDocument(
  storagePath: string,
  fileName: string
): Promise<string | null> {
  const { data, error } = await supabase.storage.from(PMO_PLAN_DOCS_BUCKET).download(storagePath);
  if (error || !data) return error?.message ?? "Téléchargement impossible";
  const objectUrl = URL.createObjectURL(data);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName.trim() || "document";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  return null;
}
