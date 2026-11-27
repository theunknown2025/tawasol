import type { LandingPageSectionLabel } from "@/pages/super-admin/LP_Manager/LandingPage/landingPageSectionLabels";
import { supabase } from "./supabase";
import {
  createDefaultSectionOrder,
  createDefaultSectionVisibility,
  packSectionSettingsPayload,
  parseLandingSectionSettings,
  type LandingSectionSettings,
  type LandingSectionVisibilityMap,
} from "./lpLandingSectionVisibility";

const SINGLETON_ID = "default" as const;

export async function fetchLpLandingSectionSettings(): Promise<LandingSectionSettings | null> {
  const { data, error } = await supabase
    .from("lp_landing_section_visibility")
    .select("payload")
    .eq("id", SINGLETON_ID)
    .maybeSingle();
  if (error) throw error;
  if (!data?.payload) return null;
  return parseLandingSectionSettings(data.payload);
}

export async function fetchLpLandingSectionVisibility(): Promise<LandingSectionVisibilityMap | null> {
  const settings = await fetchLpLandingSectionSettings();
  return settings?.visibility ?? null;
}

export async function upsertLpLandingSectionSettings(
  visibility: LandingSectionVisibilityMap,
  order: readonly LandingPageSectionLabel[],
): Promise<LandingSectionSettings> {
  const normalized = packSectionSettingsPayload(visibility, order);

  const { data, error } = await supabase.rpc("upsert_lp_landing_section_visibility", {
    p_payload: normalized,
  });

  if (error) {
    // Fallback for environments where the RPC is not yet deployed.
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { data: row, error: upsertError } = await supabase
      .from("lp_landing_section_visibility")
      .upsert(
        {
          id: SINGLETON_ID,
          payload: normalized,
          updated_by: user?.id ?? null,
        },
        { onConflict: "id" },
      )
      .select("payload")
      .maybeSingle();

    if (upsertError) throw upsertError;
    if (!row?.payload) {
      throw new Error(
        "Écriture de la visibilité refusée. Vérifiez que vous êtes connecté en super_admin.",
      );
    }
    return parseLandingSectionSettings(row.payload);
  }

  if (data == null) {
    throw new Error(
      "Écriture de la visibilité refusée. Vérifiez que vous êtes connecté en super_admin.",
    );
  }

  return parseLandingSectionSettings(data);
}

export async function upsertLpLandingSectionVisibility(
  payload: LandingSectionVisibilityMap,
  order: readonly LandingPageSectionLabel[] = createDefaultSectionOrder(),
): Promise<LandingSectionVisibilityMap> {
  const saved = await upsertLpLandingSectionSettings(payload, order);
  return saved.visibility;
}

export async function fetchLpLandingSectionSettingsResolved(): Promise<LandingSectionSettings> {
  try {
    const row = await fetchLpLandingSectionSettings();
    return (
      row ?? {
        visibility: createDefaultSectionVisibility(),
        order: createDefaultSectionOrder(),
      }
    );
  } catch {
    return {
      visibility: createDefaultSectionVisibility(),
      order: createDefaultSectionOrder(),
    };
  }
}

export async function fetchLpLandingSectionVisibilityResolved(): Promise<LandingSectionVisibilityMap> {
  const settings = await fetchLpLandingSectionSettingsResolved();
  return settings.visibility;
}
