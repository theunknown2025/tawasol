import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const FALLBACK = [
  "Chef de projet",
  "Développeur",
  "Designer",
  "Commercial",
  "Support",
  "Chargé(e) de projet",
  "Responsable financier",
  "Chargé(e) de communication",
];

export function PositionField({
  id = "position",
  value,
  onChange,
  extraOptions = [],
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  extraOptions?: string[];
}) {
  const [catalog, setCatalog] = useState<string[]>(FALLBACK);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void supabase
      .from("staff_functions")
      .select("name")
      .order("name")
      .then(({ data, error }) => {
        if (cancelled || error || !data) return;
        const names = data.map((row) => String(row.name)).filter(Boolean);
        if (names.length > 0) setCatalog(names);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const options = useMemo(() => {
    const all = [...catalog, ...extraOptions, value].map((v) => v.trim()).filter(Boolean);
    return [...new Set(all)];
  }, [catalog, extraOptions, value]);

  const addFunction = async () => {
    const name = draft.trim();
    if (!name) return;
    setSaving(true);
    const { error } = await supabase.from("staff_functions").insert({ name });
    setSaving(false);
    if (error && !/duplicate|unique/i.test(error.message)) {
      toast.error(error.message);
      return;
    }
    setCatalog((prev) => (prev.some((p) => p.toLowerCase() === name.toLowerCase()) ? prev : [...prev, name].sort()));
    onChange(name);
    setDraft("");
    setCreating(false);
    toast.success("Fonction ajoutée");
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Fonction / profil</Label>
      <Select
        value={value || "_"}
        onValueChange={(v) => {
          if (v === "__new__") {
            setCreating(true);
            return;
          }
          onChange(v === "_" ? "" : v);
        }}
      >
        <SelectTrigger id={id}>
          <SelectValue placeholder="Sélectionner ou créer" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="_">Sélectionner</SelectItem>
          {options.map((pos) => (
            <SelectItem key={pos} value={pos}>
              {pos}
            </SelectItem>
          ))}
          <SelectItem value="__new__">+ Nouvelle fonction</SelectItem>
        </SelectContent>
      </Select>
      {creating && (
        <div className="flex gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Nom de la fonction"
          />
          <Button type="button" variant="outline" disabled={saving || !draft.trim()} onClick={() => void addFunction()}>
            {saving ? "…" : "Ajouter"}
          </Button>
        </div>
      )}
    </div>
  );
}
