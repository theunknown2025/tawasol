import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { fetchDocumentsByProjetIds, uploadProjetDocument } from "@/lib/projetDocumentsApi";
import { fetchDocumentsByPlanItemIds, uploadPlanItemDocument } from "@/lib/pmoPlanDocumentsApi";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import type {
  Projet,
  ProjetWithPlan,
  ProjetPlanItem,
  ProjetKpi,
  ProjetCreateInput,
  ZonePerimetre,
  ActivityStatus,
} from "@/types/projet";

async function uploadPendingActivityFiles(
  planItems: ProjetPlanItem[],
  planItemIds: string[]
): Promise<string | null> {
  for (let i = 0; i < planItems.length; i++) {
    const planItemId = planItemIds[i];
    if (!planItemId) continue;
    for (const file of planItems[i].pending_files ?? []) {
      const { error } = await uploadPlanItemDocument(planItemId, file);
      if (error) return error;
    }
  }
  return null;
}

async function relinkActivityDocuments(
  docsByIndex: ProjetPlanItem["documents"][],
  planItemIds: string[]
): Promise<string | null> {
  const rows: {
    plan_item_id: string;
    storage_path: string;
    file_name: string;
    mime_type: string | null;
    file_size: number | null;
  }[] = [];
  docsByIndex.forEach((docs, idx) => {
    const planItemId = planItemIds[idx];
    if (!planItemId) return;
    for (const doc of docs ?? []) {
      rows.push({
        plan_item_id: planItemId,
        storage_path: doc.storage_path,
        file_name: doc.file_name,
        mime_type: doc.mime_type,
        file_size: doc.file_size,
      });
    }
  });
  if (rows.length === 0) return null;
  const { error } = await supabase.from("projet_plan_item_documents").insert(rows);
  return error?.message ?? null;
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

export function useProjets() {
  const [projets, setProjets] = useState<ProjetWithPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProjets = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    setError(null);
    const { data: projetsData, error: projErr } = await supabase
      .from("projets")
      .select("*")
      .order("created_at", { ascending: false });

    if (projErr) {
      setError(projErr.message);
      setProjets([]);
      setLoading(false);
      return;
    }

    const projs = (projetsData ?? []).map((row: Record<string, unknown>) => ({
      id: row.id as string,
      nom: row.nom as string,
      description: (row.description as string | null) ?? null,
      zone_perimetre: (row.zone_perimetre as ZonePerimetre | null) ?? null,
      zone_libre: (row.zone_libre as string | null) ?? null,
      zone_region: (row.zone_region as string | null) ?? null,
      zone_province: (row.zone_province as string | null) ?? null,
      cadre_logique: (row.cadre_logique as string | null) ?? null,
      charge_projet_id: (row.charge_projet_id as string | null) ?? null,
      responsable_financier_id: (row.responsable_financier_id as string | null) ?? null,
      charge_communication_id: (row.charge_communication_id as string | null) ?? null,
      budget: toNumberOrNull(row.budget),
      date_debut: (row.date_debut as string | null) ?? null,
      date_fin: (row.date_fin as string | null) ?? null,
      bailleurs_de_fonds: Array.isArray(row.bailleurs_de_fonds)
        ? (row.bailleurs_de_fonds as string[]).filter(Boolean)
        : [],
      created_at: row.created_at as string,
      updated_at: row.updated_at as string,
    })) as Projet[];

    if (projs.length === 0) {
      setProjets([]);
      setLoading(false);
      return;
    }

    const projetIds = projs.map((p) => p.id);

    const [{ data: planData }, { data: kpiData }, docsByProjet] = await Promise.all([
      supabase.from("projet_plan_items").select("*").in("projet_id", projetIds).order("ordre"),
      supabase.from("projet_kpis").select("*").in("projet_id", projetIds).order("ordre"),
      fetchDocumentsByProjetIds(projetIds),
    ]);
    const planItemIds = (planData ?? []).map((row) => row.id as string);
    const docsByPlanItem = await fetchDocumentsByPlanItemIds(planItemIds);

    const personnelIds = new Set<string>();
    for (const row of planData ?? []) {
      const rid = row.responsable_id as string | null;
      if (rid) personnelIds.add(rid);
      const cids = (row.contributeur_ids as string[] | null) ?? [];
      for (const cid of cids) if (cid) personnelIds.add(cid);
    }
    for (const row of projetsData ?? []) {
      for (const key of ["charge_projet_id", "responsable_financier_id", "charge_communication_id"]) {
        const id = (row as Record<string, unknown>)[key] as string | null;
        if (id) personnelIds.add(id);
      }
    }

    let nameById: Record<string, string> = {};
    if (personnelIds.size > 0) {
      const { data: perso } = await supabase
        .from("personnel")
        .select("id, full_name")
        .in("id", [...personnelIds]);
      nameById = Object.fromEntries(
        (perso ?? []).map((p: { id: string; full_name: string }) => [p.id, p.full_name])
      );
    }

    const itemsByProjet = (planData ?? []).reduce(
      (acc: Record<string, ProjetPlanItem[]>, row: Record<string, unknown>) => {
        const pid = row.projet_id as string;
        if (!acc[pid]) acc[pid] = [];
        const rid = row.responsable_id as string | null;
        const contributeurIds = ((row.contributeur_ids as string[] | null) ?? []).filter(Boolean);
        acc[pid].push({
          id: row.id as string,
          axe: (row.axe as string) ?? "",
          tache: (row.tache as string) ?? "",
          responsable_id: rid,
          responsable_name: rid ? nameById[rid] : undefined,
          contributeur_ids: contributeurIds,
          contributeur_names: contributeurIds.map((id) => nameById[id] ?? id),
          date_debut: row.date_debut as string | null,
          date_fin: row.date_fin as string | null,
          livrable: (row.livrable as string) ?? "",
          commentaire: (row.commentaire as string) ?? "",
          pmo_step_completed: Boolean(row.pmo_step_completed),
          statut: ((row.statut as ActivityStatus | null) ?? "non_entamee"),
          taux_avancement: toNumberOrNull(row.taux_avancement) ?? 0,
          indicateurs: (row.indicateurs as string) ?? "",
          sources_verification: (row.sources_verification as string) ?? "",
          documents: docsByPlanItem[(row.id as string)] ?? [],
        });
        return acc;
      },
      {}
    );

    const kpisByPlanItem: Record<string, ProjetKpi[]> = {};
    const kpisByProjet = (kpiData ?? []).reduce(
      (acc: Record<string, ProjetKpi[]>, row: Record<string, unknown>) => {
        const pid = row.projet_id as string;
        if (!acc[pid]) acc[pid] = [];
        const planItemId = (row.plan_item_id as string | null) ?? null;
        const kpi: ProjetKpi = {
          id: row.id as string,
          plan_item_id: planItemId,
          nom: (row.nom as string) ?? "",
          description: (row.description as string) ?? "",
          objectif: (row.objectif as string) ?? "",
          resultat_escompte: (row.resultat_escompte as string) ?? "",
          mesure: (row.mesure as string) ?? "",
          frequence: (row.frequence as string) ?? "",
          ordre: row.ordre as number | undefined,
        };
        acc[pid].push(kpi);
        if (planItemId) {
          if (!kpisByPlanItem[planItemId]) kpisByPlanItem[planItemId] = [];
          kpisByPlanItem[planItemId].push(kpi);
        }
        return acc;
      },
      {} as Record<string, ProjetKpi[]>
    );

    setProjets(
      projs.map((p) => ({
        ...p,
        charge_projet_name: p.charge_projet_id ? nameById[p.charge_projet_id] : undefined,
        responsable_financier_name: p.responsable_financier_id
          ? nameById[p.responsable_financier_id]
          : undefined,
        charge_communication_name: p.charge_communication_id
          ? nameById[p.charge_communication_id]
          : undefined,
        plan_items: (itemsByProjet[p.id] ?? []).map((item) => ({
          ...item,
          kpis: item.id ? (kpisByPlanItem[item.id] ?? []) : [],
        })),
        kpis: kpisByProjet[p.id] ?? [],
        documents: docsByProjet[p.id] ?? [],
      }))
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchProjets();
  }, [fetchProjets]);

  const refreshSilent = useCallback(() => {
    void fetchProjets({ silent: true });
  }, [fetchProjets]);
  useLiveRefresh(refreshSilent);

  const insertPlanItems = async (projetId: string, planItems: ProjetPlanItem[]) => {
    if (planItems.length === 0) return { error: null as string | null, ids: [] as string[] };
    const rows = planItems.map((item, idx) => {
      const contributeurIds = (item.contributeur_ids ?? []).filter(
        (id) => id && id !== item.responsable_id
      );
      return {
        projet_id: projetId,
        axe: item.axe,
        tache: item.tache,
        responsable_id: item.responsable_id || null,
        contributeur_ids: contributeurIds,
        date_debut: item.date_debut || null,
        date_fin: item.date_fin || null,
        livrable: item.livrable,
        commentaire: item.commentaire,
        pmo_step_completed: item.statut === "realisee" || item.pmo_step_completed === true,
        statut: item.statut ?? "non_entamee",
        taux_avancement: Math.min(100, Math.max(0, Math.round(item.taux_avancement ?? 0))),
        indicateurs: item.indicateurs ?? "",
        sources_verification: item.sources_verification ?? "",
        ordre: idx,
      };
    });
    const { data, error: planErr } = await supabase
      .from("projet_plan_items")
      .insert(rows)
      .select("id, ordre");
    if (planErr) return { error: planErr.message, ids: [] as string[] };
    const ids = ((data ?? []) as { id: string; ordre: number }[])
      .sort((a, b) => a.ordre - b.ordre)
      .map((row) => row.id);
    return { error: null, ids };
  };

  const kpiHasContent = (k: ProjetKpi) =>
    Boolean(
      k.nom.trim() ||
        k.description.trim() ||
        k.objectif.trim() ||
        k.resultat_escompte.trim() ||
        k.mesure.trim() ||
        k.frequence.trim()
    );

  const insertKpis = async (
    projetId: string,
    planItems: ProjetPlanItem[],
    planItemIds: string[],
    looseKpis: ProjetKpi[]
  ) => {
    const rows: {
      projet_id: string;
      plan_item_id: string | null;
      nom: string;
      description: string;
      objectif: string;
      resultat_escompte: string;
      mesure: string;
      frequence: string;
      ordre: number;
    }[] = [];

    planItems.forEach((item, idx) => {
      (item.kpis ?? []).filter(kpiHasContent).forEach((k, kidx) => {
        rows.push({
          projet_id: projetId,
          plan_item_id: planItemIds[idx] ?? null,
          nom: k.nom,
          description: k.description,
          objectif: k.objectif,
          resultat_escompte: k.resultat_escompte,
          mesure: k.mesure,
          frequence: k.frequence,
          ordre: kidx,
        });
      });
    });

    looseKpis.filter(kpiHasContent).forEach((k, kidx) => {
      rows.push({
        projet_id: projetId,
        plan_item_id: null,
        nom: k.nom,
        description: k.description,
        objectif: k.objectif,
        resultat_escompte: k.resultat_escompte,
        mesure: k.mesure,
        frequence: k.frequence,
        ordre: kidx,
      });
    });

    if (rows.length === 0) return null;
    const { error: kpiErr } = await supabase.from("projet_kpis").insert(rows);
    return kpiErr?.message ?? null;
  };

  const createProjet = async (input: ProjetCreateInput): Promise<{ error: string | null }> => {
    const { data: proj, error: insertProj } = await supabase
      .from("projets")
      .insert({
        nom: input.nom,
        description: input.description,
        zone_perimetre: input.zone_perimetre,
        zone_libre: input.zone_libre,
        zone_region: input.zone_region,
        zone_province: input.zone_province,
        cadre_logique: input.cadre_logique,
        charge_projet_id: input.charge_projet_id,
        responsable_financier_id: input.responsable_financier_id,
        charge_communication_id: input.charge_communication_id,
        budget: input.budget,
        date_debut: input.date_debut,
        date_fin: input.date_fin,
        bailleurs_de_fonds: input.bailleurs_de_fonds.filter((b) => b.trim()).map((b) => b.trim()),
      })
      .select("id")
      .single();

    if (insertProj || !proj) return { error: insertProj?.message ?? "Erreur création projet" };

    const { error: planErr, ids } = await insertPlanItems(proj.id, input.planItems);
    if (planErr) return { error: planErr };

    const kpiErr = await insertKpis(proj.id, input.planItems, ids, input.kpis);
    if (kpiErr) return { error: kpiErr };

    const filesErr = await uploadPendingActivityFiles(input.planItems, ids);
    if (filesErr) return { error: filesErr };

    for (const file of input.documentFiles ?? []) {
      const { error: docErr } = await uploadProjetDocument(proj.id, file);
      if (docErr) return { error: docErr };
    }

    await fetchProjets();
    return { error: null };
  };

  const updateProjet = async (
    id: string,
    input: ProjetCreateInput
  ): Promise<{ error: string | null }> => {
    const { error: updProj } = await supabase
      .from("projets")
      .update({
        nom: input.nom,
        description: input.description,
        zone_perimetre: input.zone_perimetre,
        zone_libre: input.zone_libre,
        zone_region: input.zone_region,
        zone_province: input.zone_province,
        cadre_logique: input.cadre_logique,
        charge_projet_id: input.charge_projet_id,
        responsable_financier_id: input.responsable_financier_id,
        charge_communication_id: input.charge_communication_id,
        budget: input.budget,
        date_debut: input.date_debut,
        date_fin: input.date_fin,
        bailleurs_de_fonds: input.bailleurs_de_fonds.filter((b) => b.trim()).map((b) => b.trim()),
      })
      .eq("id", id);
    if (updProj) return { error: updProj.message };

    const keptDocs = input.planItems.map((item) => item.documents ?? []);

    await supabase.from("projet_kpis").delete().eq("projet_id", id);
    await supabase.from("projet_plan_items").delete().eq("projet_id", id);

    const { error: planErr, ids } = await insertPlanItems(id, input.planItems);
    if (planErr) return { error: planErr };

    const relinkErr = await relinkActivityDocuments(keptDocs, ids);
    if (relinkErr) return { error: relinkErr };

    const filesErr = await uploadPendingActivityFiles(input.planItems, ids);
    if (filesErr) return { error: filesErr };

    const kpiErr = await insertKpis(id, input.planItems, ids, input.kpis);
    if (kpiErr) return { error: kpiErr };

    for (const file of input.documentFiles ?? []) {
      const { error: docErr } = await uploadProjetDocument(id, file);
      if (docErr) return { error: docErr };
    }

    await fetchProjets();
    return { error: null };
  };

  const deleteProjet = async (id: string): Promise<{ error: string | null }> => {
    const { error: delErr } = await supabase.from("projets").delete().eq("id", id);
    if (delErr) return { error: delErr.message };
    await fetchProjets();
    return { error: null };
  };

  const patchPlanItemPmo = async (
    planItemId: string,
    patch: {
      commentaire?: string;
      pmo_step_completed?: boolean;
      statut?: ActivityStatus;
      taux_avancement?: number;
      indicateurs?: string;
      sources_verification?: string;
    }
  ): Promise<{ error: string | null }> => {
    const { error: updErr } = await supabase
      .from("projet_plan_items")
      .update(patch)
      .eq("id", planItemId);
    if (updErr) return { error: updErr.message };
    await fetchProjets({ silent: true });
    return { error: null };
  };

  return {
    projets,
    loading,
    error,
    fetchProjets,
    createProjet,
    updateProjet,
    deleteProjet,
    patchPlanItemPmo,
  };
}
