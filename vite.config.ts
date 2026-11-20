import { defineConfig, loadEnv, type Connect, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

const OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";

function readRequestBody(req: Connect.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > 100_000) {
        reject(new Error("Requête trop volumineuse."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

/** Same-origin proxy so the browser is not blocked by OpenAI CORS. */
function openaiChatProxy(apiKey: string): Plugin {
  const handler: Connect.NextHandleFunction = async (req, res) => {
    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      res.end();
      return;
    }
    if (req.method !== "POST") {
      res.statusCode = 405;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: { message: "Méthode non autorisée." } }));
      return;
    }
    if (!apiKey) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          error: {
            message:
              "Clé OpenAI manquante. Ajoutez VITE_OPENAI_API_KEY dans .env.local puis redémarrez l'application.",
          },
        })
      );
      return;
    }

    try {
      const raw = await readRequestBody(req);
      const body = JSON.parse(raw) as {
        temperature?: number;
        messages?: unknown;
        max_tokens?: number;
        response_format?: unknown;
      };
      const maxTokens =
        typeof body.max_tokens === "number" && body.max_tokens > 0
          ? Math.min(body.max_tokens, 4000)
          : undefined;
      const upstream = await fetch(OPENAI_CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: body.temperature ?? 0.3,
          messages: body.messages,
          ...(maxTokens ? { max_tokens: maxTokens } : {}),
          ...(body.response_format ? { response_format: body.response_format } : {}),
        }),
      });
      const text = await upstream.text();
      if (upstream.status === 401) {
        res.statusCode = 401;
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            error: {
              message:
                "La clé OpenAI dans .env.local est refusée. Remplacez VITE_OPENAI_API_KEY par une clé valide, puis redémarrez l'application.",
            },
          })
        );
        return;
      }
      res.statusCode = upstream.status;
      res.setHeader("Content-Type", "application/json");
      res.end(text);
    } catch (error) {
      res.statusCode = 502;
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          error: {
            message: error instanceof Error ? error.message : "Impossible de joindre OpenAI.",
          },
        })
      );
    }
  };

  return {
    name: "openai-chat-proxy",
    configureServer(server) {
      server.middlewares.use("/api/openai/chat", handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use("/api/openai/chat", handler);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const openaiKey = (env.VITE_OPENAI_API_KEY ?? "").trim();
  return {
    envDir: ".",
    envPrefix: "VITE_",
    server: {
      host: "::",
      port: 8080,
      hmr: {
        overlay: false,
      },
    },
    plugins: [openaiChatProxy(openaiKey), react(), mode === "development" && componentTagger()].filter(
      Boolean
    ),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
        dompurify: path.resolve(__dirname, "node_modules/dompurify/dist/purify.es.mjs"),
      },
    },
    optimizeDeps: {
      include: ["dompurify", "@maplibre/maplibre-gl-leaflet"],
      // MapLibre v6 worker breaks under Vite pre-bundling — keep it external.
      exclude: ["maplibre-gl"],
    },
  };
});
