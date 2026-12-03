import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { createUser, deleteUser, setUserPassword, type CreateUserPayload } from "@/lib/usersApi";
import { generatePassword } from "@/lib/generatePassword";
import { adminSetProfileActive } from "@/lib/adminProfileApi";
import type { Profile, UserRole } from "@/lib/supabase";

async function listAllProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase.rpc("list_all_profiles");
  if (error) throw error;
  const rows = Array.isArray(data) ? data : [];
  return rows.map((row: Record<string, unknown>) => ({
    ...row,
    id: (row.id ?? row.user_id) as string,
    phone: row.phone ?? null,
    address: row.address ?? null,
    is_active: row.is_active !== false,
    configuration_access: row.configuration_access === true,
  })) as Profile[];
}

async function adminUpdateProfile(input: {
  user_id: string;
  full_name: string;
  role: UserRole;
  phone: string | null;
  address: string | null;
  email?: string | null;
  configuration_access?: boolean;
}): Promise<Profile> {
  const { data, error } = await supabase.rpc("admin_update_profile", {
    p_user_id: input.user_id,
    p_full_name: input.full_name,
    p_role: input.role,
    p_phone: input.phone,
    p_address: input.address,
    p_configuration_access: input.role === "super_admin" && input.configuration_access === true,
  });
  if (error) throw error;

  const nextEmail = input.email?.trim().toLowerCase();
  if (nextEmail) {
    const { error: emailError } = await supabase.rpc("set_account_email", {
      p_user_id: input.user_id,
      p_email: nextEmail,
      p_full_name: input.full_name,
    });
    if (emailError) throw emailError;
  }

  return (data ?? {}) as Profile;
}

/** Returns true if a profile with this email already exists. */
export async function checkUserEmailExists(email: string): Promise<boolean> {
  const normalized = email.trim();
  if (!normalized) return false;
  const { count, error } = await supabase
    .from("profiles")
    .select("user_id", { count: "exact", head: true })
    .ilike("email", normalized);
  if (error) throw error;
  return (count ?? 0) > 0;
}

export function useUsers() {
  const queryClient = useQueryClient();

  const {
    data: profiles = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["profiles", "all"],
    queryFn: listAllProfiles,
  });

  const createUserMutation = useMutation({
    mutationFn: async (payload: CreateUserPayload) => {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) {
        throw new Error("Non connecté");
      }
      const { data, error } = await createUser(session.access_token, payload);
      if (error) throw new Error(error);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profiles", "all"] });
    },
  });

  const importUsers = async (rows: Array<Omit<CreateUserPayload, "password">>) => {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();
    if (sessionError || !session?.access_token) {
      throw new Error("Non connecté");
    }
    const results: Array<{
      full_name: string;
      email: string;
      role: CreateUserPayload["role"];
      phone: string;
      password: string;
      ok: boolean;
      error?: string;
    }> = [];
    for (const row of rows) {
      const password = generatePassword();
      const { error } = await createUser(session.access_token, {
        ...row,
        password,
        phone: row.phone || undefined,
      });
      results.push({
        full_name: row.full_name,
        email: row.email,
        role: row.role,
        phone: row.phone ?? "",
        password,
        ok: !error,
        error,
      });
    }
    await queryClient.invalidateQueries({ queryKey: ["profiles", "all"] });
    return results;
  };

  const setConfigurationAccessByEmail = async (email: string, enabled: boolean) => {
    const { error } = await supabase.rpc("admin_set_configuration_access_by_email", {
      p_email: email.trim(),
      p_enabled: enabled,
    });
    if (error) throw error;
    await queryClient.invalidateQueries({ queryKey: ["profiles", "all"] });
  };

  const setUserPasswordMutation = useMutation({
    mutationFn: async ({ user_id, password }: { user_id: string; password: string }) => {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) {
        throw new Error("Non connecté");
      }
      const { error } = await setUserPassword(session.access_token, user_id, password);
      if (error) throw new Error(error);
    },
  });

  const updateUserMutation = useMutation({
    mutationFn: adminUpdateProfile,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profiles", "all"] });
    },
  });

  const suspendUserMutation = useMutation({
    mutationFn: async ({ user_id, is_active }: { user_id: string; is_active: boolean }) => {
      return adminSetProfileActive(user_id, is_active);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profiles", "all"] });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      const { error: rpcError } = await supabase.rpc("delete_platform_user", {
        p_user_id: userId,
      });
      if (!rpcError) return { user_id: userId };

      const rpcMessage = [rpcError.message, rpcError.details, rpcError.hint]
        .filter((part) => typeof part === "string" && part.trim())
        .join(" — ");
      const functionMissing = /delete_platform_user|PGRST202|schema cache/i.test(rpcMessage);
      if (!functionMissing) {
        throw new Error(rpcMessage || "Erreur lors de la suppression");
      }

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) {
        throw new Error("Non connecté");
      }
      const { data, error } = await deleteUser(session.access_token, userId);
      if (error) throw new Error(error);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profiles", "all"] });
    },
  });

  return {
    profiles,
    loading: isLoading,
    error: error instanceof Error ? error.message : null,
    refetch,
    createUser: createUserMutation.mutateAsync,
    createUserLoading: createUserMutation.isPending,
    createUserError: createUserMutation.error instanceof Error ? createUserMutation.error.message : null,
    importUsers,
    setConfigurationAccessByEmail,
    setUserPassword: setUserPasswordMutation.mutateAsync,
    setUserPasswordLoading: setUserPasswordMutation.isPending,
    updateUser: updateUserMutation.mutateAsync,
    updateUserLoading: updateUserMutation.isPending,
    updateUserError: updateUserMutation.error instanceof Error ? updateUserMutation.error.message : null,
    suspendUser: suspendUserMutation.mutateAsync,
    suspendUserLoading: suspendUserMutation.isPending,
    deleteUser: deleteUserMutation.mutateAsync,
    deleteUserLoading: deleteUserMutation.isPending,
    checkUserEmailExists,
  };
}
