import type { Question } from "./types";

// MEB 2018 Matematik Dersi Öğretim Programı, s. 45, 48–49.
// M.4.3.1.2 uzunluk, M.4.3.4.1 zaman ölçme birimleri arasında dönüşüm.
// M.4.1.3.4 doğal sayılarla toplama ve çıkarma problemlerini kapsar.
// Alışveriş sorularında işlemler kuruş üzerinden yapılır.
export type MeasurementCode = "M.4.3.1.2" | "M.4.3.4.1" | "M.4.1.3.4"
  | "M.4.3.2.1" | "M.4.3.2.3" | "M.4.3.3.2";
type Hata = [secenek: string, ipucu: string];

// Her çağrıda yeni bir Mulberry32 dizisi başlar. Çağrı sırası sonucu etkilemez.
function hazirla(kazanim: MeasurementCode, seed: number) {
  if (!Number.isSafeInteger(seed)) throw new RangeError("Seed güvenli bir tam sayı olmalı.");
  let state = seed >>> 0;
  for (const c of kazanim) state = Math.imul(state ^ c.charCodeAt(0), 16777619);
  function sec(min: number, max: number) {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const u = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return min + Math.floor(u * (max - min + 1));
  }
  function karistir<T>(a: T[]) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = sec(0, i);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function soru(text: string, answer: string, ...hatalar: [Hata, Hata, Hata]): Question {
    const choiceHints: Record<string, string> = {};
    for (const [s, h] of hatalar) choiceHints[s] = h;
    const choices = karistir([answer, ...hatalar.map(([s]) => s)]);
    return { id: `mat-${kazanim}-${seed}`, subject: "mat", skill: kazanim, text, choices, answer, choiceHints };
  }
  return { sec, karistir, soru };
}


// Büyük birim, küçük birim, doğru katsayı ve sık karıştırılan katsayı.
const uzunluk = [
  ["km", "m", 1000, 100],
  ["m", "cm", 100, 10],
  ["cm", "mm", 10, 100],
] as const;
const zaman = [
  ["saat", "dakika", 60, 100],
  ["dakika", "saniye", 60, 100],
  ["gün", "saat", 24, 12],
  ["hafta", "gün", 7, 5],
  ["yıl", "ay", 12, 10],
] as const;

function donusum(seed: number, kod: "M.4.3.1.2" | "M.4.3.4.1"): Question {
  const { sec, soru } = hazirla(kod, seed);
  const tablo = kod === "M.4.3.1.2" ? uzunluk : zaman;
  const [buyuk, kucuk, oran, yanlis] = tablo[sec(0, tablo.length - 1)];
  const n = sec(2, 9);
  const kural = `1 ${buyuk} = ${oran} ${kucuk}`;
  if (sec(0, 1)) {
    // Yanlış katsayı ile kalan birimi unutma hatası aynı sonucu vermesin.
    let kalan = sec(1, oran - 1);
    if (n * yanlis + kalan === n * oran) kalan = 1;
    return soru(`${n} ${buyuk} ${kalan} ${kucuk} toplam kaç ${kucuk} eder?`,
      String(n * oran + kalan),
      [String(n * yanlis + kalan), `Birimleri karıştırdın. ${kural} eder, ${yanlis} ${kucuk} değil.`],
      [String(n * oran), `Küçük birimi unuttun. ${kalan} ${kucuk} daha ekle.`],
      [String(n + kalan), `Farklı birimleri topladın. Önce ikisini de ${kucuk} olarak yaz.`]);
  }
  const miktar = n * oran;
  return soru(`${miktar} ${kucuk} kaç ${buyuk} eder?`, String(n),
    [String(miktar), `Sadece birimin adını değiştirdin. ${kural} eder.`],
    [String(miktar - oran), `Bir kez çıkarıp durdun. Kaç tane ${oran} olduğunu bul.`],
    oran >= 100
      ? [String(n * 10), `Bir sıfır eksik sildin. ${kural} eder.`]
      : [String(miktar * oran), `Ters işlem yaptın. Her ${oran} ${kucuk} bir grup eder. Grup sayısını bul.`]);
}

export function uzunlukDonusumu(seed: number): Question { return donusum(seed, "M.4.3.1.2"); }
export function zamanDonusumu(seed: number): Question { return donusum(seed, "M.4.3.4.1"); }

export function paraProblemi(seed: number): Question {
  const { sec, soru } = hazirla("M.4.1.3.4", seed);
  const tl = sec(5, 39);
  const kurus = sec(1, 9) * 10;
  const tutar = tl * 100 + kurus;
  const yaz = (k: number) => `${Math.floor(k / 100)} TL ${k % 100} kuruş`;
  if (sec(0, 1)) {
    const ek = sec(1, 9) * 10 + 5;
    return soru(`Ada'nın ${tl} TL ${kurus} kuruşu vardı. Kumbarasına ${ek} kuruş daha koydu. Toplam kaç kuruşu oldu?`,
      String(tutar + ek),
      [String(tl * 10 + kurus + ek), "Bir sıfır eksik. Her 1 TL için 100 kuruş say."],
      [String(tl + kurus + ek), "TL ile kuruşu karıştırdın. Önce liraları kuruşa çevir."],
      [String(tutar - ek), "Ekleme yerine çıkarma yaptın. Kumbaradaki para arttı."]);
  }
  const odeme = 50;
  const fark = odeme * 100 - tutar;
  return soru(`Efe ${tl} TL ${kurus} kuruşluk bir defter için ${odeme} TL verdi. Ne kadar para üstü alır?`,
    yaz(fark),
    [yaz(fark + 100), "Bir lirayı bozmayı unuttun. Kuruşları çıkarırken lira sayısını bir azalt."],
    [yaz(fark + kurus), "Kuruşları atladın. Defterin kuruş kısmını da çıkar."],
    [yaz(fark + kurus - kurus / 10), "Basamak kaydı. 1 TL bozdun, elinde 100 kuruş var. Fiyatın kuruş kısmını olduğu gibi çıkar."]);
}

// Şekillerde satır sonları korunur. Kenar etiketleri gerçek ölçüleri verir.
function outline(width: number, height: number, unit: string): string {
  const edge = "─".repeat(width);
  const middle = "│" + " ".repeat(width) + "│";
  const rows = Array<string>(height).fill(middle);
  rows[Math.floor(height / 2)] += ` ${height} ${unit}`;
  return [`  ${width} ${unit}`, `┌${edge}┐`, ...rows, `└${edge}┘`].join("\n");
}

// Bu aralıklarda alan ve çevre sayısal olarak da farklıdır.
function dimensions(pick: (min: number, max: number) => number) {
  const width = pick(7, 10);
  const height = pick(0, 2) === 0 ? width : pick(3, 6);
  return { width, height, shape: width === height ? "kare" : "dikdörtgen" };
}

export function perimeter(seed: number): Question {
  const { sec, soru } = hazirla("M.4.3.2.1", seed);
  const { width, height, shape } = dimensions(sec);
  const text = `Bu ${shape} şeklindeki kartın çevresi kaç cm'dir?\n${outline(width, height, "cm")}`;
  return soru(text, String(2 * (width + height)),
    [String(width * height), "Alanı buldun. Çevre için kartın dört kenarını topla."],
    [String(width + height), "İki kenarda durdun. Karşılarındaki iki kenarı da ekle."],
    width === height
      ? [String(4 * width * 10), "Birimi karıştırdın. Ölçüler zaten cm olarak verilmiş. Milimetreye çevirme."]
      : [String(2 * width + height), "Bir kenarı atladın. Parmağınla kartın etrafında tam bir tur at."]);
}

export function perimeterProblem(seed: number): Question {
  const { sec, soru } = hazirla("M.4.3.2.3", seed);
  const { width, height, shape } = dimensions(sec);
  const gate = sec(1, 2);
  const total = 2 * (width + height);
  const text = `Aşağıdaki ${shape} şeklindeki bahçenin çevresine çit çekilecek.\n${outline(width, height, "m")}\nKapı için ${gate} m boşluk bırakılacak. Kaç metre çit gerekir?`;
  return soru(text, String(total - gate),
    [String(total), "Kapıyı unuttun. Kapının olduğu yere çit çekilmeyecek."],
    [String(total + gate), "Kapı genişliğini ekledin. Boşluk bırakınca daha az çit gerekir."],
    [String(width + height - gate), "Yalnız iki kenarı saydın. Önce bahçenin dört kenarını topla."]);
}

export function area(seed: number): Question {
  const { sec, soru } = hazirla("M.4.3.3.2", seed);
  const { width, height, shape } = dimensions(sec);
  const grid = sec(0, 1) === 1;
  const text = grid
    ? `Her □ bir birim karedir. Şeklin alanı kaç birim karedir?\n${Array(height).fill("□".repeat(width)).join("\n")}`
    : `Bu ${shape} şeklindeki kâğıdın alanı kaç santimetrekaredir?\n${outline(width, height, "cm")}`;
  return soru(text, String(width * height),
    [String(2 * (width + height)), "Çevreyi buldun. Alan için şeklin içini kaplayan kareleri say."],
    [String(width + height), "Kenarları topladın. Her sırada kaç kare var? Kaç sıra var?"],
    [String(width), "Tek sırada durdun. Diğer sıralardaki kareleri de say."]);
}

// Kazanım tablosunda kullanılan adlar.
export { perimeter as cevre, perimeterProblem as cevreProblemi, area as alan };

export const ureticiler: Record<MeasurementCode, (seed: number) => Question> = {
  "M.4.3.1.2": uzunlukDonusumu,
  "M.4.3.4.1": zamanDonusumu,
  "M.4.1.3.4": paraProblemi,
  "M.4.3.2.1": perimeter,
  "M.4.3.2.3": perimeterProblem,
  "M.4.3.3.2": area,
};

// Test, cevapları soru metnindeki ölçülerden veya çizimden yeniden hesaplar.
function beklenen(text: string): string {
  const [a, b, c] = (text.match(/\d+/g) ?? []).map(Number);
  if (text.startsWith("Her □")) {
    const rows = text.split("\n").slice(1);
    if (!rows.length || rows.some(row => !/^□+$/.test(row) || row.length !== rows[0].length))
      throw new Error("Birim kare ızgarası bozuk");
    return String(rows.join("").length);
  }
  if (text.includes("┌")) {
    const width = text.match(/┌(─+)┐/)?.[1].length;
    const height = text.split("\n").filter(row => row.startsWith("│")).length;
    if (a !== width || b !== height) throw new Error("Çizim ve ölçüler uyuşmuyor");
    if (text.includes("alanı")) return String(Array(b).fill(a).reduce((sum, n) => sum + n, 0));
    return String(a + b + a + b - (text.includes("Kapı") ? c : 0));
  }
  if (text.startsWith("Ada")) return String(100 * a + (b + c));
  if (text.startsWith("Efe")) return `${c - a - 1} TL ${100 - b} kuruş`;
  const birimler: Record<string, number> = {
    mm: 1, cm: 10, m: 1000, km: 1000000,
    saniye: 1, dakika: 60, saat: 3600, gün: 86400, hafta: 604800,
    ay: 1, yıl: 12,
  };
  const kelimeler = text.split(" ");
  const kaynak = birimler[kelimeler[1]];
  const hedef = birimler[kelimeler[kelimeler.length - 2]];
  return String(a * kaynak / hedef + (b ?? 0));
}

export function test1000(): number {
  let adet = 0;
  for (const kod of Object.keys(ureticiler) as MeasurementCode[]) {
    const uret = ureticiler[kod];
    for (let seed = 0; seed < 1000; seed++) {
      const q = uret(seed);
      const { choices = [], choiceHints = {} } = q;
      if (q.skill !== kod || JSON.stringify(q) !== JSON.stringify(uret(seed)))
        throw new Error(q.id + " — kazanım veya tekrarlanabilirlik hatası");
      if ([q.text, ...choices].some(s => /\d{6}/.test(s)))
        throw new Error(q.id + " — beş basamak sınırı aşıldı");
      if (choices.length !== 4 || new Set(choices).size !== 4)
        throw new Error(q.id + " — dört farklı seçenek gerekli");
      if (!choices.includes(q.answer) || q.answer !== beklenen(q.text))
        throw new Error(q.id + " — yanlış cevap anahtarı");
      if (Object.keys(choiceHints).length !== 3 ||
          choices.some(s => s !== q.answer && !choiceHints[s]?.trim()))
        throw new Error(q.id + " — ipucu hatası");
      adet++;
    }
  }
  return adet;
}
