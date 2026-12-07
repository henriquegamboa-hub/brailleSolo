import type { BrailleTable } from "../types";
import { igel } from "./igel";

/**
 * REGISTRE DES TABLES BRAILLE
 *
 * Pour ajouter un système :
 * 1. Créez `src/lib/braille/tables/<nom>.ts` qui exporte une `BrailleTable`
 *    (même forme qu'Igel : `entries`, `byChar`, `byMask`).
 * 2. Importez-le ici et ajoutez-le à `TABLES`.
 *
 * L'écran d'options liste ce tableau tel quel — aucun autre branchement UI.
 */
export const TABLES: readonly BrailleTable[] = [igel];

export const DEFAULT_TABLE_ID = igel.id;

export function getTable(id: string): BrailleTable {
  return TABLES.find((table) => table.id === id) ?? TABLES[0]!;
}