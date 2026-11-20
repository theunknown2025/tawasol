import { useCallback, useEffect, useState } from "react";
import { Copy, Image, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const BUCKET = "platform-media";

interface MediaFile {
  name: string;
  path: string;
  url: string;
  updatedAt: string | null;
}

export default function MediaManagerPage() {
  const [files, setFiles] = useState<MediaFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: listError } = await supabase.storage.from(BUCKET).list("library", {
      limit: 200,
      sortBy: { column: "created_at", order: "desc" },
    });
    if (listError) {
      setError(listError.message);
      setFiles([]);
      setLoading(false);
      return;
    }
    const next = (data ?? [])
      .filter((item) => item.name && item.id)
      .map((item) => {
        const path = `library/${item.name}`;
        const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(path);
        return {
          name: item.name,
          path,
          url: pub.publicUrl,
          updatedAt: item.updated_at ?? item.created_at ?? null,
        };
      });
    setFiles(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const upload = async (list: FileList | null) => {
    const selected = Array.from(list ?? []);
    if (selected.length === 0) return;
    setUploading(true);
    try {
      for (const file of selected) {
        const safe = file.name.replace(/[^\w.\-()\s]/g, "_").slice(0, 140);
        const path = `library/${crypto.randomUUID()}_${safe}`;
        const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, {
          cacheControl: "3600",
          upsert: false,
        });
        if (upErr) throw upErr;
      }
      toast.success(selected.length > 1 ? "Fichiers ajoutés" : "Fichier ajouté");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Échec du téléversement");
    } finally {
      setUploading(false);
    }
  };

  const remove = async (path: string) => {
    const { error: delErr } = await supabase.storage.from(BUCKET).remove([path]);
    if (delErr) {
      toast.error(delErr.message);
      return;
    }
    toast.success("Fichier supprimé");
    await load();
  };

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Lien copié");
    } catch {
      toast.error("Impossible de copier le lien");
    }
  };

  return (
    <div className="p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-amber-500/10">
            <Image className="text-amber-600" size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Media Manager</h1>
            <p className="text-sm text-muted-foreground">
              Téléversez des images et fichiers, puis copiez leur lien.
            </p>
          </div>
        </div>
        <label className="inline-flex">
          <Input
            type="file"
            multiple
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              void upload(e.target.files);
              e.target.value = "";
            }}
          />
          <span className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground cursor-pointer">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Ajouter des médias
          </span>
        </label>
      </div>

      {loading ? (
        <p className="text-muted-foreground">Chargement des médias…</p>
      ) : error ? (
        <div className="rounded-2xl border border-border bg-card p-6 space-y-3">
          <p className="text-destructive">{error}</p>
          <p className="text-sm text-muted-foreground">
            Le dossier médias n&apos;est pas encore disponible. Appliquez la migration de base de
            données, puis réessayez.
          </p>
          <Button type="button" variant="outline" onClick={() => void load()}>
            Réessayer
          </Button>
        </div>
      ) : files.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-8 text-muted-foreground">
          Aucun média pour le moment. Ajoutez une image ou un fichier.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {files.map((file) => {
            const isImage = /\.(png|jpe?g|gif|webp|svg)$/i.test(file.name);
            return (
              <div key={file.path} className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
                {isImage ? (
                  <img src={file.url} alt="" className="h-40 w-full object-cover bg-muted" />
                ) : (
                  <div className="h-40 flex items-center justify-center bg-muted text-muted-foreground">
                    <Image size={28} />
                  </div>
                )}
                <div className="p-3 space-y-2">
                  <p className="text-sm font-medium truncate" title={file.name}>
                    {file.name.replace(/^[0-9a-f-]{36}_/i, "")}
                  </p>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => void copyUrl(file.url)}>
                      <Copy className="h-3.5 w-3.5 mr-1" />
                      Copier le lien
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => void remove(file.path)}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
