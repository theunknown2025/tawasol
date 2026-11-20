-- Corrections demandées : projets, fonctions, groupes, email de connexion,
-- modération du mur, médiathèque, actualisation temps réel.

-- ---------------------------------------------------------------------------
-- Fiche projet
-- ---------------------------------------------------------------------------
ALTER TABLE public.projets
  ADD COLUMN IF NOT EXISTS zone_perimetre text,
  ADD COLUMN IF NOT EXISTS zone_libre text,
  ADD COLUMN IF NOT EXISTS cadre_logique text,
  ADD COLUMN IF NOT EXISTS charge_projet_id uuid,
  ADD COLUMN IF NOT EXISTS responsable_financier_id uuid,
  ADD COLUMN IF NOT EXISTS charge_communication_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'projets_zone_perimetre_ck') THEN
    ALTER TABLE public.projets
      ADD CONSTRAINT projets_zone_perimetre_ck
      CHECK (
        zone_perimetre IS NULL
        OR zone_perimetre IN ('maroc', 'international', 'maroc_international', 'regions', 'libre')
      );
  END IF;
END $$;

DO $$
BEGIN
  IF to_regclass('public.personnel') IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'projets_charge_projet_id_fkey') THEN
      ALTER TABLE public.projets
        ADD CONSTRAINT projets_charge_projet_id_fkey
        FOREIGN KEY (charge_projet_id) REFERENCES public.personnel(id) ON DELETE SET NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'projets_responsable_financier_id_fkey') THEN
      ALTER TABLE public.projets
        ADD CONSTRAINT projets_responsable_financier_id_fkey
        FOREIGN KEY (responsable_financier_id) REFERENCES public.personnel(id) ON DELETE SET NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'projets_charge_communication_id_fkey') THEN
      ALTER TABLE public.projets
        ADD CONSTRAINT projets_charge_communication_id_fkey
        FOREIGN KEY (charge_communication_id) REFERENCES public.personnel(id) ON DELETE SET NULL;
    END IF;
  END IF;
END $$;

ALTER TABLE public.projet_plan_items
  ADD COLUMN IF NOT EXISTS statut text NOT NULL DEFAULT 'non_entamee',
  ADD COLUMN IF NOT EXISTS taux_avancement integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS indicateurs text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS sources_verification text NOT NULL DEFAULT '';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'projet_plan_items_statut_ck') THEN
    ALTER TABLE public.projet_plan_items
      ADD CONSTRAINT projet_plan_items_statut_ck
      CHECK (statut IN ('non_entamee', 'en_cours', 'realisee', 'en_retard'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'projet_plan_items_taux_ck') THEN
    ALTER TABLE public.projet_plan_items
      ADD CONSTRAINT projet_plan_items_taux_ck
      CHECK (taux_avancement >= 0 AND taux_avancement <= 100);
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Fonctions / profils du personnel
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.staff_functions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS staff_functions_name_lower_uidx
  ON public.staff_functions (lower(name));

ALTER TABLE public.staff_functions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff_functions_select" ON public.staff_functions;
CREATE POLICY "staff_functions_select" ON public.staff_functions
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "staff_functions_insert" ON public.staff_functions;
CREATE POLICY "staff_functions_insert" ON public.staff_functions
  FOR INSERT TO authenticated
  WITH CHECK (public.is_org_admin() OR public.is_super_admin());

DROP POLICY IF EXISTS "staff_functions_delete" ON public.staff_functions;
CREATE POLICY "staff_functions_delete" ON public.staff_functions
  FOR DELETE TO authenticated
  USING (public.is_org_admin() OR public.is_super_admin());

INSERT INTO public.staff_functions (name)
SELECT v FROM (VALUES
  ('Chef de projet'),
  ('Développeur'),
  ('Designer'),
  ('Commercial'),
  ('Support'),
  ('Chargé(e) de projet'),
  ('Responsable financier'),
  ('Chargé(e) de communication')
) AS seed(v)
WHERE NOT EXISTS (
  SELECT 1 FROM public.staff_functions f WHERE lower(f.name) = lower(seed.v)
);

-- ---------------------------------------------------------------------------
-- Messagerie : renommer, retirer un membre, supprimer un groupe
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.chat_can_manage_group(p_conversation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.chat_conversations c
    WHERE c.id = p_conversation_id
      AND c.kind = 'group'
      AND (
        c.created_by = auth.uid()
        OR public.is_super_admin()
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.chat_rename_group(p_conversation_id uuid, p_title text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  t text := nullif(trim(both from coalesce(p_title, '')), '');
BEGIN
  IF NOT public.chat_can_manage_group(p_conversation_id) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  IF t IS NULL THEN
    RAISE EXCEPTION 'Title required';
  END IF;
  UPDATE public.chat_conversations
  SET title = t, updated_at = now()
  WHERE id = p_conversation_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.chat_remove_group_member(p_conversation_id uuid, p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.chat_can_manage_group(p_conversation_id) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid member';
  END IF;
  DELETE FROM public.chat_conversation_members
  WHERE conversation_id = p_conversation_id AND user_id = p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.chat_delete_group(p_conversation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.chat_can_manage_group(p_conversation_id) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  DELETE FROM public.chat_conversations WHERE id = p_conversation_id AND kind = 'group';
END;
$$;

GRANT EXECUTE ON FUNCTION public.chat_can_manage_group(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.chat_rename_group(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.chat_remove_group_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.chat_delete_group(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- Email de connexion (profil + auth), y compris Super Admin
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_account_email(
  p_user_id uuid,
  p_email text,
  p_full_name text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text := lower(trim(both from coalesce(p_email, '')));
  v_name text := nullif(trim(both from coalesce(p_full_name, '')), '');
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  IF auth.uid() <> p_user_id AND NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  IF v_email = '' OR position('@' in v_email) < 2 THEN
    RAISE EXCEPTION 'Adresse e-mail invalide';
  END IF;
  IF EXISTS (
    SELECT 1 FROM auth.users u
    WHERE lower(u.email) = v_email AND u.id <> p_user_id
  ) THEN
    RAISE EXCEPTION 'Cette adresse e-mail est déjà utilisée';
  END IF;

  UPDATE auth.users
  SET
    email = v_email,
    email_confirmed_at = COALESCE(email_confirmed_at, now()),
    raw_user_meta_data = CASE
      WHEN v_name IS NULL THEN jsonb_set(coalesce(raw_user_meta_data, '{}'::jsonb), '{email}', to_jsonb(v_email), true)
      ELSE jsonb_set(
        jsonb_set(coalesce(raw_user_meta_data, '{}'::jsonb), '{email}', to_jsonb(v_email), true),
        '{full_name}',
        to_jsonb(v_name),
        true
      )
    END
  WHERE id = p_user_id;

  UPDATE auth.identities
  SET identity_data = jsonb_set(coalesce(identity_data, '{}'::jsonb), '{email}', to_jsonb(v_email), true)
  WHERE user_id = p_user_id AND provider = 'email';

  UPDATE public.profiles
  SET
    email = v_email,
    full_name = COALESCE(v_name, full_name)
  WHERE user_id = p_user_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_account_email(uuid, text, text) TO authenticated;

-- ---------------------------------------------------------------------------
-- Mur : Admin et Super Admin peuvent modérer toutes les publications
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.publications') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS publications_staff_moderate_update ON public.publications';
    EXECUTE 'CREATE POLICY publications_staff_moderate_update ON public.publications
      FOR UPDATE TO authenticated
      USING (public.is_org_admin() OR public.is_super_admin())
      WITH CHECK (public.is_org_admin() OR public.is_super_admin())';
    EXECUTE 'DROP POLICY IF EXISTS publications_staff_moderate_delete ON public.publications';
    EXECUTE 'CREATE POLICY publications_staff_moderate_delete ON public.publications
      FOR DELETE TO authenticated
      USING (public.is_org_admin() OR public.is_super_admin())';
  END IF;

  IF to_regclass('public.publication_files') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS publication_files_staff_delete ON public.publication_files';
    EXECUTE 'CREATE POLICY publication_files_staff_delete ON public.publication_files
      FOR DELETE TO authenticated
      USING (public.is_org_admin() OR public.is_super_admin())';
  END IF;

  IF to_regclass('public.publication_comments') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS publication_comments_staff_delete ON public.publication_comments';
    EXECUTE 'CREATE POLICY publication_comments_staff_delete ON public.publication_comments
      FOR DELETE TO authenticated
      USING (public.is_org_admin() OR public.is_super_admin())';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Media Manager
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('platform-media', 'platform-media', true, 26214400)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit;

DROP POLICY IF EXISTS "platform_media_select" ON storage.objects;
CREATE POLICY "platform_media_select" ON storage.objects
  FOR SELECT
  USING (bucket_id = 'platform-media');

DROP POLICY IF EXISTS "platform_media_insert" ON storage.objects;
CREATE POLICY "platform_media_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'platform-media'
    AND (public.is_super_admin() OR public.is_org_admin())
  );

DROP POLICY IF EXISTS "platform_media_update" ON storage.objects;
CREATE POLICY "platform_media_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'platform-media' AND (public.is_super_admin() OR public.is_org_admin()))
  WITH CHECK (bucket_id = 'platform-media' AND (public.is_super_admin() OR public.is_org_admin()));

DROP POLICY IF EXISTS "platform_media_delete" ON storage.objects;
CREATE POLICY "platform_media_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'platform-media' AND (public.is_super_admin() OR public.is_org_admin()));

-- ---------------------------------------------------------------------------
-- Actualisation automatique (publication realtime)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'publications',
    'publication_comments',
    'profiles',
    'projets',
    'projet_plan_items',
    'personnel',
    'staff_functions',
    'chat_messages',
    'chat_conversations',
    'chat_conversation_members'
  ]
  LOOP
    BEGIN
      IF to_regclass('public.' || t) IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = t
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
      END IF;
    EXCEPTION WHEN undefined_object OR undefined_table THEN
      NULL;
    END;
  END LOOP;
END $$;
