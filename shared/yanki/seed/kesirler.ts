import { FRACTION_SKILLS } from "../content/kazanimlar";
import type { Question } from "./types";

/**
 * Kesir soruları (çoktan seçmeli, her yanlış seçeneğin ipucu var).
 * Soru metninde satır sonu (\n) ve ■ □ ile çizilmiş şeritler olabilir: arayüz satır sonlarını korumalı.
 */
export type FractionCode = keyof typeof FRACTION_SKILLS;
type Hata = [secenek: string, ipucu: string];

// Her çağrıda yeni bir Mulberry32 dizisi başlar. Çağrı sırası sonucu etkilemez.
function hazirla(kazanim: FractionCode, seed: number) {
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

const kesir = (p: number, d: number) => `${p}/${d}`;
const serit = (p: number, d: number) => "[" + "■".repeat(p) + "□".repeat(d - p) + "]";

export function kesirModeli(seed: number): Question {
  const { sec, soru } = hazirla("M.4.1.6.1", seed);
  const d = sec(4, 9);
  const tur = sec(0, 2);
  const tam = tur === 0 ? 0 : sec(1, 3);
  // Boyalı ve boş kısımlar birbirinden farklı olsun.
  const p = sec(1, Math.floor((d - 1) / 2));
  const model = (serit(d, d) + " ").repeat(tam) + serit(p, d);
  const ad = ["basit", "bileşik", "tam sayılı"][tur];
  const metin = `Her şerit bir bütündür. Siyah kareler boyalıdır.\n${model}\nBoyalı miktarı hangi ${ad} kesir gösterir?`;
  if (tur === 0) return soru(metin, kesir(p, d),
    [kesir(d - p, d), "Boşları sayma hatası. Siyah kareleri say."],
    [kesir(d, p), "Pay ile payda yer değiştirmiş. Tüm karelerin sayısı alta yazılır."],
    [kesir(p, d - p), "Eksik payda. Boyalı kareler de bütünün parçasıdır."]);
  if (tur === 1) return soru(metin, kesir(tam * d + p, d),
    [kesir(tam + p, d), "Bütünü tek kare saydın. Dolu şeritteki her kareyi say."],
    [kesir(p, d), "Tamları unuttun. Dolu şeritleri de say."],
    [kesir(tam * d + d - p, d), "Boş kareleri ekledin. Son şeritte yalnızca siyah kareleri say."]);
  const yaz = (n: number, k: number) => `${n} tam ${k}/${d}`;
  return soru(metin, yaz(tam, p),
    [yaz(tam + 1, p), "Fazla tam saydın. Son şerit tamamen boyalı mı?"],
    [yaz(tam, d - p), "Kalanı karıştırdın. Son şeritteki siyah kareleri say."],
    [kesir(p, d), "Tam kısım eksik. Dolu şeritleri de göster."]);
}

function siralama(seed: number, birim: boolean): Question {
  const { sec, karistir, soru } = hazirla(birim ? "M.4.1.6.2" : "M.4.1.6.4", seed);
  const d = sec(5, 10);
  const sayilar = birim ? Array.from({length: 19}, (_, i) => i + 2)
                        : Array.from({length: d - 1}, (_, i) => i + 1);
  const uc = karistir(sayilar).slice(0, 3);
  const verilen = uc.map(n => birim ? kesir(1, n) : kesir(n, d));
  const model = birim ? "Aynı büyüklükte üç pizza düşün. Her pizzayı paydada yazan sayı kadar eş dilime ayır ve birer dilim al."
                      : uc.map(n => serit(n, d)).join(" ");
  const [a, b, c] = uc.sort((x, y) => birim ? y - x : x - y)
    .map(n => birim ? kesir(1, n) : kesir(n, d));
  const kural = birim ? "Daha çok dilime bölünce bir dilim küçülür." : "Paydalar eşitse payı büyük olan daha büyüktür.";
  return soru(`${model}\n${verilen.join(", ")} kesirlerinin küçükten büyüğe sıralanışı hangisidir?`,
    `${a} < ${b} < ${c}`,
    [`${c} < ${b} < ${a}`, (birim ? "Büyük paydayı büyük kesir sandın. " : "Sıralamayı ters yaptın. ") + kural],
    [`${b} < ${a} < ${c}`, "İlk iki kesrin yeri karışmış. " + kural],
    [`${a} < ${c} < ${b}`, "Son iki kesrin yeri karışmış. " + kural]);
}

export function birimKesirler(seed: number): Question { return siralama(seed, true); }
export function esitPaydalar(seed: number): Question { return siralama(seed, false); }

export function coklugunKesri(seed: number): Question {
  const { sec, soru } = hazirla("M.4.1.6.3", seed);
  const d = sec(5, 10);
  const p = sec(2, Math.floor((d - 1) / 2));
  const grup = sec(p + 1, 30);
  return soru(`Bir kutuda ${d * grup} boncuk var. Kırmızı boncuklar tüm boncukların ${p}/${d} kadarını oluşturuyor. Kaç kırmızı boncuk var?`,
    String(grup * p),
    [String(grup), `Tek grupta durdun. ${p} eş gruptaki boncukları say.`],
    [String(grup * (d - p)), "Kalanı buldun. Kırmızı boncukları saymalısın."],
    [String(p), "Grup sayısını yazdın. Her grupta kaç boncuk var?"]);
}

function islemSorusu(seed: number, problem: boolean): Question {
  const { sec, soru } = hazirla(problem ? "M.4.1.7.2" : "M.4.1.7.1", seed);
  const d = sec(6, 15);
  const b = sec(1, Math.floor((d - 2) / 2));
  const a = sec(b + 1, d - b - 1);
  const ekle = sec(0, 1) === 1;
  const x = kesir(a, d), y = kesir(b, d);
  const sonuc = ekle ? a + b : a - b;
  let metin = `${x} ${ekle ? "+" : "−"} ${y} işleminin sonucu kaçtır?`;
  if (problem) {
    metin = ekle
      ? `Ece bir duvarın ${x} kadarını maviye, ${y} kadarını sarıya boyadı. Renkler üst üste gelmedi. Duvarın toplam ne kadarı boyandı?`
      : `Ece bir duvarın ${x} kadarını boyadı. Sonra duvarın ${y} kadarlık bölümündeki boyayı sildi. Duvarın ne kadarı boyalı kaldı?`;
  }
  return soru(metin, kesir(sonuc, d),
    [kesir(sonuc, 2 * d), ekle
      ? "Payları da paydaları da topladın. Parça boyu değişmediği için payda aynı kalır."
      : "Payları çıkarıp paydaları topladın. Eş parçaların boyu değişmez."],
    // a = 3b ise fark ile paydaları da toplayarak bulunan kesir denktir.
    ekle && a === 3 * b ? [y, "İlk kesri atladın. İki payı birlikte say."] :
    [kesir(ekle ? a - b : a + b, d), ekle
      ? "Toplama yerine çıkarma yaptın. İki miktarı birleştir."
      : "Çıkarma yerine toplama yaptın. İlk miktardan ikinciyi çıkar."],
    [x, ekle ? "İkinci kesri atladın. Onun payını da ekle." : "İlk kesri aynen yazdın. İkinci payı çıkarmayı unutma."]);
}

export function kesirIslemi(seed: number): Question { return islemSorusu(seed, false); }
export function kesirProblemi(seed: number): Question { return islemSorusu(seed, true); }

export const ureticiler: Record<FractionCode, (seed: number) => Question> = {
  "M.4.1.6.1": kesirModeli,
  "M.4.1.6.2": birimKesirler,
  "M.4.1.6.3": coklugunKesri,
  "M.4.1.6.4": esitPaydalar,
  "M.4.1.7.1": kesirIslemi,
  "M.4.1.7.2": kesirProblemi,
};

