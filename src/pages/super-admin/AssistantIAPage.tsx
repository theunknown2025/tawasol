import { useState } from "react";
import { Bot, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export default function AssistantIAPage() {
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    const key = (import.meta.env.VITE_OPENAI_API_KEY ?? "").toString().trim();
    if (!key) {
      setError(
        "L'assistant est activé, mais la clé OpenAI est absente. Ajoutez VITE_OPENAI_API_KEY dans .env.local puis redémarrez l'application."
      );
      return;
    }

    const nextTurns: ChatTurn[] = [...turns, { role: "user", content: text }];
    setTurns(nextTurns);
    setInput("");
    setError(null);
    setSending(true);
    try {
      const res = await fetch(OPENAI_CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content:
                "Tu es l'assistant de la plateforme Tawasol / REMESS. Tu aides les équipes sur les projets, la communication, le suivi des activités et la rédaction. Réponds en français, de façon concrète et concise.",
            },
            ...nextTurns.map((t) => ({ role: t.role, content: t.content })),
          ],
        }),
      });
      const json = (await res.json()) as {
        error?: { message?: string };
        choices?: { message?: { content?: string } }[];
      };
      if (!res.ok) {
        throw new Error(json.error?.message || "L'assistant n'a pas pu répondre.");
      }
      const answer = json.choices?.[0]?.message?.content?.trim() || "Réponse vide.";
      setTurns((prev) => [...prev, { role: "assistant", content: answer }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur de l'assistant");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="p-8 flex flex-col min-h-[calc(100vh-2rem)]">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 rounded-xl bg-amber-500/10">
          <Bot className="text-amber-600" size={24} />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Assistant IA</h1>
          <p className="text-sm text-muted-foreground">
            Posez une question sur un projet, une activité ou un texte à rédiger.
          </p>
        </div>
      </div>

      <div className="flex-1 rounded-2xl border border-border bg-card shadow-sm flex flex-col min-h-[420px]">
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {turns.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              L&apos;assistant est disponible. Écrivez votre demande ci-dessous.
            </p>
          ) : (
            turns.map((turn, i) => (
              <div
                key={i}
                className={
                  turn.role === "user"
                    ? "ml-8 rounded-xl bg-primary text-primary-foreground px-3 py-2 text-sm"
                    : "mr-8 rounded-xl bg-muted px-3 py-2 text-sm whitespace-pre-wrap"
                }
              >
                {turn.content}
              </div>
            ))
          )}
          {sending && <p className="text-sm text-muted-foreground">Rédaction de la réponse…</p>}
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <div className="border-t border-border p-3 flex gap-2 items-end">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Votre message…"
            rows={2}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <Button type="button" onClick={() => void send()} disabled={sending || !input.trim()}>
            <Send size={16} />
          </Button>
        </div>
      </div>
    </div>
  );
}
