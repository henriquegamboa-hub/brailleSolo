import { igel } from "./tables/igel";

/** Phrases pour le mode texte aléatoire. Chaque caractère doit exister dans Igel. */
export const SENTENCES: readonly string[] = [
  "Le braille à huit points sert à écrire sans ambiguïté.",
  "A Lyon, l'élève a obtenu 18/20 : un vrai succès !",
  "L'euro (€) a remplacé le franc en 2002.",
  '"Bonjour", dit-elle, "où est la sortie ?"',
  "Les chiffres 0 à 9 occupent chacun une cellule.",
  "L'été, à Biarritz, la mer est à 22 C.",
  "Ça va ? Oui, et toi, ça va aussi.",
  "L'oeuvre de Braille date de 1825, à Paris.",
  "Portez ce colis au 7, rue de l'Église.",
  "Noël arrive le 25/12, peu avant minuit.",
  "L'hôte a servi un goûter : thé, gâteau et oeufs.",
  "Aïe ! Le câble ne rentre pas dans la prise.",
  "M. Dupont habite à Aix-en-Provence (13).",
  "100 % des signes ont un motif unique.",
  'L\'aîné lit déjà "Le Petit Prince".',
  "Où êtes-vous ? Ici ; près du quai n. 4.",
  "L'élève écrit a, e, i, o, u, puis é, è et ê.",
  "Salaire annoncé : 2 450 €, avant impôts.",
  "C'est l'heure : 08:30, ne soyez pas en retard.",
  "L'accent circonflexe (ê, â, î, ô, û) se braille aussi.",
  "Prenez la gauche ; la porte est au fond.",
  "marie aime le chocolat et les fruits",
  "paul lit un livre dans le jardin",
  "la porte bleue est au fond du couloir",
  "le braille sert à écrire une phrase",
  "où est la sortie de la classe",
  "ça va et toi ça va aussi",
  "noël arrive peu avant minuit",
  "les élèves lisent déjà à voix haute",
];

for (const sentence of SENTENCES) {
  for (const ch of sentence) {
    if (!igel.byChar.has(ch)) {
      const cp = ch.codePointAt(0) ?? 0;
      throw new Error(
        `Corpus incompatible avec Igel : ${JSON.stringify(ch)} U+${cp.toString(16)} dans « ${sentence} »`,
      );
    }
  }
}
