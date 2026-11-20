import { useRef, useState } from "react";
import { Languages, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  appendDescriptionTranslation,
  requestDescriptionAi,
  type DescriptionAiAction,
} from "@/lib/descriptionAi";

type Props = {
  value: string;
  onChange: (next: string) => void;
};

const ACTION_COPY: Record<
  DescriptionAiAction,
  { title: string; hint: string; replaces: boolean }
> = {
  ameliorer: {
    title: "Améliorer la description",
    hint: "Cette version enrichie remplacera le texte actuel si vous l'approuvez.",
    replaces: true,
  },
  rectifier: {
    title: "Rectifier la description",
    hint: "Seules l'orthographe et la grammaire françaises sont corrigées. Le texte sera remplacé si vous l'approuvez.",
    replaces: true,
  },
  "traduire-ar": {
    title: "Traduire en arabe",
    hint: "La traduction sera ajoutée à la fin de la description si vous l'approuvez.",
    replaces: false,
  },
  "traduire-fr": {
    title: "Traduire en français",
    hint: "La traduction sera ajoutée à la fin de la description si vous l'approuvez.",
    replaces: false,
  },
};

export function AiDescriptionAssist({ value, onChange }: Props) {
  const requestId = useRef(0);
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState<DescriptionAiAction | null>(null);
  const [loading, setLoading] = useState(false);
  const [proposal, setProposal] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const copy = action ? ACTION_COPY[action] : null;
  const isArabic = action === "traduire-ar";

  const close = () => {
    requestId.current += 1;
    setOpen(false);
    setLoading(false);
  };

  const run = (next: DescriptionAiAction) => {
    window.setTimeout(() => start(next), 0);
  };

  const start = (next: DescriptionAiAction) => {
    const id = ++requestId.current;
    setAction(next);
    setProposal(null);
    setError(null);
    setOpen(true);

    const source = value.trim();
    if (!source) {
      setLoading(false);
      setError("Écrivez d'abord une description.");
      return;
    }

    setLoading(true);
    void requestDescriptionAi(source, next)
      .then((text) => {
        if (id !== requestId.current) return;
        setProposal(text);
      })
      .catch((e: unknown) => {
        if (id !== requestId.current) return;
        setError(e instanceof Error ? e.message : "Erreur de l'assistant");
      })
      .finally(() => {
        if (id !== requestId.current) return;
        setLoading(false);
      });
  };

  const approve = () => {
    if (!action || !proposal) return;
    if (action === "ameliorer" || action === "rectifier") {
      onChange(proposal);
    } else {
      onChange(appendDescriptionTranslation(value, proposal, action === "traduire-ar" ? "ar" : "fr"));
    }
    close();
  };

  return (
    <>
      <div className="flex items-center gap-0.5">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-violet-600 hover:bg-violet-500/10 hover:text-violet-700"
              aria-label="Améliorer ou rectifier avec l'IA"
              title="Améliorer ou rectifier avec l'IA"
            >
              <Sparkles className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onSelect={() => run("ameliorer")}>Améliorer</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => run("rectifier")}>Rectifier</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-violet-600 hover:bg-violet-500/10 hover:text-violet-700"
              aria-label="Traduire la description avec l'IA"
              title="Traduire avec l'IA"
            >
              <Languages className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onSelect={() => run("traduire-ar")}>Arabe</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => run("traduire-fr")}>Français</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{copy?.title ?? "Assistant"}</DialogTitle>
            <DialogDescription>{copy?.hint}</DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Rédaction en cours…
            </div>
          ) : error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : proposal ? (
            <div className={copy?.replaces ? "grid gap-3 sm:grid-cols-2" : "space-y-2"}>
              {copy?.replaces ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Texte actuel</p>
                  <div className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-md border bg-muted/40 p-3 text-sm">
                    {value.trim() || "—"}
                  </div>
                </div>
              ) : null}
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">
                  {copy?.replaces ? "Proposition" : "Texte à ajouter"}
                </p>
                <div
                  dir={isArabic ? "rtl" : "ltr"}
                  className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-md border p-3 text-sm"
                >
                  {proposal}
                </div>
              </div>
            </div>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={close}>
              Refuser
            </Button>
            <Button type="button" onClick={approve} disabled={loading || !proposal}>
              Approuver
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
