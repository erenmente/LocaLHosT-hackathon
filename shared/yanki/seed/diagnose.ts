import { compute, digitsOf } from "./math";
import type { Diagnosis, ErrorType, MathOp, Question } from "./types";

const PLACE = ["Birler", "Onlar", "Yüzler", "Binler"];
const place = (i: number) => PLACE[i].toLocaleLowerCase("tr");
const UNIT = ["birlik", "onluk", "yüzlük", "binlik", "on binlik"];

/** "1.234", " 62 ", "062" gibi yazımları sayıya çevirir. Sayı değilse null. */
export function parseNumber(given: string): number | null {
  const s = given.trim();
  if (/^\d+$/.test(s)) return Number(s);
  return /^\d{1,3}(\.\d{3})+$/.test(s) ? Number(s.replace(/\./g, "")) : null;
}

/** Büyük-küçük harf korunur: yazım sorularında "izmir’de" yanlış, "İzmir’de" doğrudur. */
const normalize = (s: string) => s.trim().replace(/\s+/g, " ");

export function checkAnswer(q: Question, given: string): boolean {
  // Seçenekli sorular metin olarak, diğerleri sayı olarak karşılaştırılır
  if (!q.choices && /^\d+$/.test(q.answer)) return parseNumber(given) === Number(q.answer);
  return normalize(given) === normalize(q.answer);
}

function step(parent: Question, text: string, answer: number): Question {
  return { id: `adim-${parent.id}`, subject: "mat", skill: parent.skill, text, answer: String(answer), step: true };
}

/** Basamak toplamlarını soldan sağa birleştirir. `drop` içindeki basamakların eldesi eklenmez. */
function combine(columns: number[], drop: number[]): number {
  let carry = 0;
  let result = 0;
  columns.forEach((column, i) => {
    const total = column + carry;
    const last = i === columns.length - 1;
    result += (last ? total : total % 10) * 10 ** i;
    carry = drop.includes(i) ? 0 : Math.floor(total / 10);
  });
  return result;
}

/** Boş olmayan bütün alt kümeler, az elemanlılar önce */
function subsets(items: number[]): number[][] {
  const all = items.reduce<number[][]>((acc, x) => [...acc, ...acc.map((s) => [...s, x])], [[]]);
  return all.slice(1).sort((x, y) => x.length - y.length);
}

/** Toplama ve tek basamaklı çarpmada ortak: elde unutulmuş ya da ayrılmadan yazılmış mı? */
function carryError(q: Question, columns: number[], terms: string[], given: number): Diagnosis {
  const totals: number[] = [];
  const carries: number[] = []; // her basamağa sağdan gelen elde
  columns.forEach((column, i) => {
    carries.push(i === 0 ? 0 : Math.floor(totals[i - 1] / 10));
    totals.push(column + carries[i]);
  });
  const carrying = totals.map((_, i) => i).filter((i) => i < totals.length - 1 && totals[i] >= 10);
  if (carrying.length === 0) return null;

  const explain = (i: number, errorType: ErrorType, ending: string): Diagnosis => {
    const sum = carries[i] ? `${terms[i]} + ${carries[i]} (elde)` : terms[i];
    const tens = Math.floor(totals[i] / 10);
    return {
      errorType,
      hint: `${PLACE[i]} basamağında ${sum} = ${totals[i]} eder. 10 ${UNIT[i]}, 1 ${UNIT[i + 1]} yapar. ${ending}`,
      stepQuestion: step(q, `${totals[i]} ${UNIT[i]} içinde kaç tane ${UNIT[i + 1]} var?`, tens),
    };
  };

  const dropped = subsets(carrying).find((drop) => combine(columns, drop) === given);
  if (dropped) return explain(dropped[0], "elde", `Eldeyi ${place(dropped[0] + 1)} basamağına ekledin mi?`);

  // 35 + 27 = 512: basamak toplamları yan yana yazılmış
  if (Number([...columns].reverse().join("")) === given)
    return explain(carrying[0], "elde-yazma", "Bir basamağa yalnızca bir rakam yazılır.");
  return null;
}

function addColumns(a: number, b: number) {
  const x = digitsOf(a);
  const y = digitsOf(b);
  const length = Math.max(x.length, y.length);
  const pairs = Array.from({ length }, (_, i) => [x[i] ?? 0, y[i] ?? 0]);
  return { columns: pairs.map(([m, n]) => m + n), terms: pairs.map(([m, n]) => `${m} + ${n}`) };
}

function borrowError(q: Question, a: number, b: number, given: number): Diagnosis {
  const x = digitsOf(a);
  const y = x.map((_, i) => digitsOf(b)[i] ?? 0);
  const first = x.findIndex((digit, i) => digit < y[i]); // ilk onluk bozulacak basamak
  if (first < 0) return null;

  if (x.reduce((sum, digit, i) => sum + Math.abs(digit - y[i]) * 10 ** i, 0) === given)
    return {
      errorType: "onluk-bozma",
      hint: `${PLACE[first]} basamağında ${x[first]} sayısından ${y[first]} çıkmaz. ${PLACE[first + 1]} basamağından 1 ${UNIT[first + 1]} al. 1 ${UNIT[first + 1]}, 10 ${UNIT[first]} eder.`,
      stepQuestion: step(q, `${x[first]} ${UNIT[first]} ile 10 ${UNIT[first]} birlikte kaç ${UNIT[first]} eder?`, x[first] + 10),
    };

  // Bozulan basamaklar; her birinde bir soldaki basamağın azaltılması gerekir
  const borrowed: number[] = [];
  let borrow = 0;
  x.forEach((digit, i) => {
    borrow = digit - borrow < y[i] ? 1 : 0;
    if (borrow) borrowed.push(i);
  });
  // Azaltma unutulursa sonuç, o basamağın bir büyüğü kadar fazla çıkar
  const missed = subsets(borrowed).find((set) => a - b + set.reduce((s, i) => s + 10 ** (i + 1), 0) === given);
  if (!missed) return null;
  const i = missed[0];
  return {
    errorType: "onluk-eksiltme",
    hint: `${PLACE[i + 1]} basamağından 1 ${UNIT[i + 1]} aldın. O basamakta artık 1 eksik var. Bunu hesaba kattın mı?`,
    stepQuestion: step(q, `${x[i + 1]} ${UNIT[i + 1]} vardı, 1 tanesini aldın. Kaç ${UNIT[i + 1]} kaldı?`, x[i + 1] - 1),
  };
}

function multiplyError(q: Question, a: number, b: number, given: number): Diagnosis {
  if (a < 10 && b < 10) {
    if (![a * (b - 1), a * (b + 1), (a - 1) * b, (a + 1) * b].includes(given)) return null;
    return {
      errorType: "carpim-tablosu",
      hint: `Çok yaklaştın. Önce ${a} × ${b - 1} işlemini yap, sonra bir ${a} daha ekle.`,
      stepQuestion: step(q, `${a} × ${b - 1} = ?`, a * (b - 1)),
    };
  }
  if (b < 10) {
    const digits = digitsOf(a);
    return carryError(q, digits.map((d) => d * b), digits.map((d) => `${d} × ${b}`), given);
  }
  const [ones, tens] = digitsOf(b);
  if (b < 100 && a * ones + a * tens === given)
    return {
      errorType: "basamak-kaydirma",
      hint: `${b} sayısındaki ${tens}, ${tens} onluk demektir. Yani ${a} sayısını ${tens} ile değil ${tens * 10} ile çarpmalısın.`,
      stepQuestion: step(q, `${a} × ${tens * 10} = ?`, a * tens * 10),
    };
  return null;
}

function divideError(q: Question, a: number, b: number, given: number): Diagnosis {
  if (Math.abs(given - a / b) !== 1) return null;
  return {
    errorType: "bolme-yakin",
    hint: `Çok yaklaştın. Bölmeyi çarpmayla kontrol et: bulduğun sayı ile ${b} çarpılınca ${a} etmeli.`,
    stepQuestion: step(q, `${given} × ${b} = ?`, given * b),
  };
}

/** Yan yana iki rakam yer değiştirmiş mi? (62 yerine 26) */
function swappedDigits(answer: string, given: string): boolean {
  if (answer.length !== given.length) return false;
  return [...answer].some((_, i) => {
    if (i === 0 || answer[i] === answer[i - 1]) return false;
    return answer.slice(0, i - 1) + answer[i] + answer[i - 1] + answer.slice(i + 1) === given;
  });
}

const OP_NAME: Record<MathOp, string> = { top: "toplama", cik: "çıkarma", carp: "çarpma", bol: "bölme" };

/** Yanlış cevabın olası nedenini bulur. Cevap doğruysa ya da neden bilinmiyorsa null döner. */
export function diagnose(q: Question, given: string): Diagnosis {
  if (checkAnswer(q, given)) return null;
  if (q.choiceHints) {
    const choice = Object.keys(q.choiceHints).find((c) => normalize(c) === normalize(given));
    return choice ? { errorType: "secenek", hint: q.choiceHints[choice] } : null;
  }
  const value = parseNumber(given);
  if (!q.math || value === null) return null;
  const { op, a, b } = q.math;

  let found: Diagnosis;
  if (op === "top") {
    const { columns, terms } = addColumns(a, b);
    found = carryError(q, columns, terms, value);
  } else if (op === "cik") found = borrowError(q, a, b, value);
  else if (op === "carp") found = multiplyError(q, a, b, value);
  else found = divideError(q, a, b, value);
  if (found) return found;

  const other = (["top", "cik", "carp", "bol"] as const).find((o) => o !== op && compute(o, a, b) === value);
  if (other)
    return { errorType: "islem", hint: `İşarete dikkat et. Bu bir ${OP_NAME[op]} işlemi, sen ${OP_NAME[other]} yapmış olabilirsin.` };

  if (swappedDigits(q.answer, String(value)))
    return { errorType: "basamak", hint: "Rakamların yerleri karışmış olabilir. Önce birler basamağına bak, onu en sağa yaz." };
  return null;
}
