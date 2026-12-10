/**
 * Offensive name filter, shared by the browser and the server. Names are at most six
 * letters, numbers and spaces, so the lists only need short words.
 *
 * Before matching, a name is lower-cased, its spaces are removed and digits that
 * look like letters are read as those letters ("5h1t" is "shit"). A letter typed
 * several times matches once ("fuuuck"), but a double letter in a listed word must
 * still be doubled ("as" is not "ass").
 *
 * The filter cannot catch everything; offensive names that get through are removed
 * by hand with `npm run db:remove-player`.
 */

/** Blocked anywhere in a name. Only roots that do not occur inside ordinary words. */
const BLOCKED_ANYWHERE = [
  "fuck",
  "fuk",
  "fck",
  "fuq",
  "cunt",
  "kunt",
  "shit",
  "nigg",
  "fagg",
  "fagot",
  "kike",
  "tranny",
  "retard",
  "whore",
  "twat",
  "bitch",
  "slut",
  "penis",
  "pussy",
  "dildo",
  "porn",
  "rapist",
  "hitler",
  "kkk",
  "jizz",
  "boob",
  "piss",
  "cock",
  "molest",
  "paedo",
];

/** Blocked only as the whole name, because they hide inside ordinary words. */
const BLOCKED_WHOLE = [
  "ass",
  "asses",
  "arse",
  "anal",
  "anus",
  "cum",
  "dick",
  "dicks",
  "tit",
  "tits",
  "titty",
  "sex",
  "sexy",
  "rape",
  "raped",
  "raping",
  "fag",
  "fags",
  "nazi",
  "nazis",
  "heil",
  "spic",
  "spics",
  "chink",
  "coon",
  "coons",
  "gook",
  "wog",
  "paki",
  "pakis",
  "dyke",
  "homo",
  "negro",
  "jew",
  "wank",
  "wanks",
  "wanker",
  "pedo",
  "pedos",
];

/** Blocked anywhere in the name as typed, before digits are read as letters. */
const BLOCKED_NUMBERS = ["1488"];

const DIGIT_LETTERS: Record<string, string> = {
  "0": "o",
  "3": "e",
  "4": "a",
  "5": "s",
  "6": "g",
  "7": "t",
  "8": "b",
  "9": "g",
};

/** "ass" becomes a+s{2,}: each run of one letter may be typed longer, not shorter. */
function pattern(word: string, whole: boolean): RegExp {
  const runs = word.match(/(.)\1*/g) ?? [];
  const body = runs
    .map((run) => (run.length === 1 ? `${run}+` : `${run[0]}{${run.length},}`))
    .join("");
  return new RegExp(whole ? `^${body}$` : body);
}

const PATTERNS = [
  ...BLOCKED_ANYWHERE.map((word) => pattern(word, false)),
  ...BLOCKED_WHOLE.map((word) => pattern(word, true)),
];

/** The ways a name can be read: "1" may stand for i or for l. */
function readings(name: string): string[] {
  const compact = name.toLowerCase().replace(/\s+/g, "");
  const letters = compact.replace(/[02-9]/g, (digit) => DIGIT_LETTERS[digit] ?? digit);
  return [letters.replace(/1/g, "i"), letters.replace(/1/g, "l")];
}

/** False if the name contains a blocked word. Expects a name that passed the format rules. */
export function isNameAllowed(name: string): boolean {
  const compact = name.replace(/\s+/g, "");
  if (BLOCKED_NUMBERS.some((number) => compact.includes(number))) return false;
  return !readings(name).some((reading) =>
    PATTERNS.some((blocked) => blocked.test(reading)),
  );
}
