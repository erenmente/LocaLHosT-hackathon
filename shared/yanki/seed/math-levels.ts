/**
 * Dört işlem için seviyeli soru üreteçleri (uyarlanabilir zorluk).
 * Seviye 2 (orta) mevcut standart sorudur (math.ts, serbest cevap, hata teşhisi diagnose.ts'te).
 * Seviye 1 (kolay): küçük sayılar, tek işlem, kısa metin.
 * Seviye 3 (zor): iki aşamalı problemler (MEB 4. sınıf: "en çok iki işlem gerektiren problemler"), sonuç en çok dört basamak.
 * Kolay ve zor sorular çoktan seçmelidir: 4 farklı seçenek, her yanlış seçenek gerçek bir öğrenci hatasından gelir ve ipucu taşır.
 */
import { MATH_SKILLS } from "../content/kazanimlar";
import { seededRandom } from "../protocol";
import type { Difficulty } from "./adaptive";
import { digitsOf, generateMath } from "./math";
import type { MathOp, Question } from "./types";

type Rng = () => number;
/** Yanlış seçenek ve o hatayı yapan çocuğa ipucu */
type Wrong = [value: number, hint: string];

const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];

const NAMES = ["Ada", "Emir", "Zeynep", "Efe", "Duru", "Mert", "Elif", "Aras", "İpek", "Deniz", "Selin", "Can", "Ayşe", "Kerem", "Bilge", "Umut"];
const PLACE = ["birler", "onlar", "yüzler", "binler", "on binler"];
const cap = (s: string) => s.charAt(0).toLocaleUpperCase("tr") + s.slice(1);

/** Yerleri değişmiş iki komşu rakam (62 → 26). Rakamlar aynıysa null. */
function swapped(n: number): number | null {
  const s = String(n);
  if (s.length < 2 || s[s.length - 1] === s[s.length - 2]) return null;
  const out = Number(s.slice(0, -2) + s[s.length - 1] + s[s.length - 2]);
  return String(out).length === s.length ? out : null;
}

/** Alt alta toplamada `drop` basamağının eldesi unutulursa çıkan sonuç. Elde yoksa null. */
function sumWithoutCarry(nums: number[], drop?: number): { value: number; column: number } | null {
  const length = Math.max(...nums.map((n) => String(n).length));
  let carry = 0;
  let value = 0;
  let column = -1;
  for (let i = 0; i < length + 1; i++) {
    const total = nums.reduce((s, n) => s + (digitsOf(n)[i] ?? 0), 0) + carry;
    carry = Math.floor(total / 10);
    value += (total % 10) * 10 ** i;
    if (carry > 0 && column < 0 && (drop === undefined || drop === i)) {
      column = i;
      carry = 0;
    }
  }
  return column < 0 ? null : { value, column };
}

function forgotCarry(nums: number[]): Wrong | null {
  const found = sumWithoutCarry(nums);
  if (!found) return null;
  const { value, column } = found;
  return [value, `${cap(PLACE[column])} basamağından gelen eldeyi ${PLACE[column + 1]} basamağına eklemeyi unuttun.`];
}

/** Basamak hatalarına dayalı yedek seçenekler: diğer seçenekler çakışırsa kullanılır. Hiçbiri sayı içermez. */
function fallbacks(answer: number): Wrong[] {
  return [
    [answer + 10, "Onlar basamağında bir onluk fazla buldun. Eldeyi iki kez eklemiş olabilirsin."],
    [answer - 10, "Onlar basamağında bir onluk eksik. Eldeyi ya da bozduğun onluğu kontrol et."],
    [answer + 1, "Birler basamağında bir fazla buldun. Birleri yeniden hesapla."],
    [answer - 1, "Birler basamağında bir eksik buldun. Birleri yeniden hesapla."],
    [answer + 100, "Yüzler basamağında bir yüzlük fazla buldun. Yüzler basamağını yeniden hesapla."],
  ];
}

type Draft = {
  op: MathOp;
  difficulty: Difficulty;
  /** Kimliği ayırt eden kısa ad (aynı sayılarla farklı kalıplar çakışmasın) */
  form: string;
  text: string;
  answer: number;
  /** İşlemin kendisi, testler cevabı metinden bağımsız olarak buradan doğrular */
  expr: string;
  numbers: number[];
  math?: Question["math"];
};

/** Üç yanlış seçeneği seçer (cevaptan, birbirinden farklı, pozitif; ipucu cevabı ele vermez) ve karıştırır. */
function finish(rng: Rng, d: Draft, wrongs: (Wrong | null)[]): Question {
  const chosen: Wrong[] = [];
  for (const w of [...wrongs, ...fallbacks(d.answer)]) {
    if (!w || chosen.length === 3) continue;
    const [value, hint] = w;
    if (!Number.isInteger(value) || value <= 0 || value === d.answer || chosen.some(([v]) => v === value)) continue;
    if (hint.match(/\d+/g)?.includes(String(d.answer))) continue;
    chosen.push(w);
  }
  const choiceHints: Record<string, string> = {};
  for (const [value, hint] of chosen) choiceHints[String(value)] = hint;
  const choices = [String(d.answer), ...chosen.map(([v]) => String(v))];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  const q: Question = {
    id: `mat-${d.op}-z${d.difficulty}${d.form}-${d.numbers.join("-")}`,
    subject: "mat",
    skill: MATH_SKILLS[d.op].code,
    text: d.text,
    choices,
    answer: String(d.answer),
    choiceHints,
    adaptive: { difficulty: d.difficulty, expr: d.expr },
  };
  if (d.math) q.math = d.math;
  return q;
}

// ---- Kolay: küçük sayılar, tek işlem ----

function addEasy(rng: Rng): Question {
  if (rng() < 0.6) {
    // İki basamaklı + bir basamaklı, birlerde elde var (35 + 7)
    let a: number, b: number;
    do {
      a = int(rng, 11, 49);
      b = int(rng, 2, 9);
    } while ((a % 10) + b < 10);
    const ones = (a % 10) + b;
    const d: Draft = { op: "top", difficulty: 1, form: "e", text: `${a} + ${b} = ?`, answer: a + b, expr: `${a} + ${b}`, numbers: [a, b], math: { op: "top", a, b } };
    return finish(rng, d, [
      [a + b - 10, `Birler basamağında ${a % 10} + ${b} = ${ones} eder. 10 birlik 1 onluk yapar. Eldeyi onlar basamağına ekledin mi?`],
      [Number(`${Math.floor(a / 10)}${ones}`), "Bir basamağa yalnızca bir rakam yazılır. 10 birliği 1 onluk olarak onlar basamağına taşı."],
      [a - b, "İşarete dikkat et. Bu bir toplama işlemi, sen çıkarma yapmışsın."],
    ]);
  }
  // İki basamaklı iki sayı, eldesiz (23 + 14)
  let a: number, b: number;
  do {
    a = int(rng, 21, 59);
    b = int(rng, 11, 39);
  } while ((a % 10) + (b % 10) >= 10 || a === b);
  const d: Draft = { op: "top", difficulty: 1, form: "d", text: `${a} + ${b} = ?`, answer: a + b, expr: `${a} + ${b}`, numbers: [a, b], math: { op: "top", a, b } };
  const swap = swapped(a + b);
  return finish(rng, d, [
    [Math.abs(a - b), "İşarete dikkat et. Bu bir toplama işlemi, sen çıkarma yapmışsın."],
    [a + b + 10, "Bu işlemde elde yok. Birlerin toplamı 10'a ulaşmadığı için onlar basamağına 1 ekleme."],
    swap === null ? null : [swap, "Rakamların yerleri karışmış. Birler basamağı en sağa yazılır."],
  ]);
}

function subEasy(rng: Rng): Question {
  if (rng() < 0.6) {
    // İki basamaklı − bir basamaklı, onluk bozmalı (42 − 7)
    let a: number, b: number;
    do {
      a = int(rng, 21, 59);
      b = int(rng, 2, 9);
    } while (a % 10 >= b);
    const tens = a - (a % 10);
    const d: Draft = { op: "cik", difficulty: 1, form: "e", text: `${a} − ${b} = ?`, answer: a - b, expr: `${a} − ${b}`, numbers: [a, b], math: { op: "cik", a, b } };
    return finish(rng, d, [
      [tens + (b - (a % 10)), `Birler basamağında ${a % 10} sayısından ${b} çıkmaz. Küçükten büyüğü çıkardın. Onlar basamağından 1 onluk al.`],
      [a - b + 10, "Onlar basamağından 1 onluk aldın. O basamakta artık 1 eksik var. Bunu hesaba kattın mı?"],
      [a + b, "İşarete dikkat et. Bu bir çıkarma işlemi, sen toplama yapmışsın."],
    ]);
  }
  // İki basamaklı iki sayı, onluk bozmasız (58 − 23)
  let a: number, b: number;
  do {
    a = int(rng, 35, 98);
    b = int(rng, 11, 89);
  } while (a % 10 < b % 10 || a - b < 10);
  const d: Draft = { op: "cik", difficulty: 1, form: "d", text: `${a} − ${b} = ?`, answer: a - b, expr: `${a} − ${b}`, numbers: [a, b], math: { op: "cik", a, b } };
  const swap = swapped(a - b);
  return finish(rng, d, [
    [a + b, "İşarete dikkat et. Bu bir çıkarma işlemi, sen toplama yapmışsın."],
    [a - b - 10, "Onlar basamağından fazladan 1 çıkardın. Bu işlemde onluk bozmaya gerek yok."],
    swap === null ? null : [swap, "Rakamların yerleri karışmış. Birler basamağı en sağa yazılır."],
  ]);
}

function multEasy(rng: Rng): Question {
  let a = int(rng, 2, 5);
  let b = int(rng, 2, 9);
  if (rng() < 0.5) [a, b] = [b, a];
  const d: Draft = { op: "carp", difficulty: 1, form: "e", text: `${a} × ${b} = ?`, answer: a * b, expr: `${a} × ${b}`, numbers: [a, b], math: { op: "carp", a, b } };
  return finish(rng, d, [
    [a * (b - 1), `Çok yaklaştın. ${a} × ${b}, ${b} tane ${a} demektir. Bir tane ${a} eksik saydın.`],
    [a * (b + 1), `Çok yaklaştın. ${a} × ${b}, ${b} tane ${a} demektir. Bir tane ${a} fazla saydın.`],
    [a + b, "İşarete dikkat et. Bu bir çarpma işlemi, sen toplama yapmışsın."],
  ]);
}

function divEasy(rng: Rng): Question {
  const b = int(rng, 2, 5);
  const q = int(rng, 2, 9);
  const a = b * q;
  const d: Draft = { op: "bol", difficulty: 1, form: "e", text: `${a} ÷ ${b} = ?`, answer: q, expr: `${a} ÷ ${b}`, numbers: [a, b], math: { op: "bol", a, b } };
  const check = "Bölmeyi çarpmayla kontrol et: bulduğun sayıyı bölen sayıyla çarpınca bölünen sayı çıkmalı.";
  return finish(rng, d, [
    [q + 1, `Çok yaklaştın, bir fazla buldun. ${check}`],
    [q - 1, `Çok yaklaştın, bir eksik buldun. ${check}`],
    [a - b, "İşarete dikkat et. Bu bir bölme işlemi, sen çıkarma yapmışsın."],
  ]);
}

// ---- Zor: iki aşamalı problemler ----

function addHard(rng: Rng): Question {
  if (rng() < 0.5) {
    // Üç miktarı birleştirme: önce iki sayıyı topla, sonra üçüncüyü ekle
    let a: number, b: number, c: number;
    do {
      a = int(rng, 1000, 4999);
      b = int(rng, 100, 999);
      c = int(rng, 100, 999);
    } while (!sumWithoutCarry([a, b, c]));
    const n = pick(rng, NAMES);
    const text = pick(rng, [
      `Bir kütüphanede ${a} kitap vardı. ${n} ertesi gün ${b}, sonraki gün ${c} kitap daha getirdi. Kütüphanede kaç kitap oldu?`,
      `Bir köyde ${a} fidan vardı. Ekimde ${b}, kasımda ${c} fidan daha dikildi. Köyde kaç fidan oldu?`,
      `Bir yardım deposunda ${a} battaniye vardı. Önce ${b}, sonra ${c} battaniye daha geldi. Depoda kaç battaniye oldu?`,
    ]);
    const d: Draft = { op: "top", difficulty: 3, form: "u", text, answer: a + b + c, expr: `${a} + ${b} + ${c}`, numbers: [a, b, c] };
    return finish(rng, d, [
      [a + b, "Yalnız ilk gelenleri ekledin. İkinci kez gelenleri de ekle."],
      forgotCarry([a, b, c]),
      [b + c, "Yalnız gelenleri topladın. Baştaki miktarı da ekle."],
    ]);
  }
  // Karşılaştırma: önce ikinci çocuğun miktarını bul, sonra ikisini topla
  const a = int(rng, 500, 2999);
  const b = int(rng, 100, 999);
  const n1 = pick(rng, NAMES);
  let n2 = pick(rng, NAMES);
  while (n2 === n1) n2 = pick(rng, NAMES);
  const thing = pick(rng, ["ceviz", "fındık", "kozalak", "pul"]);
  const text = `${n1} ${a} ${thing} topladı. ${n2} ondan ${b} fazla ${thing} topladı. İkisi birlikte kaç ${thing} topladı?`;
  const d: Draft = { op: "top", difficulty: 3, form: "k", text, answer: 2 * a + b, expr: `${a} + (${a} + ${b})`, numbers: [a, b] };
  return finish(rng, d, [
    [a + b, `İkinci çocuğun topladığını buldun. Şimdi iki çocuğun ${thing} sayılarını topla.`],
    [2 * a - b, "Fazla topladıysa farkı çıkarmak değil eklemek gerekir."],
    [a + 2 * b, "Farkı iki kez ekledin. İlk çocuğun sayısına fark eklenmez."],
  ]);
}

function subHard(rng: Rng): Question {
  if (rng() < 0.5) {
    // İki kez azalma: önce birini, sonra diğerini çıkar
    let a: number, b: number, c: number;
    do {
      a = int(rng, 1200, 4999);
      b = int(rng, 100, 899);
      c = int(rng, 100, 899);
    } while (a - b - c < 100);
    const n = pick(rng, NAMES);
    const text = pick(rng, [
      `Bir yardım deposunda ${a} koli su vardı. Pazartesi ${b}, salı ${c} koli dağıtıldı. Depoda kaç koli su kaldı?`,
      `${n} ${a} TL biriktirdi. ${b} TL'ye ayakkabı, ${c} TL'ye mont aldı. Kaç TL'si kaldı?`,
      `Bir kütüphanede ${a} kitap vardı. Okullara önce ${b}, sonra ${c} kitap gönderildi. Kütüphanede kaç kitap kaldı?`,
    ]);
    const d: Draft = { op: "cik", difficulty: 3, form: "u", text, answer: a - b - c, expr: `${a} − ${b} − ${c}`, numbers: [a, b, c] };
    return finish(rng, d, [
      [a - b, "Yalnız ilk azalmayı çıkardın. İkinci miktarı da çıkar."],
      [a - b + c, "İkinci miktarı ekledin. O da eksiliyor, çıkarman gerek."],
      [b + c, "Yalnız eksilenleri topladın. Bu toplamı baştaki miktardan çıkar."],
    ]);
  }
  // Parça-bütün ve fark: önce diğer grubu bul, sonra iki grubu karşılaştır
  let a: number, b: number;
  do {
    a = int(rng, 800, 2999);
    b = int(rng, 150, 1400);
  } while (a - 2 * b < 20);
  const [where, group, other, rest] = pick(rng, [
    ["Bir okulda", "öğrenci", "kız", "erkek"],
    ["Bir otoparkta", "araç", "beyaz", "kırmızı"],
    ["Bir çiftlikte", "koyun", "beyaz", "siyah"],
  ] as const);
  const text = `${where} toplam ${a} ${group} var. Bunların ${b} tanesi ${other}, geri kalanı ${rest}. ${cap(rest)} ${group} sayısı, ${other} ${group} sayısından kaç fazladır?`;
  const d: Draft = { op: "cik", difficulty: 3, form: "k", text, answer: a - 2 * b, expr: `(${a} − ${b}) − ${b}`, numbers: [a, b] };
  return finish(rng, d, [
    [a - b, `${cap(rest)} ${group} sayısını buldun. Şimdi ${other} ${group} sayısıyla farkını bul.`],
    [a, "Toplamı yazdın. Önce ikinci grubu bul, sonra iki grubu karşılaştır."],
    [a + b, "Çıkarma yerine topladın. Önce toplamdan bilinen grubu çıkar."],
  ]);
}

function multHard(rng: Rng): Question {
  if (rng() < 0.5) {
    // Çarp, sonra ekle (iki basamaklı × iki basamaklı)
    const k = int(rng, 12, 24);
    const per = int(rng, 21, 32);
    const c = int(rng, 18, 65);
    const text = pick(rng, [
      `Bir okulda ${k} sınıf var ve her sınıfta ${per} öğrenci okuyor. Okulda ayrıca ${c} öğretmen çalışıyor. Okulda toplam kaç kişi var?`,
      `Bir markette her birinde ${per} yumurta olan ${k} koli var. Rafta da ${c} yumurta duruyor. Markette toplam kaç yumurta var?`,
      `Bir sinema salonunda ${k} sıra var ve her sırada ${per} koltuk bulunuyor. Salona ${c} sandalye daha konuldu. Salonda kaç oturacak yer oldu?`,
    ]);
    const [ones, tens] = digitsOf(per);
    const d: Draft = { op: "carp", difficulty: 3, form: "u", text, answer: k * per + c, expr: `${k} × ${per} + ${c}`, numbers: [k, per, c] };
    return finish(rng, d, [
      [k * per, "Yalnız çarpma sonucunu yazdın. Sonra verilen diğer miktarı da ekle."],
      [k * ones + k * tens + c, `${per} sayısındaki ${tens}, ${tens} onluk demektir. ${k} sayısını ${tens} ile değil ${tens * 10} ile çarp.`],
      [k + per + c, "Çarpma yerine topladın. Her gruptaki miktar, grup sayısı kadar tekrar eder."],
    ]);
  }
  // Art arda iki çarpma
  const a = int(rng, 4, 9);
  const b = int(rng, 6, 12);
  const c = int(rng, 3, 8);
  const [text, outer, inner, item] = pick(rng, [
    [`Bir kolide ${a} paket, her pakette ${b} kalem var. ${c} kolide toplam kaç kalem vardır?`, "koli", "paket", "kalem"],
    [`Bir rafta ${a} kutu, her kutuda ${b} defter var. ${c} rafta toplam kaç defter vardır?`, "raf", "kutu", "defter"],
    [`Bir kasada ${a} file, her filede ${b} portakal var. ${c} kasada toplam kaç portakal vardır?`, "kasa", "file", "portakal"],
  ] as const);
  const d: Draft = { op: "carp", difficulty: 3, form: "c", text, answer: a * b * c, expr: `${a} × ${b} × ${c}`, numbers: [a, b, c] };
  return finish(rng, d, [
    [a * b, `Bir ${outer} içindekini buldun. Şimdi ${outer} sayısıyla çarp.`],
    [a * b + c, `${cap(outer)} sayısını ekledin. Her ${outer} aynı sayıda ${item} içerir, çarpman gerek.`],
    [(a + b) * c, `${cap(inner)} ve ${item} sayısını topladın. Önce bir ${outer} içindekini çarparak bul.`],
  ]);
}

function divHard(rng: Rng): Question {
  if (rng() < 0.5) {
    // Birim değer: önce bölerek bir tanesini bul, sonra çarp
    const c1 = int(rng, 3, 8);
    const per = int(rng, 12, 45);
    let c2 = int(rng, 2, 9);
    while (c2 === c1) c2 = int(rng, 2, 9);
    const a = c1 * per;
    const [box, inBox, item] = pick(rng, [
      ["kutu", "kutuda", "kalem"],
      ["paket", "pakette", "bisküvi"],
      ["sepet", "sepette", "elma"],
    ] as const);
    const text = `${c1} ${inBox} toplam ${a} ${item} var. Her ${inBox} eşit sayıda ${item} olduğuna göre ${c2} ${inBox} kaç ${item} vardır?`;
    const d: Draft = { op: "bol", difficulty: 3, form: "b", text, answer: per * c2, expr: `${a} ÷ ${c1} × ${c2}`, numbers: [a, c1, c2] };
    return finish(rng, d, [
      [per, `Bir ${box} içindekini buldun. Şimdi istenen ${box} sayısı için hesapla.`],
      [per + c2, `${cap(box)} sayısını ekledin. Her ${box} içinde aynı sayıda ${item} var, çarpman gerek.`],
      [(per - 1) * c2, "Bir tanesini bir eksik buldun. Bölmeyi çarpmayla kontrol et."],
    ]);
  }
  // Böl, sonra çıkar
  const b = int(rng, 3, 9);
  const share = int(rng, 12, 40);
  const c = int(rng, 2, share - 3);
  const a = b * share;
  const n = pick(rng, NAMES);
  const [thing, own] = pick(rng, [
    ["cevizi", "cevizi"],
    ["fındığı", "fındığı"],
    ["kestaneyi", "kestanesi"],
  ] as const);
  const text = `${n} ${a} ${thing} ${b} arkadaşına eşit olarak paylaştırdı. Her arkadaş payından ${c} tanesini yedi. Her arkadaşın kaç ${own} kaldı?`;
  const d: Draft = { op: "bol", difficulty: 3, form: "p", text, answer: share - c, expr: `${a} ÷ ${b} − ${c}`, numbers: [a, b, c] };
  return finish(rng, d, [
    [share, "Her arkadaşın payını buldun. Şimdi yenenleri çıkar."],
    [share + c, "Yenenleri ekledin. Yenenler azalır, çıkarman gerek."],
    [share - c + 1, "Bölümü bir fazla bulmuş olabilirsin. Bölmeyi çarpmayla kontrol et."],
  ]);
}

const EASY: Record<MathOp, (rng: Rng) => Question> = { top: addEasy, cik: subEasy, carp: multEasy, bol: divEasy };
const HARD: Record<MathOp, (rng: Rng) => Question> = { top: addHard, cik: subHard, carp: multHard, bol: divHard };

/**
 * Seviyeye göre soru. Seviye 2 mevcut standart üreteçtir (`opLevel`: paketin zorluğu ve sınıfa göre sayı aralığı).
 * `seen` içindeki soru metinlerini ve kimliklerini tekrar sormaz.
 */
export function generateLeveledMath(rng: Rng, op: MathOp, difficulty: Difficulty, seen: Set<string>, opLevel = 2): Question {
  if (difficulty === 2) return generateMath(rng, op, opLevel, seen);
  const make = difficulty === 1 ? EASY[op] : HARD[op];
  for (let attempt = 0; ; attempt++) {
    const q = make(rng);
    // Aynı metin ya da aynı kimlik (aynı sayılar, farklı hikâye) planda iki kez olmasın
    if ((seen.has(q.text) || seen.has(q.id)) && attempt < 500) continue;
    seen.add(q.text);
    seen.add(q.id);
    return q;
  }
}

/** Tek soru: aynı işlem, seviye ve tohum her cihazda aynı soruyu verir. */
export function leveledMathQuestion(op: MathOp, difficulty: Difficulty, seed: number): Question {
  return generateLeveledMath(seededRandom(seed), op, difficulty, new Set());
}

/** Kazanım kodu → dört işlem (seviyeli üretilebilen kazanımlar) */
export const LEVELED_SKILLS: Record<string, MathOp> = Object.fromEntries(
  (Object.keys(MATH_SKILLS) as MathOp[]).map((op) => [MATH_SKILLS[op].code, op]),
);
