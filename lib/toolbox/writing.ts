export type Issue = { start: number; end: number; type: "spell" | "grammar" | "style"; title: string; message: string; fix?: string };

const segWords = (t: string): string[] => {
  const S = (Intl as unknown as { Segmenter?: new (l?: string, o?: object) => { segment(s: string): Iterable<{ segment: string; isWordLike?: boolean }> } }).Segmenter;
  if (S) return Array.from(new S(undefined, { granularity: "word" }).segment(t)).filter(x => x.isWordLike).map(x => x.segment);
  return t.match(/[\p{L}\p{N}'’-]+/gu) || [];
};
const STOP = new Set("a an and are as at be but by for from has have he her his i if in into is it its me my of on or our she so than that the their them they this to was we were what when which who will with you your not no do does did can could should would about all also just more most other some such then there these those up out over how been being very".split(" "));

export function stats(text: string) {
  const words = segWords(text), wc = words.length;
  const sentences = (text.match(/[^.!?।\n]+[.!?।]+|[^.!?।\n]+$/g) || []).map(s => s.trim()).filter(Boolean);
  const paragraphs = text.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean).length;
  const freq = new Map<string, number>();
  for (const w of words) { const k = w.toLowerCase(); if (k.length > 2 && !STOP.has(k) && !/^\d+$/.test(k)) freq.set(k, (freq.get(k) || 0) + 1); }
  const top = [...freq.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8);
  const longest = sentences.reduce((m, s) => Math.max(m, segWords(s).length), 0);
  return {
    words: wc, chars: text.length, charsNoSpace: text.replace(/\s/g, "").length, sentences: sentences.length, paragraphs, lines: text ? text.split("\n").length : 0,
    unique: new Set(words.map(w => w.toLowerCase())).size, avgWord: wc ? +(words.reduce((s, w) => s + w.length, 0) / wc).toFixed(1) : 0, longest,
    readMin: wc / 225, speakMin: wc / 130, top,
  };
}
export const fmtMin = (m: number) => (m <= 0 ? "0 sec" : m < 1 ? `${Math.max(1, Math.round(m * 60))} sec` : `${Math.round(m)} min`);

const MISSPELL: Record<string, string> = { teh: "the", recieve: "receive", recieved: "received", definately: "definitely", definatly: "definitely", seperate: "separate", seperately: "separately", occured: "occurred", occurence: "occurrence", untill: "until", wich: "which", beleive: "believe", accomodate: "accommodate", acheive: "achieve", adress: "address", alot: "a lot", becuase: "because", beacuse: "because", begining: "beginning", calender: "calendar", concious: "conscious", enviroment: "environment", existance: "existence", goverment: "government", grammer: "grammar", independant: "independent", knowlege: "knowledge", liason: "liaison", millenium: "millennium", neccessary: "necessary", necesary: "necessary", noticable: "noticeable", occassion: "occasion", persistant: "persistent", posession: "possession", priviledge: "privilege", publically: "publicly", recomend: "recommend", refering: "referring", relevent: "relevant", rythm: "rhythm", succesful: "successful", successfull: "successful", tommorow: "tomorrow", tomorow: "tomorrow", truely: "truly", wierd: "weird", writting: "writing", thier: "their", freind: "friend", firend: "friend", experiance: "experience", sincerly: "sincerely", sucess: "success", managment: "management", developement: "development", responsability: "responsibility", intrest: "interest", langauge: "language", programing: "programming", proffesional: "professional", profesional: "professional", comittee: "committee", commited: "committed", embarass: "embarrass", foriegn: "foreign", fourty: "forty", gaurd: "guard", happend: "happened", immediatly: "immediately", jewelery: "jewellery", mispell: "misspell", ocasion: "occasion", paralel: "parallel", peice: "piece", pursuade: "persuade", realy: "really", reccomend: "recommend", seige: "siege", suprise: "surprise", tendancy: "tendency", tounge: "tongue", usefull: "useful", wether: "whether", whith: "with", yeild: "yield", abillity: "ability", aquire: "acquire", excellant: "excellent", garantee: "guarantee", maintainance: "maintenance", oppurtunity: "opportunity", opertunity: "opportunity", resume: "résumé" };
delete MISSPELL.resume;
const AN_EXCEPT = new Set(["hour", "honest", "honor", "honour", "heir", "herb"]);
const A_EXCEPT = new Set(["user", "users", "university", "unit", "united", "unique", "useful", "usual", "one", "once", "european", "uniform", "union", "universal", "utility", "utensil", "usage", "ubiquitous", "uk", "us", "usb", "url", "ui", "ux", "unicorn", "euro", "eulogy"]);
const WEAK = ["very", "really", "just", "actually", "basically", "literally", "quite", "somewhat", "simply"];
const IRREG = "been|begun|broken|brought|built|chosen|done|driven|eaten|fallen|felt|found|given|gone|grown|heard|held|kept|known|left|made|met|paid|read|run|said|seen|sent|set|shown|sold|taken|taught|told|thought|understood|won|written";

export function analyze(text: string): Issue[] {
  const out: Issue[] = [];
  const skip: [number, number][] = [];
  for (const m of text.matchAll(/https?:\/\/\S+|www\.\S+|\S+@\S+\.\S+|`[^`]*`/g)) skip.push([m.index!, m.index! + m[0].length]);
  const ok = (s: number, e: number) => !skip.some(([a, b]) => s < b && e > a);
  const add = (i: Issue) => { if (ok(i.start, i.end)) out.push(i); };

  for (const m of text.matchAll(/\b([A-Za-z']+)(\s+)\1\b/gi)) if (!/^\d/.test(m[1]) && m[1].toLowerCase() !== "had" && m[1].toLowerCase() !== "that") add({ start: m.index!, end: m.index! + m[0].length, type: "grammar", title: "Repeated word", message: `“${m[1]}” appears twice in a row.`, fix: m[1] });
  for (const m of text.matchAll(/\b[A-Za-z']+\b/g)) { const w = m[0].toLowerCase(), r = MISSPELL[w]; if (r) add({ start: m.index!, end: m.index! + m[0].length, type: "spell", title: "Possible misspelling", message: `Did you mean “${r}”?`, fix: m[0][0] === m[0][0].toUpperCase() ? r[0].toUpperCase() + r.slice(1) : r }); }
  for (const m of text.matchAll(/\b(could|should|would|must|might)\s+of\b/gi)) add({ start: m.index!, end: m.index! + m[0].length, type: "grammar", title: "Use “have”", message: `“${m[0]}” should be “${m[1]} have”.`, fix: `${m[1]} have` });
  for (const m of text.matchAll(/\byour\s+(welcome|right|wrong|going|doing)\b/gi)) add({ start: m.index!, end: m.index! + m[0].length, type: "grammar", title: "“your” or “you’re”?", message: `Did you mean “you’re ${m[1]}”?`, fix: `${m[0][0] === "Y" ? "You’re" : "you’re"} ${m[1]}` });
  for (const m of text.matchAll(/\bi('m|'ll|'ve|'d|’m|’ll|’ve|’d)?(?=[\s.,!?;:]|$)/g)) { const before = text[m.index! - 1]; if (before && /[\w'’-]/.test(before)) continue; add({ start: m.index!, end: m.index! + m[0].length, type: "grammar", title: "Capitalise “I”", message: "The pronoun “I” is always a capital letter.", fix: "I" + (m[1] || "") }); }
  for (const m of text.matchAll(/\b(a|an)\s+([A-Za-z]+)/gi)) {
    const art = m[1], next = m[2].toLowerCase(), vowel = /^[aeiou]/.test(next) && !A_EXCEPT.has(next), cons = !/^[aeiou]/.test(next) && !AN_EXCEPT.has(next) && !/^[A-Z]{2,}$/.test(m[2]);
    if (art.toLowerCase() === "a" && vowel) add({ start: m.index!, end: m.index! + art.length, type: "grammar", title: "“a” or “an”?", message: `Use “an” before “${m[2]}”.`, fix: art === "A" ? "An" : "an" });
    else if (art.toLowerCase() === "an" && cons && !/^h/.test(next)) add({ start: m.index!, end: m.index! + art.length, type: "grammar", title: "“a” or “an”?", message: `Use “a” before “${m[2]}”.`, fix: art === "An" ? "A" : "a" });
  }
  for (const m of text.matchAll(/ {2,}(?=\S)/g)) { const ls = text.lastIndexOf("\n", m.index!) + 1; if (m.index! === ls) continue; add({ start: m.index!, end: m.index! + m[0].length, type: "style", title: "Extra spaces", message: "Use a single space between words.", fix: " " }); }
  for (const m of text.matchAll(/[ \t]+([,.;:!?])/g)) add({ start: m.index!, end: m.index! + m[0].length, type: "style", title: "Space before punctuation", message: "Remove the space before the punctuation mark.", fix: m[1] });
  for (const m of text.matchAll(/([a-z]{2,})([,;:])([A-Za-z])/g)) add({ start: m.index!, end: m.index! + m[0].length, type: "style", title: "Missing space", message: `Add a space after “${m[2]}”.`, fix: `${m[1]}${m[2]} ${m[3]}` });
  for (const m of text.matchAll(/([a-z]{2,})([.!?])([A-Z][a-z])/g)) add({ start: m.index!, end: m.index! + m[0].length, type: "style", title: "Missing space", message: `Add a space after “${m[2]}”.`, fix: `${m[1]}${m[2]} ${m[3]}` });
  for (const m of text.matchAll(/([!?])\1{1,}/g)) add({ start: m.index!, end: m.index! + m[0].length, type: "style", title: "Repeated punctuation", message: "One mark is enough in professional writing.", fix: m[1] });
  for (const m of text.matchAll(/(?:^|[.!?]\s+|\n)([a-z][a-z']+)/g)) { const s = m.index! + m[0].length - m[1].length; if (/^(e\.g|i\.e|etc|vs)$/.test(m[1])) continue; add({ start: s, end: s + 1, type: "grammar", title: "Start with a capital letter", message: "Sentences begin with a capital letter.", fix: m[1][0].toUpperCase() }); }
  for (const m of text.matchAll(/\b[A-Z]{5,}\b/g)) add({ start: m.index!, end: m.index! + m[0].length, type: "style", title: "All capitals", message: "All-caps words can read as shouting. Skip this if it is an acronym." });
  for (const m of text.matchAll(new RegExp(`\\b(${WEAK.join("|")})\\b`, "gi"))) add({ start: m.index!, end: m.index! + m[0].length, type: "style", title: "Weak word", message: `“${m[0]}” rarely adds meaning. Try removing it or using a stronger word.` });
  for (const m of text.matchAll(new RegExp(`\\b(is|are|was|were|be|been|being)\\s+(?:\\w+ly\\s+)?(\\w+ed|${IRREG})\\b(?:\\s+by\\b)?`, "gi"))) { if (/\bby$/i.test(m[0])) add({ start: m.index!, end: m.index! + m[0].length, type: "style", title: "Passive voice", message: "Consider an active sentence: say who does the action." }); }
  // Long sentences
  for (const m of text.matchAll(/[^.!?\n]+[.!?]?/g)) { const n = segWords(m[0]).length; if (n > 35) add({ start: m.index!, end: m.index! + Math.min(m[0].length, 70), type: "style", title: "Very long sentence", message: `This sentence has ${n} words. Splitting it makes it easier to read.` }); }
  // Brackets and quotes
  for (const [o, c, n] of [["(", ")", "parenthesis"], ["[", "]", "bracket"]] as const) { const a = text.split(o).length - 1, b = text.split(c).length - 1; if (a !== b) add({ start: 0, end: 0, type: "grammar", title: `Unmatched ${n}`, message: `There are ${a} “${o}” and ${b} “${c}”.` }); }
  if ((text.match(/"/g) || []).length % 2) add({ start: 0, end: 0, type: "grammar", title: "Unmatched quote", message: "There is an odd number of straight quotation marks." });
  const last = text.trimEnd(); if (last.length > 40 && !/[.!?…”")\]:]$/.test(last) && !/\n$/.test(last.slice(-2))) add({ start: last.length, end: last.length, type: "style", title: "No ending punctuation", message: "The text does not end with a full stop or other punctuation." });
  // de-duplicate identical ranges, sort
  const seen = new Set<string>();
  return out.filter(i => { const k = `${i.start}:${i.end}:${i.title}`; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => a.start - b.start);
}

export const TITLE_SMALL = new Set("a an and as at but by for in nor of on or the to up via with".split(" "));
export function titleCase(s: string) { return s.toLowerCase().replace(/\S+/g, (w, i) => (i > 0 && TITLE_SMALL.has(w) ? w : w.replace(/^[^\p{L}]*\p{L}/u, c => c.toUpperCase()))); }
export function sentenceCase(s: string) { return s.toLowerCase().replace(/(^\s*|[.!?]\s+|\n\s*)(\p{L})/gu, (_m, a, b) => a + b.toUpperCase()).replace(/\bi\b/g, "I"); }
const words = (s: string) => s.trim().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
export const slugify = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9\u0980-\u09ff]+/g, "-").replace(/^-+|-+$/g, "");
export const camel = (s: string) => words(s).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join("");
export const snake = (s: string) => words(s).map(w => w.toLowerCase()).join("_");
