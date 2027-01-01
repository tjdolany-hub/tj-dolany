import { calcAge } from "@/lib/utils";
import type { Database } from "@/types/database";

type PlayerRow = Database["public"]["Tables"]["players"]["Row"];

/** Player as sent to visitors' browsers: age only, never the full birth date or import aliases. */
export type PublicPlayer = Omit<PlayerRow, "birth_date" | "aliases"> & { age: number | null };

export function toPublicPlayer({ birth_date, aliases: _aliases, ...player }: PlayerRow): PublicPlayer {
  return { ...player, age: birth_date ? calcAge(birth_date) : null };
}
