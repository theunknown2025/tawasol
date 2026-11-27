-- Arabic drafts for landing sections. One row per section.
-- French content stays in the existing lp_landing_* tables.

CREATE TABLE IF NOT EXISTS public.lp_landing_translations (
  section text NOT NULL,
  locale text NOT NULL DEFAULT 'ar' CHECK (locale = 'ar'),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  source_hash text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  PRIMARY KEY (section, locale)
);

DROP TRIGGER IF EXISTS lp_landing_translations_touch ON public.lp_landing_translations;
CREATE TRIGGER lp_landing_translations_touch
  BEFORE UPDATE ON public.lp_landing_translations
  FOR EACH ROW EXECUTE FUNCTION public.lp_landing_touch_updated_at();

ALTER TABLE public.lp_landing_translations ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON TABLE public.lp_landing_translations TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.lp_landing_translations TO authenticated;

DROP POLICY IF EXISTS "lp_landing_translations_select_anon" ON public.lp_landing_translations;
CREATE POLICY "lp_landing_translations_select_anon" ON public.lp_landing_translations
  FOR SELECT TO anon
  USING (locale = 'ar');

DROP POLICY IF EXISTS "lp_landing_translations_select_auth" ON public.lp_landing_translations;
CREATE POLICY "lp_landing_translations_select_auth" ON public.lp_landing_translations
  FOR SELECT TO authenticated
  USING (locale = 'ar');

DROP POLICY IF EXISTS "lp_landing_translations_insert" ON public.lp_landing_translations;
CREATE POLICY "lp_landing_translations_insert" ON public.lp_landing_translations
  FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "lp_landing_translations_update" ON public.lp_landing_translations;
CREATE POLICY "lp_landing_translations_update" ON public.lp_landing_translations
  FOR UPDATE TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "lp_landing_translations_delete" ON public.lp_landing_translations;
CREATE POLICY "lp_landing_translations_delete" ON public.lp_landing_translations
  FOR DELETE TO authenticated
  USING (public.is_super_admin());
