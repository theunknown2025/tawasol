-- Demandes « mot de passe oublié » : le visiteur ne reçoit pas d'e-mail.
-- Le super admin voit le compte en attente et envoie le lien, ou définit un mot de passe.

CREATE TABLE IF NOT EXISTS public.password_reset_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  user_id uuid NOT NULL REFERENCES public.profiles (user_id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS password_reset_requests_one_pending
  ON public.password_reset_requests (user_id)
  WHERE status = 'pending';

ALTER TABLE public.password_reset_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS password_reset_requests_super_select ON public.password_reset_requests;
CREATE POLICY password_reset_requests_super_select
  ON public.password_reset_requests
  FOR SELECT TO authenticated
  USING (public.is_super_admin());

DROP POLICY IF EXISTS password_reset_requests_super_update ON public.password_reset_requests;
CREATE POLICY password_reset_requests_super_update
  ON public.password_reset_requests
  FOR UPDATE TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

CREATE OR REPLACE FUNCTION public.request_password_reset(p_email text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_email text := lower(trim(both from coalesce(p_email, '')));
  v_user_id uuid;
BEGIN
  IF v_email = '' OR position('@' in v_email) < 2 THEN
    RETURN;
  END IF;

  SELECT p.user_id
  INTO v_user_id
  FROM public.profiles p
  WHERE lower(p.email) = v_email
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RETURN;
  END IF;

  BEGIN
    INSERT INTO public.password_reset_requests (email, user_id)
    VALUES (v_email, v_user_id);
  EXCEPTION
    WHEN unique_violation THEN
      RETURN;
  END;
END;
$$;

REVOKE ALL ON FUNCTION public.request_password_reset(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_password_reset(text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
