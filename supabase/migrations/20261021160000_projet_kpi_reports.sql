-- Admin PMO reports a number against a step KPI. Totals feed the super-admin dashboard.

CREATE TABLE IF NOT EXISTS public.projet_kpi_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kpi_id uuid NOT NULL REFERENCES public.projet_kpis(id) ON DELETE CASCADE,
  plan_item_id uuid REFERENCES public.projet_plan_items(id) ON DELETE CASCADE,
  value numeric NOT NULL,
  commentaire text NOT NULL DEFAULT '',
  storage_path text,
  file_name text,
  mime_type text,
  file_size bigint,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS projet_kpi_reports_kpi_id_idx ON public.projet_kpi_reports(kpi_id);
CREATE INDEX IF NOT EXISTS projet_kpi_reports_plan_item_id_idx ON public.projet_kpi_reports(plan_item_id);

COMMENT ON TABLE public.projet_kpi_reports IS 'Saisies PMO : nombre rapporté, commentaire et document optionnels';
COMMENT ON COLUMN public.projet_kpi_reports.value IS 'Nombre rapporté. Peut dépasser le résultat escompté.';

ALTER TABLE public.projet_kpi_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "projet_kpi_reports_select" ON public.projet_kpi_reports;
CREATE POLICY "projet_kpi_reports_select" ON public.projet_kpi_reports
  FOR SELECT TO authenticated
  USING (public.is_org_admin() OR public.is_super_admin());

DROP POLICY IF EXISTS "projet_kpi_reports_insert" ON public.projet_kpi_reports;
CREATE POLICY "projet_kpi_reports_insert" ON public.projet_kpi_reports
  FOR INSERT TO authenticated
  WITH CHECK (public.is_org_admin() OR public.is_super_admin());

DROP POLICY IF EXISTS "projet_kpi_reports_delete" ON public.projet_kpi_reports;
CREATE POLICY "projet_kpi_reports_delete" ON public.projet_kpi_reports
  FOR DELETE TO authenticated
  USING (public.is_org_admin() OR public.is_super_admin());

GRANT SELECT, INSERT, DELETE ON public.projet_kpi_reports TO authenticated;
