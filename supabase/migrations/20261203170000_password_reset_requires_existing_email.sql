-- Le visiteur ne peut déposer une demande que si l'email existe déjà.
-- Retourne true quand le compte existe, false sinon.

DROP FUNCTION IF EXISTS public.request_password_reset(text);

CREATE FUNCTION public.request_password_reset(p_email text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_email text := lower(trim(both from coalesce(p_email, '')));
  v_user_id uuid;
BEGIN
  IF v_email = '' OR position('@' in v_email) < 2 THEN
    RETURN false;
  END IF;

  SELECT p.user_id
  INTO v_user_id
  FROM public.profiles p
  WHERE lower(p.email) = v_email
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;

  BEGIN
    INSERT INTO public.password_reset_requests (email, user_id)
    VALUES (v_email, v_user_id);
  EXCEPTION
    WHEN unique_violation THEN
      NULL;
  END;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.request_password_reset(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_password_reset(text) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
