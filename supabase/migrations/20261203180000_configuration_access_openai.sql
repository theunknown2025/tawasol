-- Accès « Configuration » pour certains Super Admins, clé OpenAI et journal d'usage.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS configuration_access boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.profiles.configuration_access IS
  'Super Admin autorisé à ouvrir Configuration (clé OpenAI) depuis le portail.';

CREATE OR REPLACE FUNCTION public.enforce_configuration_access()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM 'super_admin' THEN
    NEW.configuration_access := false;
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' AND COALESCE(NEW.configuration_access, false) = false THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.configuration_access IS NOT DISTINCT FROM OLD.configuration_access THEN
    RETURN NEW;
  END IF;

  -- Migrations et Edge Functions (service role) peuvent poser le drapeau.
  IF auth.uid() IS NULL OR coalesce(auth.role(), '') = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE user_id = auth.uid()
      AND role = 'super_admin'
      AND is_active IS DISTINCT FROM false
  ) THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Forbidden: Super Admin only';
END;
$$;

DROP TRIGGER IF EXISTS profiles_enforce_configuration_access ON public.profiles;
CREATE TRIGGER profiles_enforce_configuration_access
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_configuration_access();

CREATE OR REPLACE FUNCTION public.caller_has_configuration_access()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE user_id = auth.uid()
      AND role = 'super_admin'
      AND is_active IS DISTINCT FROM false
      AND configuration_access IS TRUE
  );
$$;

DROP FUNCTION IF EXISTS public.admin_update_profile(uuid, text, text, text, text);

CREATE OR REPLACE FUNCTION public.admin_update_profile(
  p_user_id uuid,
  p_full_name text,
  p_role text,
  p_phone text,
  p_address text,
  p_configuration_access boolean DEFAULT NULL
)
RETURNS profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role text;
  updated_row profiles;
BEGIN
  SELECT role INTO caller_role
  FROM profiles
  WHERE user_id = auth.uid();

  IF caller_role IS NULL OR caller_role <> 'super_admin' THEN
    RAISE EXCEPTION 'Forbidden: Super Admin only';
  END IF;

  UPDATE profiles
  SET
    full_name = p_full_name,
    role = p_role,
    phone = p_phone,
    address = p_address,
    configuration_access = CASE
      WHEN p_role IS DISTINCT FROM 'super_admin' THEN false
      WHEN p_configuration_access IS NULL THEN configuration_access
      ELSE p_configuration_access
    END,
    updated_at = NOW()
  WHERE user_id = p_user_id
  RETURNING * INTO updated_row;

  RETURN updated_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_configuration_access_by_email(
  p_email text,
  p_enabled boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role text;
  target public.profiles%ROWTYPE;
BEGIN
  SELECT role INTO caller_role
  FROM public.profiles
  WHERE user_id = auth.uid();

  IF caller_role IS NULL OR caller_role <> 'super_admin' THEN
    RAISE EXCEPTION 'Forbidden: Super Admin only';
  END IF;

  SELECT * INTO target
  FROM public.profiles
  WHERE lower(email) = lower(trim(coalesce(p_email, '')))
  LIMIT 1;

  IF target.user_id IS NULL THEN
    RAISE EXCEPTION 'Utilisateur introuvable';
  END IF;

  IF target.role IS DISTINCT FROM 'super_admin' THEN
    RAISE EXCEPTION 'Le droit Configuration est réservé au Super Admin';
  END IF;

  UPDATE public.profiles
  SET configuration_access = coalesce(p_enabled, false),
      updated_at = now()
  WHERE user_id = target.user_id;
END;
$$;

CREATE TABLE IF NOT EXISTS public.platform_openai_secret (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  api_key text NOT NULL,
  key_last4 text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

COMMENT ON TABLE public.platform_openai_secret IS
  'Clé OpenAI de la plateforme. Lisible uniquement par le service role.';

ALTER TABLE public.platform_openai_secret ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.platform_openai_secret FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.platform_openai_secret TO service_role;

CREATE TABLE IF NOT EXISTS public.openai_usage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid,
  source text NOT NULL DEFAULT 'autre',
  model text,
  prompt_tokens integer NOT NULL DEFAULT 0,
  completion_tokens integer NOT NULL DEFAULT 0,
  total_tokens integer NOT NULL DEFAULT 0,
  http_status integer,
  ok boolean NOT NULL DEFAULT true
);

CREATE INDEX IF NOT EXISTS openai_usage_events_created_at_idx
  ON public.openai_usage_events (created_at DESC);

COMMENT ON TABLE public.openai_usage_events IS
  'Journal des appels OpenAI partis de Tawasol (sans le contenu des messages).';

ALTER TABLE public.openai_usage_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.openai_usage_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.openai_usage_events TO service_role;

CREATE OR REPLACE FUNCTION public.openai_token_cost_usd(
  p_model text,
  p_prompt integer,
  p_completion integer
)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT round(
    (greatest(coalesce(p_prompt, 0), 0)::numeric / 1000000) * CASE
      WHEN coalesce(p_model, '') ILIKE '%gpt-4o-mini%' THEN 0.15
      WHEN coalesce(p_model, '') ILIKE '%gpt-4.1-nano%' THEN 0.10
      WHEN coalesce(p_model, '') ILIKE '%gpt-4.1-mini%' THEN 0.40
      WHEN coalesce(p_model, '') ILIKE '%gpt-4.1%' THEN 2.00
      WHEN coalesce(p_model, '') ILIKE '%gpt-4o%' THEN 2.50
      WHEN coalesce(p_model, '') ILIKE '%o4-mini%' THEN 1.10
      WHEN coalesce(p_model, '') ILIKE '%o3-mini%' THEN 1.10
      WHEN coalesce(p_model, '') ILIKE '%o1-mini%' THEN 1.10
      ELSE 0.15
    END
    +
    (greatest(coalesce(p_completion, 0), 0)::numeric / 1000000) * CASE
      WHEN coalesce(p_model, '') ILIKE '%gpt-4o-mini%' THEN 0.60
      WHEN coalesce(p_model, '') ILIKE '%gpt-4.1-nano%' THEN 0.40
      WHEN coalesce(p_model, '') ILIKE '%gpt-4.1-mini%' THEN 1.60
      WHEN coalesce(p_model, '') ILIKE '%gpt-4.1%' THEN 8.00
      WHEN coalesce(p_model, '') ILIKE '%gpt-4o%' THEN 10.00
      WHEN coalesce(p_model, '') ILIKE '%o4-mini%' THEN 4.40
      WHEN coalesce(p_model, '') ILIKE '%o3-mini%' THEN 4.40
      WHEN coalesce(p_model, '') ILIKE '%o1-mini%' THEN 4.40
      ELSE 0.60
    END,
    6
  );
$$;

CREATE OR REPLACE FUNCTION public.openai_key_status()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  secret_row public.platform_openai_secret%ROWTYPE;
BEGIN
  IF NOT public.caller_has_configuration_access() THEN
    RAISE EXCEPTION 'Accès Configuration requis';
  END IF;

  SELECT * INTO secret_row FROM public.platform_openai_secret WHERE id = 1;
  IF secret_row.id IS NULL THEN
    RETURN jsonb_build_object('configured', false, 'last4', null, 'updated_at', null);
  END IF;

  RETURN jsonb_build_object(
    'configured', true,
    'last4', secret_row.key_last4,
    'updated_at', secret_row.updated_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_save_openai_api_key(p_key text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  clean text := trim(coalesce(p_key, ''));
  last4 text;
BEGIN
  IF NOT public.caller_has_configuration_access() THEN
    RAISE EXCEPTION 'Accès Configuration requis';
  END IF;

  IF clean !~ '^sk-[A-Za-z0-9_-]{20,}$' OR length(clean) > 300 OR position(' ' in clean) > 0 THEN
    RAISE EXCEPTION 'Clé OpenAI invalide. Collez une clé qui commence par sk-.';
  END IF;

  last4 := right(clean, 4);

  INSERT INTO public.platform_openai_secret (id, api_key, key_last4, updated_at, updated_by)
  VALUES (1, clean, last4, now(), auth.uid())
  ON CONFLICT (id) DO UPDATE
    SET api_key = EXCLUDED.api_key,
        key_last4 = EXCLUDED.key_last4,
        updated_at = now(),
        updated_by = auth.uid();

  RETURN jsonb_build_object('configured', true, 'last4', last4, 'updated_at', now());
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_clear_openai_api_key()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.caller_has_configuration_access() THEN
    RAISE EXCEPTION 'Accès Configuration requis';
  END IF;

  DELETE FROM public.platform_openai_secret WHERE id = 1;
  RETURN jsonb_build_object('configured', false, 'last4', null, 'updated_at', null);
END;
$$;

CREATE OR REPLACE FUNCTION public.openai_usage_report(p_days integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_days integer := least(greatest(coalesce(p_days, 30), 1), 180);
  v_since timestamptz := now() - make_interval(days => v_days);
BEGIN
  IF NOT public.caller_has_configuration_access() THEN
    RAISE EXCEPTION 'Accès Configuration requis';
  END IF;

  RETURN jsonb_build_object(
    'days', v_days,
    'since', v_since,
    'requests', (SELECT count(*) FROM public.openai_usage_events e WHERE e.created_at >= v_since),
    'failed', (SELECT count(*) FROM public.openai_usage_events e WHERE e.created_at >= v_since AND NOT e.ok),
    'prompt_tokens', (SELECT coalesce(sum(e.prompt_tokens), 0) FROM public.openai_usage_events e WHERE e.created_at >= v_since),
    'completion_tokens', (SELECT coalesce(sum(e.completion_tokens), 0) FROM public.openai_usage_events e WHERE e.created_at >= v_since),
    'total_tokens', (SELECT coalesce(sum(e.total_tokens), 0) FROM public.openai_usage_events e WHERE e.created_at >= v_since),
    'estimated_usd', (
      SELECT coalesce(sum(public.openai_token_cost_usd(e.model, e.prompt_tokens, e.completion_tokens)), 0)
      FROM public.openai_usage_events e
      WHERE e.created_at >= v_since AND e.ok
    ),
    'by_day', (
      SELECT coalesce(jsonb_agg(to_jsonb(d) ORDER BY d.day), '[]'::jsonb)
      FROM (
        SELECT
          to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
          count(*)::int AS requests,
          coalesce(sum(total_tokens), 0)::bigint AS total_tokens,
          coalesce(sum(public.openai_token_cost_usd(model, prompt_tokens, completion_tokens)) FILTER (WHERE ok), 0) AS estimated_usd
        FROM public.openai_usage_events
        WHERE created_at >= v_since
        GROUP BY 1
      ) d
    ),
    'by_source', (
      SELECT coalesce(jsonb_agg(to_jsonb(s) ORDER BY s.total_tokens DESC), '[]'::jsonb)
      FROM (
        SELECT
          source,
          count(*)::int AS requests,
          coalesce(sum(prompt_tokens), 0)::bigint AS prompt_tokens,
          coalesce(sum(completion_tokens), 0)::bigint AS completion_tokens,
          coalesce(sum(total_tokens), 0)::bigint AS total_tokens,
          coalesce(sum(public.openai_token_cost_usd(model, prompt_tokens, completion_tokens)) FILTER (WHERE ok), 0) AS estimated_usd
        FROM public.openai_usage_events
        WHERE created_at >= v_since
        GROUP BY source
      ) s
    ),
    'by_model', (
      SELECT coalesce(jsonb_agg(to_jsonb(m) ORDER BY m.total_tokens DESC), '[]'::jsonb)
      FROM (
        SELECT
          coalesce(model, 'inconnu') AS model,
          count(*)::int AS requests,
          coalesce(sum(prompt_tokens), 0)::bigint AS prompt_tokens,
          coalesce(sum(completion_tokens), 0)::bigint AS completion_tokens,
          coalesce(sum(total_tokens), 0)::bigint AS total_tokens,
          coalesce(sum(public.openai_token_cost_usd(model, prompt_tokens, completion_tokens)) FILTER (WHERE ok), 0) AS estimated_usd
        FROM public.openai_usage_events
        WHERE created_at >= v_since
        GROUP BY 1
      ) m
    ),
    'recent', (
      SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC), '[]'::jsonb)
      FROM (
        SELECT
          e.id,
          e.created_at,
          e.source,
          coalesce(e.model, 'inconnu') AS model,
          e.prompt_tokens,
          e.completion_tokens,
          e.total_tokens,
          e.ok,
          e.http_status,
          p.email
        FROM public.openai_usage_events e
        LEFT JOIN public.profiles p ON p.user_id = e.user_id
        WHERE e.created_at >= v_since
        ORDER BY e.created_at DESC
        LIMIT 80
      ) r
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.caller_has_configuration_access() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_update_profile(uuid, text, text, text, text, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_set_configuration_access_by_email(text, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.openai_key_status() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_save_openai_api_key(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_clear_openai_api_key() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.openai_usage_report(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.openai_token_cost_usd(text, integer, integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.caller_has_configuration_access() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_update_profile(uuid, text, text, text, text, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_set_configuration_access_by_email(text, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.openai_key_status() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_save_openai_api_key(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_clear_openai_api_key() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.openai_usage_report(integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.openai_token_cost_usd(text, integer, integer) TO authenticated, service_role;

UPDATE public.profiles
SET configuration_access = true,
    updated_at = now()
WHERE lower(email) = 'badr@remess.com'
  AND role = 'super_admin';

NOTIFY pgrst, 'reload schema';
