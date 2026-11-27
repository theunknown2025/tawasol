/// <reference types="vite/client" />

declare module "*?worker&url" {
  const workerUrl: string;
  export default workerUrl;
}

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  /** Page d’accueil Remess (lien depuis le portail admin) */
  readonly VITE_REMESS_HOME_URL?: string;
  /** URL externe Survey — AI (optionnel) */
  readonly VITE_SURVEY_AI_URL?: string;
  /** OpenAI — local Vite proxy only. Production uses the openai-chat edge function. */
  readonly VITE_OPENAI_API_KEY?: string;
  /** Google Analytics 4 Measurement ID (G-XXXXXXXXXX) */
  readonly VITE_GA_MEASUREMENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
