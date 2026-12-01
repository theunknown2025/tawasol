import * as XLSX from "xlsx";
import type { UserRole } from "@/lib/supabase";

export type UserImportRow = {
  line: number;
  full_name: string;
  email: string;
  role: UserRole | null;
  phone: string;
  error: string | null;
};

function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .replace(/\u00a0/g, " ")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

function cellText(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "number" && Number.isFinite(value)) {
    return Number.isInteger(value) ? String(value) : String(value);
  }
  return String(value).replace(/\u00a0/g, " ").trim();
}

export function parseUserRole(raw: string): UserRole | null {
  const value = normalizeHeader(raw);
  if (value === "super admin" || value === "superadmin") return "super_admin";
  if (value === "admin") return "admin";
  if (value === "membre" || value === "member") return "member";
  return null;
}

function headerKind(header: string): "name" | "email" | "role" | "phone" | null {
  if (["nom complet", "nom", "full name", "fullname", "name"].includes(header)) return "name";
  if (["email", "e mail", "mail", "courriel"].includes(header)) return "email";
  if (["role", "roles"].includes(header)) return "role";
  if (["tel", "telephone", "phone", "mobile"].includes(header)) return "phone";
  return null;
}

export function parseUserExcel(buffer: ArrayBuffer): UserImportRow[] {
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error("Le fichier Excel ne contient aucune feuille.");

  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {
    header: 1,
    defval: "",
    raw: true,
  }) as unknown[][];

  if (!matrix.length) throw new Error("La feuille Excel est vide.");

  let headerRowIndex = -1;
  const columns: Partial<Record<"name" | "email" | "role" | "phone", number>> = {};
  for (let i = 0; i < Math.min(matrix.length, 15); i++) {
    const cells = (matrix[i] ?? []).map(normalizeHeader);
    if (!cells.some((cell) => cell.length > 0)) continue;
    const found: typeof columns = {};
    cells.forEach((cell, index) => {
      const kind = headerKind(cell);
      if (kind && found[kind] == null) found[kind] = index;
    });
    if (found.name != null && found.email != null && found.role != null) {
      headerRowIndex = i;
      Object.assign(columns, found);
      break;
    }
  }

  if (headerRowIndex < 0) {
    throw new Error(
      "En-têtes introuvables. La première ligne doit contenir : Nom complet, Email, Rôle, Tél."
    );
  }

  const rows: UserImportRow[] = [];
  for (let i = headerRowIndex + 1; i < matrix.length; i++) {
    const line = matrix[i] ?? [];
    const fullName = cellText(line[columns.name!]);
    const email = cellText(line[columns.email!]).toLowerCase();
    const roleRaw = cellText(line[columns.role!]);
    const phone = columns.phone == null ? "" : cellText(line[columns.phone]);
    if (!fullName && !email && !roleRaw && !phone) continue;

    let error: string | null = null;
    const role = parseUserRole(roleRaw);
    if (!fullName) error = "Nom complet manquant";
    else if (!email || !email.includes("@")) error = "Email invalide";
    else if (!role) error = `Rôle invalide « ${roleRaw || "—"} ». Utilisez super admin, admin ou membre.`;

    rows.push({
      line: i + 1,
      full_name: fullName,
      email,
      role,
      phone,
      error,
    });
  }

  if (rows.length === 0) throw new Error("Aucune ligne d'utilisateur à importer.");
  return rows;
}

export function downloadUserImportTemplate() {
  const sheet = XLSX.utils.aoa_to_sheet([
    ["Nom complet", "Email", "Rôle", "Tél"],
    ["Jean Dupont", "jean.dupont@example.com", "membre", "+212600000000"],
    ["Sara Alaoui", "sara.alaoui@example.com", "admin", ""],
  ]);
  sheet["!cols"] = [{ wch: 24 }, { wch: 32 }, { wch: 16 }, { wch: 18 }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Utilisateurs");
  XLSX.writeFile(book, "modele-utilisateurs.xlsx");
}

export function downloadCreatedCredentials(
  rows: Array<{ full_name: string; email: string; role: string; phone: string; password: string }>
) {
  const sheet = XLSX.utils.json_to_sheet(
    rows.map((row) => ({
      "Nom complet": row.full_name,
      Email: row.email,
      Rôle: row.role,
      Tél: row.phone,
      "Mot de passe": row.password,
    }))
  );
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Mots de passe");
  XLSX.writeFile(book, "mots-de-passe-utilisateurs.xlsx");
}
