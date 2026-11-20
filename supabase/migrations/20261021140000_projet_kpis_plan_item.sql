-- Link each KPI to an action-plan step (projet_plan_items row).

ALTER TABLE public.projet_kpis
  ADD COLUMN IF NOT EXISTS plan_item_id uuid REFERENCES public.projet_plan_items(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS projet_kpis_plan_item_id_idx ON public.projet_kpis(plan_item_id);

COMMENT ON COLUMN public.projet_kpis.plan_item_id IS 'Étape du plan d''action à laquelle le KPI est rattaché';
