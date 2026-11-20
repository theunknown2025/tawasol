-- Super-admin account deletion.
-- auth.admin.deleteUser fails (often with an empty error) when a foreign key
-- to auth.users is NO ACTION / RESTRICT. This function clears those blockers,
-- then removes the auth user. Cascades and ON DELETE SET NULL handle the rest.

CREATE OR REPLACE FUNCTION public.delete_platform_user(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, storage
AS $$
DECLARE
  caller_role text;
  r record;
BEGIN
  SELECT role INTO caller_role
  FROM public.profiles
  WHERE user_id = auth.uid();

  IF caller_role IS NULL OR caller_role <> 'super_admin' THEN
    RAISE EXCEPTION 'Seul un super admin peut supprimer un compte';
  END IF;

  IF p_user_id IS NULL OR p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Vous ne pouvez pas supprimer votre propre compte';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'Utilisateur introuvable';
  END IF;

  -- Foreign keys that would block DELETE FROM auth.users.
  FOR r IN
    SELECT
      n.nspname AS schema_name,
      c.relname AS table_name,
      con.conname AS constraint_name,
      a.attname AS column_name,
      a.attnotnull AS not_null
    FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = con.conkey[1]
    WHERE con.contype = 'f'
      AND con.confrelid = 'auth.users'::regclass
      AND coalesce(array_length(con.conkey, 1), 0) = 1
      AND n.nspname IN ('public', 'storage')
      AND con.confdeltype IN ('a', 'r')
  LOOP
    BEGIN
      EXECUTE format(
        'ALTER TABLE %I.%I DROP CONSTRAINT %I',
        r.schema_name, r.table_name, r.constraint_name
      );
      IF r.not_null THEN
        EXECUTE format(
          'ALTER TABLE %I.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES auth.users(id) ON DELETE CASCADE',
          r.schema_name, r.table_name, r.constraint_name, r.column_name
        );
      ELSE
        EXECUTE format(
          'ALTER TABLE %I.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES auth.users(id) ON DELETE SET NULL',
          r.schema_name, r.table_name, r.constraint_name, r.column_name
        );
      END IF;
    EXCEPTION WHEN OTHERS THEN
      IF r.not_null THEN
        EXECUTE format(
          'DELETE FROM %I.%I WHERE %I = $1',
          r.schema_name, r.table_name, r.column_name
        ) USING p_user_id;
      ELSE
        EXECUTE format(
          'UPDATE %I.%I SET %I = NULL WHERE %I = $1',
          r.schema_name, r.table_name, r.column_name, r.column_name
        ) USING p_user_id;
      END IF;
    END;
  END LOOP;

  DELETE FROM auth.users WHERE id = p_user_id;

  IF EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'La suppression du compte a échoué';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_platform_user(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_platform_user(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
