import { validateParams, type Packet } from "./protocol";
import type { FractionCode } from "./seed/kesirler";

type Lesson = {
  no: number;
  skill: FractionCode;
  title: string;
  source: string;
  pdf: string;
  notes: readonly string[];
};

// source kaynak bilgisi içindir. Telefon ağ isteği yapmaz. PDF paketlenmemişse
// çevrimdışı okunacak özgün kısa notlar doğrudan katalogda bulunur.
export const LESSONS: readonly Lesson[] = [
  {
    no: 12,
    skill: "M.4.1.6.1",
    title: "Basit, bileşik ve tam sayılı kesirler",
    source: "https://matematik.eba.gov.tr/uploads/videos/mat/ema/matematik-4-074-bilesik-ve-tam-sayili-kesirler-62f2a67cc603f561769271.pdf",
    pdf: "lessons/eba-074.pdf",
    notes: [
      "Bir çikolatayı 4 eş parçaya ayır. 3 parçayı alırsan 3/4 almış olursun. Üstteki sayı pay, alttaki sayı paydadır.",
      "[■■■□]   3/4\nPay paydadan küçükse kesir basittir. Burada bir bütünden az çikolata var.",
      "[■■■■] [■□□□]   5/4\nPay paydaya eşit ya da ondan büyükse kesir bileşiktir. 4/4 bir bütün, 5/4 ise bir bütünden fazladır.",
      "5/4 içinde bir tam çikolata ve bir çeyrek daha var. Bunu 1 tam 1/4 diye de yazabilirsin. Bu bir tam sayılı kesirdir.",
    ],
  },
  {
    no: 16,
    skill: "M.4.1.6.2",
    title: "Birim kesirleri karşılaştırma ve sıralama",
    source: "https://matematik.eba.gov.tr/uploads/videos/mat/ema/matematik-4-078-birim-kesirleri-karsilastirma-ve-siralama-62f2a690f3f28193712291.pdf",
    pdf: "lessons/eba-078.pdf",
    notes: [
      "Bir bütünün eş parçalarından yalnız birini gösteren kesre birim kesir denir. Payı 1 olur.",
      "Aynı boyda iki ekmek düşün. Birini 2, diğerini 4 eş parçaya böl. Her ekmekten bir parça al. Yarım ekmek bir çeyrekten büyüktür.",
      "Bütünler eşit olduğunda parça sayısı arttıkça her parça küçülür. Bu yüzden 1/4 < 1/2 olur.",
      "1/3, 1/8 ve 1/5 kesirlerini küçükten büyüğe dizelim. En küçük parça sekize bölünmüş bütünden gelir. Sıralama 1/8 < 1/5 < 1/3 olur.",
    ],
  },
];

export function lessonForPacket(packet: Packet): Lesson | undefined {
  if (packet.template !== "T" || validateParams("T", packet.params)) return;
  const [library, grade, no] = packet.params;
  if (library === 1 && grade === 4) return LESSONS.find(item => item.no === no);
}

export function createLessonPacket(input: {
  channel: number; seq: number; lessonNo: number; questionCount: number; seed: number;
}): Packet {
  const { channel, seq, lessonNo, questionCount, seed } = input;
  if (![channel, seq].every(n => Number.isInteger(n) && n >= 0 && n <= 255))
    throw new RangeError("Kanal ve paket numarası 0 ile 255 arasında tam sayı olmalı.");
  const params = [1, 4, lessonNo, questionCount, seed];
  if (!params.every(Number.isInteger)) throw new RangeError("Ders, soru sayısı ve tohum tam sayı olmalı.");
  const packet: Packet = { channel, seq, template: "T", params };
  if (!lessonForPacket(packet)) throw new RangeError(validateParams("T", params) ?? "Bu ders katalogda yok.");
  return packet;
}
