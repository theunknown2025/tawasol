-- Super-admin KPI dashboards built from a project's action-plan steps.

CREATE TABLE IF NOT EXISTS public.projet_dashboards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  audience text NOT NULL CHECK (audience IN ('member', 'admin')),
  projet_id uuid NOT NULL REFERENCES public.projets(id) ON DELETE CASCADE,
  widgets jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS projet_dashboards_projet_id_idx ON public.projet_dashboards(projet_id);
CREATE INDEX IF NOT EXISTS projet_dashboards_updated_at_idx ON public.projet_dashboards(updated_at DESC);

COMMENT ON TABLE public.projet_dashboards IS 'Tableaux de bord KPI (super admin), rattachés à un projet';
COMMENT ON COLUMN public.projet_dashboards.audience IS 'Espace de navigation : member (Membre) ou admin (Admin)';
COMMENT ON COLUMN public.projet_dashboards.widgets IS 'Cartes KPI : id, kpi_id, plan_item_id, step_name, kpi_nom, x, y, w, h';

ALTER TABLE public.projet_dashboards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "projet_dashboards_select" ON public.projet_dashboards;
CREATE POLICY "projet_dashboards_select" ON public.projet_dashboards
  FOR SELECT TO authenticated
  USING (public.is_super_admin());

DROP POLICY IF EXISTS "projet_dashboards_insert" ON public.projet_dashboards;
CREATE POLICY "projet_dashboards_insert" ON public.projet_dashboards
  FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "projet_dashboards_update" ON public.projet_dashboards;
CREATE POLICY "projet_dashboards_update" ON public.projet_dashboards
  FOR UPDATE TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "projet_dashboards_delete" ON public.projet_dashboards;
CREATE POLICY "projet_dashboards_delete" ON public.projet_dashboards
  FOR DELETE TO authenticated
  USING (public.is_super_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.projet_dashboards TO authenticated;
