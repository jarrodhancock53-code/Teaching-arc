/**
 * Scripture reference parser. References only: this app never stores or
 * shows Bible text (spec rule 7).
 */

const BOOKS: [string, string[]][] = [
  ["Genesis", ["gen", "ge", "gn"]],
  ["Exodus", ["exod", "exo", "ex"]],
  ["Leviticus", ["lev", "le", "lv"]],
  ["Numbers", ["num", "nu", "nm"]],
  ["Deuteronomy", ["deut", "dt", "de"]],
  ["Joshua", ["josh", "jos"]],
  ["Judges", ["judg", "jdg", "jg"]],
  ["Ruth", ["ru"]],
  ["1 Samuel", ["1 sam", "1sam", "1 sa", "1sa", "i samuel", "first samuel"]],
  ["2 Samuel", ["2 sam", "2sam", "2 sa", "2sa", "ii samuel", "second samuel"]],
  ["1 Kings", ["1 kgs", "1kgs", "1 ki", "1ki", "i kings", "first kings"]],
  ["2 Kings", ["2 kgs", "2kgs", "2 ki", "2ki", "ii kings", "second kings"]],
  ["1 Chronicles", ["1 chron", "1 chr", "1chr", "1 ch", "i chronicles"]],
  ["2 Chronicles", ["2 chron", "2 chr", "2chr", "2 ch", "ii chronicles"]],
  ["Ezra", ["ezr"]],
  ["Nehemiah", ["neh", "ne"]],
  ["Esther", ["esth", "est"]],
  ["Job", ["jb"]],
  ["Psalms", ["psalm", "ps", "psa", "pss"]],
  ["Proverbs", ["prov", "pr", "prv"]],
  ["Ecclesiastes", ["eccles", "eccl", "ecc", "ec"]],
  ["Song of Solomon", ["song of songs", "song", "sos", "ss"]],
  ["Isaiah", ["isa", "is"]],
  ["Jeremiah", ["jer", "je"]],
  ["Lamentations", ["lam", "la"]],
  ["Ezekiel", ["ezek", "eze", "ezk"]],
  ["Daniel", ["dan", "da", "dn"]],
  ["Hosea", ["hos", "ho"]],
  ["Joel", ["jl"]],
  ["Amos", ["am"]],
  ["Obadiah", ["obad", "ob"]],
  ["Jonah", ["jon", "jnh"]],
  ["Micah", ["mic", "mc"]],
  ["Nahum", ["nah", "na"]],
  ["Habakkuk", ["hab", "hb"]],
  ["Zephaniah", ["zeph", "zep", "zp"]],
  ["Haggai", ["hag", "hg"]],
  ["Zechariah", ["zech", "zec", "zc"]],
  ["Malachi", ["mal", "ml"]],
  ["Matthew", ["matt", "mt"]],
  ["Mark", ["mrk", "mk", "mr"]],
  ["Luke", ["luk", "lk"]],
  ["John", ["joh", "jn", "jhn"]],
  ["Acts", ["act", "ac"]],
  ["Romans", ["rom", "ro", "rm"]],
  ["1 Corinthians", ["1 cor", "1cor", "1 co", "1co", "i corinthians", "first corinthians"]],
  ["2 Corinthians", ["2 cor", "2cor", "2 co", "2co", "ii corinthians", "second corinthians"]],
  ["Galatians", ["gal", "ga"]],
  ["Ephesians", ["eph", "ep"]],
  ["Philippians", ["phil", "php", "pp"]],
  ["Colossians", ["col", "co"]],
  ["1 Thessalonians", ["1 thess", "1 thes", "1thess", "1 th", "1th", "i thessalonians"]],
  ["2 Thessalonians", ["2 thess", "2 thes", "2thess", "2 th", "2th", "ii thessalonians"]],
  ["1 Timothy", ["1 tim", "1tim", "1 ti", "1ti", "i timothy"]],
  ["2 Timothy", ["2 tim", "2tim", "2 ti", "2ti", "ii timothy"]],
  ["Titus", ["tit", "ti"]],
  ["Philemon", ["philem", "phm", "pm"]],
  ["Hebrews", ["heb", "he"]],
  ["James", ["jas", "jm"]],
  ["1 Peter", ["1 pet", "1pet", "1 pe", "1pe", "1 pt", "i peter"]],
  ["2 Peter", ["2 pet", "2pet", "2 pe", "2pe", "2 pt", "ii peter"]],
  ["1 John", ["1 jn", "1jn", "1 jhn", "1 joh", "i john"]],
  ["2 John", ["2 jn", "2jn", "2 jhn", "2 joh", "ii john"]],
  ["3 John", ["3 jn", "3jn", "3 jhn", "3 joh", "iii john"]],
  ["Jude", ["jud"]],
  ["Revelation", ["rev", "re", "revelations"]],
];

const NAME_LOOKUP = new Map<string, string>();
for (const [name, aliases] of BOOKS) {
  NAME_LOOKUP.set(name.toLowerCase(), name);
  for (const a of aliases) NAME_LOOKUP.set(a, name);
}

export function canonicalBook(raw: string): string | null {
  const key = raw.trim().replace(/\./g, "").replace(/\s+/g, " ").toLowerCase();
  return NAME_LOOKUP.get(key) ?? null;
}

export interface VerseRange {
  book: string;
  startChapter: number;
  startVerse: number;
  endChapter: number;
  endVerse: number;
}

export interface FoundRef extends VerseRange {
  text: string;
  index: number;
  relative: boolean;
}

/** Parse one full reference such as "Acts 1:1-11" or "1 Corinthians 13:4-7". */
export function parseReference(input: string): VerseRange | null {
  const m = input
    .trim()
    .match(/^((?:[123]|i{1,3})?\s?[A-Za-z][A-Za-z ]*?)\.?\s+(\d+)(?::(\d+))?(?:\s*[-–—]\s*(?:(\d+):)?(\d+))?$/i);
  if (!m) return null;
  const book = canonicalBook(m[1]);
  if (!book) return null;
  const c1 = Number(m[2]);
  if (m[3] === undefined) {
    // chapter only, or chapter range with no verses ("Acts 1-2" is read as chapters)
    if (m[5] !== undefined && m[4] === undefined) {
      return { book, startChapter: c1, startVerse: 1, endChapter: Number(m[5]), endVerse: 999 };
    }
    return { book, startChapter: c1, startVerse: 1, endChapter: c1, endVerse: 999 };
  }
  const v1 = Number(m[3]);
  let c2 = c1;
  let v2 = v1;
  if (m[5] !== undefined) {
    if (m[4] !== undefined) {
      c2 = Number(m[4]);
      v2 = Number(m[5]);
    } else {
      v2 = Number(m[5]);
    }
  }
  if (c2 < c1 || (c2 === c1 && v2 < v1)) return null;
  return { book, startChapter: c1, startVerse: v1, endChapter: c2, endVerse: v2 };
}

export function isValidReference(input: string): boolean {
  return parseReference(input) !== null;
}

export function formatRef(r: VerseRange): string {
  if (r.endVerse === 999 && r.startVerse === 1) {
    return r.startChapter === r.endChapter ? `${r.book} ${r.startChapter}` : `${r.book} ${r.startChapter}-${r.endChapter}`;
  }
  if (r.startChapter === r.endChapter) {
    return r.startVerse === r.endVerse
      ? `${r.book} ${r.startChapter}:${r.startVerse}`
      : `${r.book} ${r.startChapter}:${r.startVerse}-${r.endVerse}`;
  }
  return `${r.book} ${r.startChapter}:${r.startVerse}-${r.endChapter}:${r.endVerse}`;
}

const BOOK_PATTERN = (() => {
  const names = new Set<string>();
  for (const k of NAME_LOOKUP.keys()) names.add(k);
  const sorted = [...names].sort((a, b) => b.length - a.length);
  return sorted.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s?")).join("|");
})();

// Full references inside prose. Group 1 = book, then chapter:verse(s).
const FULL_RE = new RegExp(
  `(?<![A-Za-z0-9])(${BOOK_PATTERN})\\.?\\s+(\\d{1,3})(?::(\\d{1,3})(?:\\s*[-–—]\\s*(?:(\\d{1,3}):)?(\\d{1,3}))?((?:\\s*,\\s*\\d{1,3}(?!\\d*:)(?:\\s*[-–—]\\s*\\d{1,3})?)*))?(?![A-Za-z0-9])`,
  "gi",
);
// Relative references like (1:3), 1:4-5 or 1:5, 8 inside the passage's book.
const REL_RE = /(?<![A-Za-z0-9:.])(\d{1,3}):(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?((?:\s*,\s*\d{1,3}(?!\d*:)(?:\s*[-–—]\s*\d{1,3})?)*)(?![A-Za-z0-9:])/g;

function extraVerses(tail: string | undefined): [number, number][] {
  if (!tail) return [];
  const out: [number, number][] = [];
  for (const part of tail.split(",")) {
    const t = part.trim();
    if (!t) continue;
    const m = t.match(/^(\d+)(?:\s*[-–—]\s*(\d+))?$/);
    if (m) out.push([Number(m[1]), Number(m[2] ?? m[1])]);
  }
  return out;
}

/**
 * Find every Scripture reference in a block of text.
 * `context` is the locked passage; relative references resolve to its book.
 */
export function findReferences(text: string, context?: VerseRange | null): FoundRef[] {
  const found: FoundRef[] = [];
  const taken: [number, number][] = [];
  FULL_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = FULL_RE.exec(text))) {
    const rawBook = m[1].replace(/\s+/g, " ");
    const book = canonicalBook(rawBook);
    if (!book) continue;
    // Avoid false positives such as "is 5 people": a book name must start with a capital
    // (or digit), and abbreviations need a verse.
    if (!/^[A-Z0-9]/.test(rawBook)) continue;
    // Bare chapters in prose ("Mark 5 kids") are ignored; a reference needs a verse.
    if (m[3] === undefined) continue;
    const c1 = Number(m[2]);
    const start = m.index;
    const end = m.index + m[0].length;
    taken.push([start, end]);
    const v1 = Number(m[3]);
    let c2 = c1;
    let v2 = v1;
    if (m[5] !== undefined) {
      if (m[4] !== undefined) {
        c2 = Number(m[4]);
        v2 = Number(m[5]);
      } else v2 = Number(m[5]);
    }
    found.push({ book, startChapter: c1, startVerse: v1, endChapter: c2, endVerse: v2, text: m[0], index: start, relative: false });
    for (const [a, b] of extraVerses(m[6])) {
      found.push({ book, startChapter: c1, startVerse: a, endChapter: c1, endVerse: b, text: m[0], index: start, relative: false });
    }
  }
  if (context) {
    REL_RE.lastIndex = 0;
    while ((m = REL_RE.exec(text))) {
      const start = m.index;
      if (taken.some(([a, b]) => start >= a && start < b)) continue;
      const c = Number(m[1]);
      const v1 = Number(m[2]);
      const v2 = m[3] ? Number(m[3]) : v1;
      // Times like 10:30 are not references. Require a plausible chapter.
      // Relative references live in the passage's own chapter(s); anything else (10:30) is most likely a time.
      if (v2 < v1 || c < context.startChapter || c > context.endChapter) continue;
      found.push({ book: context.book, startChapter: c, startVerse: v1, endChapter: c, endVerse: v2, text: m[0], index: start, relative: true });
      for (const [a, b] of extraVerses(m[4])) {
        found.push({ book: context.book, startChapter: c, startVerse: a, endChapter: c, endVerse: b, text: m[0], index: start, relative: true });
      }
    }
  }
  return found.sort((a, b) => a.index - b.index);
}

function cmp(c1: number, v1: number, c2: number, v2: number): number {
  return c1 !== c2 ? c1 - c2 : v1 - v2;
}

/** True when `inner` lies entirely inside `outer` (same book, verse level). */
export function isInside(inner: VerseRange, outer: VerseRange): boolean {
  return (
    inner.book === outer.book &&
    cmp(inner.startChapter, inner.startVerse, outer.startChapter, outer.startVerse) >= 0 &&
    cmp(inner.endChapter, inner.endVerse, outer.endChapter, outer.endVerse) <= 0
  );
}

/** Same book and the chapter falls inside the passage's chapter span (spec 5.4). */
export function inBookAndChapterRange(ref: VerseRange, passage: VerseRange): boolean {
  return ref.book === passage.book && ref.startChapter >= passage.startChapter && ref.endChapter <= passage.endChapter;
}

/** Order two references by position in the book. */
export function compareRefs(a: VerseRange, b: VerseRange): number {
  return cmp(a.startChapter, a.startVerse, b.startChapter, b.startVerse);
}

export function sameRef(a: string, b: string): boolean {
  const pa = parseReference(a);
  const pb = parseReference(b);
  if (!pa || !pb) return a.trim().toLowerCase() === b.trim().toLowerCase();
  return formatRef(pa) === formatRef(pb);
}
