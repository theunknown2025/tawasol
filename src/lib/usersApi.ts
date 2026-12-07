const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? "")
  .toString()
  .trim()
  .replace(/\/$/, "");

const supabaseAnonKey = (
  import.meta.env.VITE_SUPABASE_ANON_KEY ??
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  ""
)
  .toString()
  .trim();

/** Turn an edge-function body into a non-empty message. */
export function readFunctionError(body: unknown, status: number): string {
  const fallback = `Erreur lors de la suppression (HTTP ${status})`;
  if (typeof body === "string" && body.trim()) return body.trim().slice(0, 400);
  if (!body || typeof body !== "object") return fallback;

  const record = body as Record<string, unknown>;
  const candidates = [record.error, record.message, record.msg, record.details, record.hint];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    if (candidate && typeof candidate === "object") {
      const nested = (candidate as { message?: unknown; msg?: unknown }).message
        ?? (candidate as { msg?: unknown }).msg;
      if (typeof nested === "string" && nested.trim()) return nested.trim();
    }
  }
  return fallback;
}

export interface CreateUserPayload {
  email: string;
  password: string;
  full_name: string;
  role: "super_admin" | "admin" | "member";
  phone?: string;
  address?: string;
}

export interface CreateUserResponse {
  id?: string;
  email?: string;
  message?: string;
  error?: string;
}

export interface DeleteUserResponse {
  user_id?: string;
  message?: string;
  error?: string;
}

/** Call the create-user Edge Function. Requires Super Admin session. */
export async function createUser(
  token: string,
  payload: CreateUserPayload
): Promise<{ data?: CreateUserResponse; error?: string }> {
  const url = `${supabaseUrl}/functions/v1/create-user`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const json = (await res.json().catch(() => ({}))) as CreateUserResponse & { error?: string };
  if (!res.ok) {
    return { error: json.error ?? `HTTP ${res.status}` };
  }
  return { data: json };
}

/** Call the set-user-password Edge Function. Requires Super Admin session. */
export async function setUserPassword(
  token: string,
  userId: string,
  password: string
): Promise<{ error?: string }> {
  const url = `${supabaseUrl}/functions/v1/set-user-password`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(supabaseAnonKey ? { apikey: supabaseAnonKey } : {}),
    },
    body: JSON.stringify({ user_id: userId, password }),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
  if (!res.ok) {
    return { error: readFunctionError(json, res.status).replace(/^Erreur lors de la suppression/, "Erreur") };
  }
  if (json?.error) return { error: json.error };
  return {};
}

/** Always the public site. A local admin session must not put localhost in the email. */
export const PASSWORD_RESET_REDIRECT = "https://beta-remess.pro/auth/reinitialiser";

/** Send the REMESS password-recovery email. Requires Super Admin session. */
export async function sendPasswordResetEmail(
  token: string,
  userId: string,
  redirectTo: string = PASSWORD_RESET_REDIRECT
): Promise<{ error?: string }> {
  const url = `${supabaseUrl}/functions/v1/send-password-reset`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(supabaseAnonKey ? { apikey: supabaseAnonKey } : {}),
    },
    body: JSON.stringify({ user_id: userId, redirect_to: redirectTo }),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    return { error: readFunctionError(json, res.status).replace(/^Erreur lors de la suppression/, "Erreur") };
  }
  if (json?.error) return { error: json.error };
  return {};
}

/** Call the delete-user Edge Function. Requires Super Admin session. */
export async function deleteUser(
  token: string,
  userId: string
): Promise<{ data?: DeleteUserResponse; error?: string }> {
  const url = `${supabaseUrl}/functions/v1/delete-user`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(supabaseAnonKey ? { apikey: supabaseAnonKey } : {}),
    },
    body: JSON.stringify({ user_id: userId }),
  });
  const json = (await res.json().catch(() => ({}))) as DeleteUserResponse & { error?: string };
  if (!res.ok) {
    return { error: readFunctionError(json, res.status) };
  }
  const embedded = readFunctionError(json, res.status);
  if (json && typeof json === "object" && "error" in json && json.error) {
    return { error: embedded };
  }
  return { data: json };
}
