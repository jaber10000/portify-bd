const WORDS = "the of and to in is you that it he was for on are as with his they at be this from have or by one had not but what all were when we there can an your which their said if do will each about how up out them then she many some so these would other into has more her two like him see time could no make than first been its who now people my made over did down only way find use may water long little very after words called just where most know get through back much before go good new write our used me man too any day same right look think also around another came come work three word must because does part even place well such here take why things help put years different away again off went old number great tell men say small every found still between name should home big give air line set own under read last never us left end along while might next sound below saw something thought both few those always looked show large often together asked house don't world going want school important until form food keep children feet land side without boy once animals life enough took sometimes four head above kind began almost live page got earth need far hand high year mother light country father let night picture being study second soon story since white ever paper hard near sentence better best across during today however sure knew try told young sun thing whole hear example heard several change answer room sea against top turned learn point city play toward five using himself usually money seen didn't car morning body upon family later turn move face door cut done group true leave color red friend pretty fall sing simple wind ready stand box start begin practice build create future design project skill career resume portfolio coding career growth focus".split(" ");
const SENTENCES = [
  "A good portfolio shows your best work, not all of it.", "Small steps every day add up to big results over a year.", "Practice makes progress, and progress builds confidence.",
  "The quick brown fox jumps over the lazy dog near the river bank.", "Read the question twice before you write down your answer.", "Clear writing comes from clear thinking and a little patience.",
  "Learning to type without looking helps you finish work faster.", "Every expert was once a beginner who kept going.", "Build something small, ship it, and then make it better.",
  "Good habits are built one quiet morning at a time.", "Keep your resume short, honest and easy to scan in ten seconds.", "A calm mind and steady hands make fewer mistakes.",
  "Ask for feedback early, because it is cheaper than fixing later.", "The best time to start was yesterday, and the next best time is now.", "Focus on one task, finish it, and then pick the next one.",
];
const PUNCT = ["Hello, world!", "It's 9:30 a.m. — time to start.", "Email: name@example.com, phone: +880 1700-000000.", "\"Done is better than perfect,\" she said.", "Total = price × 3 + tax (15%).", "Is it ready? Yes; it is ready!", "Use #tags, @names & links like https://example.com/page."];

function pick<T>(a: T[]) { return a[Math.floor(Math.random() * a.length)]; }
export type TextMode = "words" | "sentences" | "punctuation";
export function makeText(mode: TextMode, count = 220): string {
  const out: string[] = []; let len = 0;
  while (len < count * 5.2) {
    let piece: string;
    if (mode === "words") piece = pick(WORDS);
    else if (mode === "sentences") piece = pick(SENTENCES);
    else piece = Math.random() < 0.45 ? pick(PUNCT) : pick(WORDS) + (Math.random() < 0.2 ? pick([",", ".", ";", "!"]) : "");
    out.push(piece); len += piece.length + 1;
  }
  return out.join(" ");
}
