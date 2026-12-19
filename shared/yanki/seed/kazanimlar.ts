/**
 * MEB 4. sınıf kazanımları (Matematik, Türkçe, Fen Bilimleri) için seed verisi.
 * Saf TypeScript, bağımlılık yok. Telafi paketindeki `kazanim` parametresi `no` alanına karşılık gelir (1–255).
 * Soru üreteçleri ve hata teşhisi `uretec` alanıyla bu kodlara bağlanır.
 * Kodlar MEB Öğretim Programı biçimindedir (ör. M.4.1.1.1); metinler kısaltılmıştır.
 */

export type Ders = "mat" | "turkce" | "fen";

/** protocol.ts'teki `odak` parametresi: 0 yok, 1 toplama, 2 çıkarma, 3 çarpma, 4 bölme */
export type Odak = 0 | 1 | 2 | 3 | 4;

export type Kazanim = {
  /** Telafi paketinde kullanılan numara (1–255), sonradan değişmez */
  no: number;
  /** MEB kazanım kodu */
  kod: string;
  ders: Ders;
  unite: string;
  metin: string;
  /** Soru üretecinin adı (kod ile üretilen sorular için) veya "banka" (hazır soru bankası) */
  uretec: string;
  /** Matematik kazanımı bir odak türüne bağlıysa */
  odak?: Odak;
  /** Demo kapsamında P0/P1'de uygulanacak mı */
  oncelik: 0 | 1 | 2;
};

export const DERS_ADI: Record<Ders, string> = { mat: "Matematik", turkce: "Türkçe", fen: "Fen Bilimleri" };

export const KAZANIMLAR: Kazanim[] = [
  // ---- MATEMATİK ----
  { no: 1, kod: "M.4.1.1.1", ders: "mat", unite: "Sayılar ve Nicelikler", metin: "Dört ve daha az basamaklı doğal sayıları okur ve yazar.", uretec: "sayiOkuma", oncelik: 1 },
  { no: 2, kod: "M.4.1.1.3", ders: "mat", unite: "Sayılar ve Nicelikler", metin: "Doğal sayıları en yakın onluğa, yüzlüğe ve binliğe yuvarlar.", uretec: "yuvarlama", oncelik: 1 },
  { no: 3, kod: "M.4.1.1.4", ders: "mat", unite: "Sayılar ve Nicelikler", metin: "Doğal sayıları karşılaştırır ve sıralar.", uretec: "siralama", oncelik: 1 },
  { no: 4, kod: "M.4.1.2.1", ders: "mat", unite: "Sayılar ve Nicelikler", metin: "En çok dört basamaklı doğal sayılarla toplama işlemi yapar (eldeli).", uretec: "toplama", odak: 1, oncelik: 0 },
  { no: 5, kod: "M.4.1.2.2", ders: "mat", unite: "Sayılar ve Nicelikler", metin: "En çok dört basamaklı doğal sayılarla çıkarma işlemi yapar (onluk bozma).", uretec: "cikarma", odak: 2, oncelik: 0 },
  { no: 6, kod: "M.4.1.2.3", ders: "mat", unite: "Sayılar ve Nicelikler", metin: "Toplama ve çıkarma işlemini gerektiren problemleri çözer.", uretec: "toplamaCikarmaProblem", odak: 1, oncelik: 1 },
  { no: 7, kod: "M.4.1.3.1", ders: "mat", unite: "Sayılar ve Nicelikler", metin: "En çok üç basamaklı doğal sayıyı en çok iki basamaklı doğal sayıyla çarpar.", uretec: "carpma", odak: 3, oncelik: 0 },
  { no: 8, kod: "M.4.1.3.2", ders: "mat", unite: "Sayılar ve Nicelikler", metin: "Çarpma işlemini gerektiren problemleri çözer.", uretec: "carpmaProblem", odak: 3, oncelik: 1 },
  { no: 9, kod: "M.4.1.3.3", ders: "mat", unite: "Sayılar ve Nicelikler", metin: "En çok dört basamaklı doğal sayıyı en çok iki basamaklı doğal sayıya böler.", uretec: "bolme", odak: 4, oncelik: 1 },
  { no: 10, kod: "M.4.1.3.4", ders: "mat", unite: "Sayılar ve Nicelikler", metin: "Bölme işlemini gerektiren problemleri çözer.", uretec: "bolmeProblem", odak: 4, oncelik: 1 },
  { no: 11, kod: "M.4.1.4.1", ders: "mat", unite: "Sayılar ve Nicelikler", metin: "Birim kesirleri ve bütünün kesirle gösterimini kavrar (payda 10, 100 dahil).", uretec: "kesirTanima", oncelik: 2 },
  { no: 12, kod: "M.4.1.4.2", ders: "mat", unite: "Sayılar ve Nicelikler", metin: "Paydaları eşit kesirleri karşılaştırır, toplar ve çıkarır.", uretec: "kesirIslem", oncelik: 2 },
  { no: 13, kod: "M.4.1.5.1", ders: "mat", unite: "Sayılar ve Nicelikler", metin: "Ondalık gösterimi (onda bir, yüzde bir) tanır ve okur.", uretec: "ondalik", oncelik: 2 },
  { no: 14, kod: "M.4.2.1.1", ders: "mat", unite: "Geometri", metin: "Açıyı tanır, dik, dar ve geniş açıları ayırt eder.", uretec: "aci", oncelik: 2 },
  { no: 15, kod: "M.4.3.1.1", ders: "mat", unite: "Ölçme", metin: "Çevre uzunluğunu hesaplar (dikdörtgen, kare).", uretec: "cevre", oncelik: 1 },
  { no: 16, kod: "M.4.3.2.1", ders: "mat", unite: "Ölçme", metin: "Alan ölçüsünü birimkare ile açıklar ve dikdörtgenin alanını hesaplar.", uretec: "alan", oncelik: 1 },
  { no: 17, kod: "M.4.3.3.1", ders: "mat", unite: "Ölçme", metin: "Zaman ölçülerini (saat, dakika, saniye) ilişkilendirir.", uretec: "zaman", oncelik: 2 },
  { no: 18, kod: "M.4.3.4.1", ders: "mat", unite: "Ölçme", metin: "Uzunluk, kütle ve sıvı ölçü birimlerini (km, m, cm; kg, g; L, mL) dönüştürür.", uretec: "birimDonusum", oncelik: 1 },
  { no: 19, kod: "M.4.4.1.1", ders: "mat", unite: "Veri", metin: "Sütun grafiği ve tablo verilerini yorumlar.", uretec: "grafik", oncelik: 2 },

  // ---- TÜRKÇE ----
  { no: 40, kod: "T.4.1.1", ders: "turkce", unite: "Dinleme", metin: "Dinlediklerinin konusunu ve ana fikrini belirler.", uretec: "banka", oncelik: 2 },
  { no: 41, kod: "T.4.2.1", ders: "turkce", unite: "Konuşma", metin: "Hazırlıksız konuşma yapar, kelimeleri yerinde ve doğru kullanır.", uretec: "banka", oncelik: 2 },
  { no: 42, kod: "T.4.3.4", ders: "turkce", unite: "Okuma", metin: "Bağlamdan hareketle bilmediği kelimelerin anlamını tahmin eder.", uretec: "banka", oncelik: 1 },
  { no: 43, kod: "T.4.3.5", ders: "turkce", unite: "Okuma", metin: "Kelimelerin eş anlamlılarını ve zıt anlamlılarını bulur.", uretec: "banka", oncelik: 0 },
  { no: 44, kod: "T.4.3.8", ders: "turkce", unite: "Okuma", metin: "Deyimlerin ve atasözlerinin anlamını açıklar.", uretec: "banka", oncelik: 1 },
  { no: 45, kod: "T.4.3.14", ders: "turkce", unite: "Okuma", metin: "Okuduğu metindeki olay, yer, zaman ve kişileri belirler.", uretec: "banka", oncelik: 0 },
  { no: 46, kod: "T.4.3.17", ders: "turkce", unite: "Okuma", metin: "Metnin konusunu ve ana fikrini belirler.", uretec: "banka", oncelik: 0 },
  { no: 47, kod: "T.4.3.19", ders: "turkce", unite: "Okuma", metin: "Okuduğu metinle ilgili soruları (neden-sonuç) cevaplar.", uretec: "banka", oncelik: 0 },
  { no: 48, kod: "T.4.4.2", ders: "turkce", unite: "Yazma", metin: "Noktalama işaretlerini (nokta, virgül, soru, ünlem) yerinde kullanır.", uretec: "banka", oncelik: 1 },
  { no: 49, kod: "T.4.4.9", ders: "turkce", unite: "Yazma", metin: "Büyük harflerin ve yazım kurallarının kullanımını uygular.", uretec: "banka", oncelik: 1 },
  { no: 50, kod: "T.4.4.10", ders: "turkce", unite: "Yazma", metin: "Sözcükte ve cümlede anlam ilişkilerini (isim, sıfat, eylem) ayırt eder.", uretec: "banka", oncelik: 1 },

  // ---- FEN BİLİMLERİ ----
  { no: 80, kod: "F.4.1.1.1", ders: "fen", unite: "Yer Kabuğunun Gizemi", metin: "Dünya'nın yapısını ve yer kabuğunu tanır; depremi ve nedenini açıklar.", uretec: "banka", oncelik: 0 },
  { no: 81, kod: "F.4.1.2.1", ders: "fen", unite: "Besinlerimiz", metin: "Besin gruplarını ve dengeli beslenmenin önemini açıklar.", uretec: "banka", oncelik: 0 },
  { no: 82, kod: "F.4.2.1.1", ders: "fen", unite: "Kuvvetin Etkileri", metin: "Kuvvetin cisimlerin hareketine ve şekline etkisini örneklerle açıklar.", uretec: "banka", oncelik: 0 },
  { no: 83, kod: "F.4.2.2.1", ders: "fen", unite: "Kuvvetin Etkileri", metin: "Sürtünme kuvvetinin hareketi nasıl etkilediğini açıklar.", uretec: "banka", oncelik: 1 },
  { no: 84, kod: "F.4.3.1.1", ders: "fen", unite: "Maddenin Doğası", metin: "Maddenin katı, sıvı, gaz hallerini ve özelliklerini karşılaştırır.", uretec: "banka", oncelik: 0 },
  { no: 85, kod: "F.4.3.2.1", ders: "fen", unite: "Maddenin Doğası", metin: "Isının etkisiyle maddenin hal değiştirmesini (erime, buharlaşma, donma) açıklar.", uretec: "banka", oncelik: 1 },
  { no: 86, kod: "F.4.4.1.1", ders: "fen", unite: "Aydınlatma ve Ses Teknolojileri", metin: "Işık kaynaklarını ve ışığın yayılmasını açıklar.", uretec: "banka", oncelik: 1 },
  { no: 87, kod: "F.4.4.2.1", ders: "fen", unite: "Aydınlatma ve Ses Teknolojileri", metin: "Sesin kaynaklarını ve yayılmasını (katı, sıvı, gaz ortamda) açıklar.", uretec: "banka", oncelik: 1 },
  { no: 88, kod: "F.4.5.1.1", ders: "fen", unite: "İnsan ve Çevre", metin: "Canlıların çevreyle ilişkisini ve çevre sorunlarını (afet sonrası dahil) açıklar.", uretec: "banka", oncelik: 2 },
  { no: 89, kod: "F.4.6.1.1", ders: "fen", unite: "Basit Elektrik Devreleri", metin: "Pil, ampul ve kablo ile basit bir elektrik devresi kurulumunu açıklar.", uretec: "banka", oncelik: 1 },
];

/** no → kazanım */
export function kazanimBul(no: number): Kazanim | undefined {
  return KAZANIMLAR.find((k) => k.no === no);
}

/** Bir dersin kazanımları, isteğe bağlı olarak en yüksek öncelik düzeyine kadar (0 = en önemli) */
export function dersKazanimlari(ders: Ders, enAzOncelik: 0 | 1 | 2 = 2): Kazanim[] {
  return KAZANIMLAR.filter((k) => k.ders === ders && k.oncelik <= enAzOncelik);
}

/** `odak` parametresine (1–4) karşılık gelen matematik kazanımları */
export function odakKazanimlari(odak: Odak): Kazanim[] {
  return odak === 0 ? [] : KAZANIMLAR.filter((k) => k.ders === "mat" && k.odak === odak);
}
