import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const BRAND = "#0B6E4F";

function optionalEnv(name: string): string | undefined {
  const value = Deno.env.get(name)?.trim();
  return value || undefined;
}

function requireEnv(name: string): string {
  const value = optionalEnv(name);
  if (!value) throw new Error(`${name} manquant dans les secrets Edge Function`);
  return value;
}

function getUserIdFromJwt(token: string): string | null {
  try {
    const raw = token.replace(/^Bearer\s+/i, "").split(".")[1];
    if (!raw) return null;
    const padded = raw.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (raw.length % 4)) % 4);
    const payload = JSON.parse(atob(padded));
    return typeof payload?.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const PRODUCTION_SITE = "https://beta-remess.pro";

function siteBase(): string {
  const configured = optionalEnv("PUBLIC_SITE_URL") ?? "";
  try {
    const url = new URL(configured);
    const host = url.hostname.toLowerCase();
    const local = host === "localhost" || host === "127.0.0.1";
    if (url.protocol === "https:" && !local) return url.origin;
  } catch {
    /* The secret is missing or not a public https URL. */
  }
  return PRODUCTION_SITE;
}

function safeRedirect(raw: unknown): string {
  const fallback = `${siteBase()}/auth/reinitialiser`;
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  try {
    const url = new URL(raw.trim());
    const host = url.hostname.toLowerCase();
    const local = host === "localhost" || host === "127.0.0.1";
    if (url.protocol !== "https:" || local) return fallback;
    if (url.origin !== siteBase()) return fallback;
    if (!url.pathname.replace(/\/$/, "").endsWith("/auth/reinitialiser")) return fallback;
    return `${url.origin}/auth/reinitialiser`;
  } catch {
    return fallback;
  }
}

function buildEmail(params: { name: string; link: string; logoUrl: string | null }): { subject: string; text: string; html: string } {
  const name = params.name.trim() || "membre REMESS";
  const safeName = escapeHtml(name);
  const safeLink = escapeHtml(params.link);
  const subject = "REMESS — Réinitialisation du mot de passe | إعادة تعيين كلمة المرور";
  const text = [
    `Bonjour ${name},`,
    "",
    "Une demande de réinitialisation du mot de passe a été enregistrée pour votre compte sur l'espace REMESS, le Réseau Marocain de l'entrepreneuriat social et solidaire.",
    "",
    "Pour choisir un nouveau mot de passe, ouvrez ce lien personnel et temporaire :",
    params.link,
    "",
    "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe actuel ne sera pas modifié.",
    "",
    "Cordialement,",
    "L'équipe REMESS",
    "",
    "—",
    "",
    `مرحباً ${name}،`,
    "",
    "تم تسجيل طلب لإعادة تعيين كلمة المرور الخاصة بحسابكم على فضاء ريميس، الشبكة المغربية للمقاولة الاجتماعية والتضامنية.",
    "",
    "لاختيار كلمة مرور جديدة، افتحوا هذا الرابط الشخصي والمؤقت:",
    params.link,
    "",
    "إذا لم يصدر هذا الطلب عنكم، تجاهلوا هذه الرسالة: لن تتغير كلمة المرور الحالية.",
    "",
    "مع خالص التقدير،",
    "فريق ريميس",
  ].join("\n");

  const logo = params.logoUrl
    ? `<img src="${escapeHtml(params.logoUrl)}" alt="REMESS" width="148" style="display:block;margin:0 auto 12px;max-width:148px;height:auto;border:0" />`
    : `<p style="margin:0 0 8px;font-size:28px;line-height:1;font-weight:700;letter-spacing:0.04em;color:${BRAND}">REMESS</p>`;

  const button = (label: string) =>
    `<a href="${safeLink}" style="display:inline-block;background:${BRAND};color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;line-height:1;padding:14px 22px;border-radius:10px">${label}</a>`;

  const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;background:#f4f1ea">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">
    Réinitialisez votre mot de passe REMESS. أعيدوا تعيين كلمة المرور الخاصة بكم على ريميس.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ea;padding:24px 12px">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e7e1d6">
          <tr>
            <td style="background:${BRAND};height:8px;font-size:0;line-height:0">&nbsp;</td>
          </tr>
          <tr>
            <td align="center" style="padding:28px 32px 8px;font-family:Georgia,'Times New Roman',serif">
              ${logo}
              <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.45;color:#3f3a34">
                Réseau Marocain de l'entrepreneuriat social et solidaire
              </p>
              <p dir="rtl" lang="ar" style="margin:6px 0 0;font-family:Tahoma,Arial,sans-serif;font-size:13px;line-height:1.7;color:#3f3a34">
                الشبكة المغربية للمقاولة الاجتماعية والتضامنية
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 0">
              <div style="height:1px;background:#e7e1d6;font-size:0;line-height:0">&nbsp;</div>
            </td>
          </tr>
          <tr>
            <td dir="ltr" lang="fr" style="padding:24px 32px 8px;font-family:Arial,Helvetica,sans-serif;color:#1c1917;font-size:15px;line-height:1.6">
              <p style="margin:0 0 12px">Bonjour ${safeName},</p>
              <p style="margin:0 0 12px">Une demande de réinitialisation du mot de passe a été enregistrée pour votre compte sur l'espace REMESS.</p>
              <p style="margin:0 0 20px">Ce lien est personnel et temporaire. Ne le transmettez à personne.</p>
              <p style="margin:0 0 20px">${button("Choisir un nouveau mot de passe")}</p>
              <p style="margin:0 0 12px;font-size:13px;color:#57534e">Si le bouton ne s'ouvre pas, copiez ce lien dans votre navigateur&nbsp;:</p>
              <p style="margin:0 0 16px;font-size:13px;word-break:break-all"><a href="${safeLink}" style="color:${BRAND}">${safeLink}</a></p>
              <p style="margin:0">Si vous n'êtes pas à l'origine de cette demande, ignorez ce message&nbsp;: votre mot de passe actuel ne sera pas modifié.</p>
              <p style="margin:16px 0 0">Cordialement,<br/>L'équipe REMESS</p>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px">
              <div style="height:1px;background:#e7e1d6;font-size:0;line-height:0">&nbsp;</div>
            </td>
          </tr>
          <tr>
            <td dir="rtl" lang="ar" style="padding:16px 32px 28px;font-family:Tahoma,Arial,sans-serif;color:#1c1917;font-size:15px;line-height:1.9;text-align:right">
              <p style="margin:0 0 12px">مرحباً ${safeName}،</p>
              <p style="margin:0 0 12px">تم تسجيل طلب لإعادة تعيين كلمة المرور الخاصة بحسابكم على فضاء ريميس.</p>
              <p style="margin:0 0 20px">هذا الرابط شخصي ومؤقت، ولا ينبغي مشاركته مع أي أحد.</p>
              <p style="margin:0 0 20px">${button("اختيار كلمة مرور جديدة")}</p>
              <p style="margin:0 0 12px;font-size:13px;color:#57534e">إذا لم يُفتح الزر، انسخوا هذا الرابط في المتصفح:</p>
              <p dir="ltr" style="margin:0 0 16px;font-size:13px;word-break:break-all;text-align:left"><a href="${safeLink}" style="color:${BRAND}">${safeLink}</a></p>
              <p style="margin:0">إذا لم يصدر هذا الطلب عنكم، تجاهلوا هذه الرسالة: لن تتغير كلمة المرور الحالية.</p>
              <p style="margin:16px 0 0">مع خالص التقدير،<br/>فريق ريميس</p>
            </td>
          </tr>
          <tr>
            <td style="background:#f7f4ee;padding:14px 32px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#78716c;text-align:center">
              REMESS · ريميس<br/>
              Message automatique concernant votre compte. Merci de ne pas répondre à cet e-mail.<br/>
              رسالة آلية بخصوص حسابكم. يرجى عدم الرد على هذا البريد.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

async function logoUrl(admin: ReturnType<typeof createClient>): Promise<string | null> {
  const { data } = await admin
    .from("lp_landing_header")
    .select("payload")
    .eq("id", "default")
    .maybeSingle();
  const payload = data?.payload;
  const raw = payload && typeof payload === "object" && "logoUrl" in payload
    ? String((payload as { logoUrl?: unknown }).logoUrl ?? "").trim()
    : "";
  if (!raw.startsWith("https://")) return null;
  return raw;
}

async function sendMail(to: string, mail: { subject: string; text: string; html: string }): Promise<void> {
  const host = requireEnv("SMTP_HOST");
  const port = Number.parseInt(optionalEnv("SMTP_PORT") ?? "587", 10);
  const user = requireEnv("SMTP_USER");
  const pass = optionalEnv("SMTP_PASS") ?? optionalEnv("SMTP_PASSWORD");
  if (!pass) throw new Error("SMTP_PASS (ou SMTP_PASSWORD) manquant");
  const fromEmail = optionalEnv("SMTP_FROM") ?? "noreply@beta-remess.pro";
  const fromName = optionalEnv("SMTP_FROM_NAME") ?? "REMESS";

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    requireTLS: port === 587,
  });

  await transporter.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  const callerId = authHeader ? getUserIdFromJwt(authHeader) : null;
  if (!callerId) return json({ error: "Unauthorized" }, 401);

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  const { data: caller } = await supabaseAdmin
    .from("profiles")
    .select("role")
    .eq("user_id", callerId)
    .maybeSingle();

  if (caller?.role !== "super_admin") {
    return json({ error: "Réservé au super admin" }, 403);
  }

  let body: { user_id?: string; redirect_to?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Corps de requête invalide" }, 400);
  }

  const userId = body.user_id?.trim() ?? "";
  if (!userId) return json({ error: "user_id requis" }, 400);

  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("email, full_name")
    .eq("user_id", userId)
    .maybeSingle();

  if (profileError) return json({ error: profileError.message }, 400);
  const email = profile?.email?.trim().toLowerCase() ?? "";
  if (!email) return json({ error: "Utilisateur introuvable" }, 404);

  const redirectTo = safeRedirect(body.redirect_to);
  const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
    type: "recovery",
    email,
    options: { redirectTo },
  });

  const actionLink = linkData?.properties?.action_link;
  if (linkError || !actionLink) {
    return json({ error: linkError?.message ?? "Impossible de préparer le lien de réinitialisation" }, 400);
  }

  try {
    const logo = await logoUrl(supabaseAdmin);
    await sendMail(email, buildEmail({
      name: profile?.full_name?.trim() || email,
      link: actionLink,
      logoUrl: logo,
    }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Envoi de l'e-mail impossible";
    return json({ error: message }, 502);
  }

  return json({ ok: true, email });
});
