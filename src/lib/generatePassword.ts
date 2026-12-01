const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

/** Mot de passe lisible, sans caractères ambigus (0/O, 1/l). */
export function generatePassword(length = 12): string {
  const size = Math.max(8, length);
  const bytes = new Uint32Array(size);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (n) => ALPHABET[n % ALPHABET.length]).join("");
}
