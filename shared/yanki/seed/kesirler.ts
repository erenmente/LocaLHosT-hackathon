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

const names = ["Ada", "Emir", "Zeynep", "Efe", "Duru", "Mert", "Elif", "Aras", "İpek", "Deniz", "Selin", "Can", "Ayşe", "Kerem", "Bilge", "Umut"];

export function kesirModeli(seed: number): Question {
  const { sec, soru, karistir } = hazirla("M.4.1.6.1", seed);
  const d = sec(4, 12);
  const tur = sec(0, 2);
  const tam = tur === 0 ? 0 : sec(1, 3);
  // Boş ve dolu kare sayıları eşit olursa iki seçenek çakışır.
  const p = karistir(Array.from({ length: d - 1 }, (_, i) => i + 1).filter(n => 2 * n !== d))[0];
  const name = names[sec(0, names.length - 1)];
  const kind = sec(0, 2);
  const part = kind === 0 ? "parça" : kind === 1 ? "dilim" : "elma";
  const intro = [
    `${name} her şeridi ${d} eş parçaya ayırdı. ■ boyalı, □ boyasız parçayı gösteriyor.`,
    `${name} her yuvarlak pizzayı ${d} eş dilime ayırdı. Her grup bir pizza. ■ peynirli, □ sade dilimi gösteriyor.`,
    `${name} her sepete ${d} elma koydu. Bir sepet bir bütündür. ■ kırmızı, □ yeşil elmayı gösteriyor.`,
  ][kind];
  const target = ["Boyalı parçaların", "Peynirli dilimlerin", "Kırmızı elmaların"][kind];
  const units = ["şerit", "pizza", "sepet"][kind];
  const last = kind === 2 ? "[" + karistir([...serit(p, d).slice(1, -1)]).join("") + "]" : serit(p, d);
  const model = (serit(d, d) + " ").repeat(tam) + last;
  const ad = ["basit", "bileşik", "tam sayılı"][tur];
  let metin = `${intro}\n${model}\n${target} toplamı kaç ${units} eder? Cevabı ${ad} kesir olarak göster.`;
  if (kind === 0 && d <= 8 && tam <= 1) {
    // Her aralık bir parçadır. Tam sayılar birer bütünü gösterir.
    const ticks = Array.from({ length: (tam + 1) * d + 1 }, (_, i) =>
      i === tam * d + p ? "●" : i % d === 0 ? String(i / d) : "│");
    metin = `${intro}\n${model}\n${ticks.join("─")}\nSayı doğrusunda ● boyalı uzunluğu gösteriyor. Bu noktayı ${ad} kesir olarak yaz.`;
  }
  if (tur === 0) return soru(metin, kesir(p, d),
    [kesir(d - p, d), "Boş kareleri saydın. Siyah kareleri say."],
    [kesir(d, p), "Pay ve payda yer değiştirmiş. Tüm karelerin sayısı alta yazılır."],
    [kesir(p, d - p), `Eksik payda. Her ${part} için bir kare var. Siyahları da say.`]);
  if (tur === 1) return soru(metin, kesir(tam * d + p, d),
    [kesir(tam + p, d), "Bir bütünü tek kare saydın. Tam gruptaki tüm kareleri say."],
    [kesir(p, d), "Tamları unuttun. Tamamen siyah grupları da say."],
    [kesir(tam * d + d - p, d), "Boş kareleri ekledin. Son grupta yalnız siyahları say."]);
  const yaz = (n: number, k: number) => `${n} tam ${k}/${d}`;
  return soru(metin, yaz(tam, p),
    [yaz(tam + 1, p), "Fazla tam saydın. Son grup tamamen siyah mı?"],
    [yaz(tam, d - p), "Kalanı karıştırdın. Son grupta siyah kareleri say."],
    [kesir(p, d), "Tam kısmı unuttun. Tamamen siyah grupları da göster."]);
}

function siralama(seed: number, birim: boolean): Question {
  const { sec, karistir, soru } = hazirla(birim ? "M.4.1.6.2" : "M.4.1.6.4", seed);
  const d = sec(7, 18);
  const sayilar = birim ? Array.from({length: 19}, (_, i) => i + 2)
                        : Array.from({length: d - 1}, (_, i) => i + 1);
  const uc = karistir(sayilar).slice(0, 3);
  const verilen = uc.map(n => birim ? kesir(1, n) : kesir(n, d));
  const items = ["pizza", "pasta", "çikolata", "kâğıt", "kurdele", "karpuz"];
  const model = birim ? `Aynı büyüklükte üç ${items[sec(0, items.length - 1)]} düşün. Her birini paydada yazan sayı kadar eş parçaya ayır ve birer parça al.`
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
  const d = sec(5, 12);
  const p = sec(2, Math.floor((d - 1) / 2));
  const group = sec(p + 1, 15);
  const n = d * group;
  const f = kesir(p, d);
  const name = names[sec(0, names.length - 1)];
  const stories = [
    `${name} ${n} boncuk aldı. Boncukların ${f} kadarı mavi. Kaç mavi boncuk var?`,
    `${name} ${n} sayfalık bir kitabın ${f} kadarını okudu. Kaç sayfa okudu?`,
    `${name} bahçeye ${n} tohum ekti. Tohumların ${f} kadarı filizlendi. Kaç tohum filizlendi?`,
    `${name} ${n} cm uzunluğundaki kurdelenin ${f} kadarını kesti. Kestiği parça kaç cm?`,
    `${name} bir parkurda ${n} metre koşacak. Yolun ${f} kadarını koştu. Kaç metre koştu?`,
    `${name} ${n} çıkartmanın ${f} kadarını defterine yapıştırdı. Defterine kaç çıkartma yapıştırdı?`,
    `${name} ${n} su şişesinin ${f} kadarını rafa dizdi. Rafa kaç şişe koydu?`,
    `${name} bir sergide ${n} resim saydı. Resimlerin ${f} kadarı suluboya ile yapılmış. Kaç suluboya resim var?`,
    `${name} bir kutudaki ${n} parçalık yapbozun ${f} kadarını tamamladı. Kaç parçayı yerleştirdi?`,
    `${name} ${n} cevizin ${f} kadarını arkadaşlarına dağıttı. Kaç ceviz dağıttı?`,
  ];
  return soru(stories[sec(0, stories.length - 1)], String(group * p),
    [String(group), `Tek grupta durdun. ${p} eş gruptaki miktarları topla.`],
    [String(group * (d - p)), "Geriye kalanı buldun. Soruda istenen grupları say."],
    [String(p), "Grup sayısını yazdın. Bir grupta ne kadar var?"]);
}

function story(name: string, x: string, y: string, add: boolean, index: number): string {
  const stories = add ? [
    `${name} bir pastanın ${x} kadarını çilekle, ${y} kadarını muzla süsledi. Meyveler ayrı bölümlerde. Pastanın toplam ne kadarı süslendi?`,
    `${name} bir yolun ${x} kadarını yürüdü, ardından aynı yolun ${y} kadarını koştu. Yolun toplam ne kadarını geçti?`,
    `${name} sabah bir şişe suyun ${x} kadarını içti. Öğlen de başlangıçtaki suyun ${y} kadarını içti. Şişedeki suyun toplam ne kadarını içti?`,
    `${name} pazartesi kitabın ${x} kadarını, salı da sonraki ${y} kadarını okudu. İki günde kitabın ne kadarını okudu?`,
    `${name} bahçenin ${x} kadarına nane, başka bir ${y} kadarına maydanoz ekti. Bahçenin toplam ne kadarına bitki ekti?`,
    `${name} bir kurdelenin ${x} kadarını bir paket için, ${y} kadarını başka bir paket için kullandı. Kurdelenin toplam ne kadarı kullanıldı?`,
    `${name} bir panonun ${x} kadarına fotoğraf, ${y} kadarına resim astı. Hiçbiri üst üste gelmedi. Panonun ne kadarı kaplandı?`,
    `${name} bir yapbozun dün ${x} kadarını, bugün de farklı bir ${y} kadarını tamamladı. Yapbozun toplam ne kadarı bitti?`,
    `${name} bir duvarın ${x} kadarını sarıya, ${y} kadarını maviye boyadı. Renkler üst üste gelmedi. Duvarın ne kadarı boyandı?`,
  ] : [
    `${name} bir pastanın ${x} kadarını dilimledi. Tüm pastanın ${y} kadarını bu dilimlerden ikram etti. Dilimlenen kısımdan geriye pastanın ne kadarı kaldı?`,
    `${name} bir yolun ${x} kadarını yürümeyi planladı. Yolun ${y} kadarını yürüdü. Hedefine ulaşmak için yolun ne kadarını daha yürümeli?`,
    `${name} bir şişeyi ${x} kadar doldurdu. Bir bardağa tam şişenin ${y} kadarını aktardı. Şişenin ne kadarı dolu kaldı?`,
    `${name} kitabın ${x} kadarını okumak istiyor. Kitabın ${y} kadarını okudu. Hedefi için kitabın ne kadarını daha okumalı?`,
    `${name} bahçenin ${x} kadarını sebzelere ayırdı. Domatesler için bu alandan tüm bahçenin ${y} kadarını kullandı. Diğer sebzelere bahçenin ne kadarı kaldı?`,
    `${name} kurdelenin ${x} kadarını süs için ayırdı. Ayırdığı parçadan tüm kurdelenin ${y} kadarını kullandı. Süs için kurdelenin ne kadarı kaldı?`,
    `${name} panonun ${x} kadarını çizimlere ayırdı. Panonun ${y} kadarını çizimlerle doldurdu. Çizimlere ayrılan boş yer panonun ne kadarıdır?`,
    `${name} bugün yapbozun ${x} kadarını bitirmeyi hedefledi. Şimdiye dek yapbozun ${y} kadarını bitirdi. Hedefi için ne kadarını daha yapmalı?`,
    `${name} bir duvarın ${x} kadarını boyadı. Sonra tüm duvarın ${y} kadarlık bölümündeki boyayı sildi. Duvarın ne kadarı boyalı kaldı?`,
  ];
  return stories[index] + (add ? "" : "\nİşlem şeması  □ − □ = □");
}

// İşlemleri önce payda ve paylara göre sıralayıp tohumla farklı bir
// sırada dolaşırız. Böylece ilk 1000 soruda aynı işlem tekrarlanmaz.
const operations: { a: number; b: number; d: number; add: boolean }[] = [];
for (let d = 4; d <= 20; d++) {
  for (let a = 2; a < d; a++) {
    for (let b = 1; b < a; b++) {
      operations.push({ a, b, d, add: false });
      if (a + b <= d) operations.push({ a, b, d, add: true });
    }
  }
}

function islemSorusu(seed: number, problem: boolean): Question {
  const { sec, soru } = hazirla(problem ? "M.4.1.7.2" : "M.4.1.7.1", seed);
  const index = ((seed >>> 0) * 997 + (problem ? 137 : 0)) % operations.length;
  const { a, b, d, add: ekle } = operations[index];
  const x = kesir(a, d), y = kesir(b, d);
  const sonuc = ekle ? a + b : a - b;
  const metin = problem
    ? story(names[sec(0, names.length - 1)], x, y, ekle, sec(0, 8))
    : `${x} ${ekle ? "+" : "−"} ${y} işleminin sonucu kaçtır?`;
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

// Aynı sorunun farklı seçenek sıraları tek metin sayılır.
export function test1000(): Record<FractionCode, number> {
  const counts = {} as Record<FractionCode, number>;
  for (const code of Object.keys(ureticiler) as FractionCode[]) {
    const generate = ureticiler[code];
    const texts = new Set<string>();
    for (let seed = 0; seed < 1000; seed++) {
      const q = generate(seed);
      texts.add(q.text);
      if (q.text.includes("●")) {
        const ticks = q.text.split("\n")[2].split("─");
        const bars = q.text.split("\n")[1];
        if (ticks.indexOf("●") !== bars.split("■").length - 1 || ticks.indexOf("1") !== bars.indexOf("]") - 1)
          throw new Error(q.id + " — sayı doğrusu ile şerit uyuşmuyor");
      }
      if (q.skill !== code || JSON.stringify(generate(seed)) !== JSON.stringify(q))
        throw new Error(q.id + " — kazanım veya tekrarlanabilirlik hatası");
      const { choices = [], choiceHints = {} } = q;
      if (choices.length !== 4 || new Set(choices).size !== 4 || !choices.includes(q.answer))
        throw new Error(q.id + " — seçenek veya cevap hatası");
      if (Object.keys(choiceHints).length !== 3 || choices.some(c => c !== q.answer && !choiceHints[c]?.trim()))
        throw new Error(q.id + " — ipucu eksik");
    }
    counts[code] = texts.size;
    if (texts.size < 900) throw new Error(`${code} için yalnız ${texts.size} farklı soru üretildi.`);
  }
  return counts;
}

