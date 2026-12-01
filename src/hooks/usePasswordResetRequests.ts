import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

export type PasswordResetRequest = {
  id: string;
  email: string;
  user_id: string;
  status: string;
  created_at: string;
};

const PENDING_KEY = ["password-reset-requests", "pending"] as const;

async function fetchPending(): Promise<PasswordResetRequest[]> {
  const { data, error } = await supabase
    .from("password_reset_requests")
    .select("id, email, user_id, status, created_at")
    .eq("status", "pending")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as PasswordResetRequest[];
}

export function usePasswordResetRequests(enabled = true) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: PENDING_KEY,
    queryFn: fetchPending,
    enabled,
    refetchInterval: enabled ? 15000 : false,
  });

  const resolveMutation = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase
        .from("password_reset_requests")
        .update({ status: "resolved", resolved_at: new Date().toISOString() })
        .eq("user_id", userId)
        .eq("status", "pending");
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PENDING_KEY });
    },
  });

  const requests = query.data ?? [];

  return {
    requests,
    count: requests.length,
    pendingUserIds: new Set(requests.map((request) => request.user_id)),
    loading: query.isLoading,
    resolve: resolveMutation.mutateAsync,
  };
}
