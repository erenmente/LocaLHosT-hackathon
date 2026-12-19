/**
 * MEB 4. sınıf kazanımları (Matematik, Türkçe, Fen Bilimleri) için seed verisi.
 * Saf TypeScript, bağımlılık yok. Telafi paketindeki `kazanim` parametresi `no` alanına karşılık gelir (1–255).
 * Soru üreteçleri ve hata teşhisi `uretec` alanıyla bu kodlara bağlanır.
 * Kodlar MEB 2018 Öğretim Programı biçimindedir; metinler kısaltılmıştır.
 * `dogrulandi: true` olanlar MEB 4. sınıf konu-kazanım tablosuyla karşılaştırıldı. Matematikteki dört işlem kodları
 * motorla (shared/yanki/content/kazanimlar.ts) aynıdır: toplama M.4.1.2.1, çıkarma M.4.1.3.1, çarpma M.4.1.4.1, bölme M.4.1.5.1.
 * Fen kodları (F.4.3.1.1, F.4.4.3.1, F.4.7.1.1) MEB 2018 Fen Bilimleri 4. sınıf programı kopyalarıyla doğrulandı
 * (Sakarya ÖDM fen4.pdf, MEB okul sitesi fenbilgisidersi4.pdf). Not: eski F.4.4.1.1 ve F.4.6.1.1 kodları yanlıştı (F.4.6 = İnsan ve Çevre).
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
  /** Kod ve metin MEB tablosundan doğrulandı mı (false: hafızadan, kontrol edilmeli) */
  dogrulandi: boolean;
};

export const DERS_ADI: Record<Ders, string> = { mat: "Matematik", turkce: "Türkçe", fen: "Fen Bilimleri" };

export const KAZANIMLAR: Kazanim[] = [
  { no: 1, kod: "M.4.1.1.1", ders: "mat", unite: "Doğal Sayılar", metin: "4, 5 ve 6 basamaklı doğal sayıları okur ve yazar.", uretec: "sayiOkuma", oncelik: 1, dogrulandi: true },
  { no: 2, kod: "M.4.1.1.3", ders: "mat", unite: "Doğal Sayılar", metin: "Sayıların bölük, basamak ve basamak değerlerini belirler.", uretec: "basamakDegeri", oncelik: 1, dogrulandi: true },
  { no: 3, kod: "M.4.1.1.5", ders: "mat", unite: "Doğal Sayılar", metin: "Doğal sayıları büyük/küçük sembolleriyle karşılaştırır ve sıralar.", uretec: "siralama", oncelik: 1, dogrulandi: true },
  { no: 4, kod: "M.4.1.1.6", ders: "mat", unite: "Doğal Sayılar", metin: "Verilen kurala göre sayı örüntüsü oluşturur ve kuralı açıklar.", uretec: "oruntu", oncelik: 2, dogrulandi: true },
  { no: 5, kod: "M.4.1.2.1", ders: "mat", unite: "Toplama İşlemi", metin: "En çok dört basamaklı sayılarla toplama işlemi yapar (eldeli).", uretec: "top", odak: 1, oncelik: 0, dogrulandi: true },
  { no: 6, kod: "M.4.1.2.2", ders: "mat", unite: "Toplama İşlemi", metin: "İki doğal sayının toplamını tahmin eder, sonucu tahminle karşılaştırır.", uretec: "toplamaTahmin", odak: 1, oncelik: 2, dogrulandi: true },
  { no: 7, kod: "M.4.1.2.3", ders: "mat", unite: "Toplama İşlemi", metin: "En çok dört basamaklı sayıları 100'ün katlarıyla zihinden toplar.", uretec: "zihinToplama", odak: 1, oncelik: 2, dogrulandi: true },
  { no: 8, kod: "M.4.1.3.1", ders: "mat", unite: "Çıkarma İşlemi", metin: "En çok dört basamaklı sayılarla çıkarma işlemi yapar (onluk bozma).", uretec: "cik", odak: 2, oncelik: 0, dogrulandi: true },
  { no: 9, kod: "M.4.1.3.2", ders: "mat", unite: "Çıkarma İşlemi", metin: "Üç basamaklı sayılardan 10'un ve 100'ün katlarını zihinden çıkarır.", uretec: "zihinCikarma", odak: 2, oncelik: 2, dogrulandi: true },
  { no: 10, kod: "M.4.1.4.1", ders: "mat", unite: "Çarpma İşlemi", metin: "En çok üç basamaklı sayıyı en çok iki basamaklı sayıyla çarpar.", uretec: "carp", odak: 3, oncelik: 0, dogrulandi: true },
  { no: 11, kod: "M.4.1.5.1", ders: "mat", unite: "Bölme İşlemi", metin: "Üç basamaklı sayıyı en çok iki basamaklı sayıya böler.", uretec: "bol", odak: 4, oncelik: 0, dogrulandi: true },
  { no: 21, kod: "M.4.1.5.2", ders: "mat", unite: "Bölme İşlemi", metin: "En çok dört basamaklı sayıyı bir basamaklı sayıya böler.", uretec: "bol", odak: 4, oncelik: 1, dogrulandi: true },
  { no: 12, kod: "M.4.1.6.1", ders: "mat", unite: "Kesirler", metin: "Basit, bileşik ve tam sayılı kesirleri tanır ve gösterir.", uretec: "M.4.1.6.1", oncelik: 1, dogrulandi: true },
  { no: 16, kod: "M.4.1.6.2", ders: "mat", unite: "Kesirler", metin: "Birim kesirleri sıralar.", uretec: "M.4.1.6.2", oncelik: 2, dogrulandi: true },
  { no: 17, kod: "M.4.1.6.3", ders: "mat", unite: "Kesirler", metin: "Bir çokluğun belirtilen kesri kadarını bulur.", uretec: "M.4.1.6.3", oncelik: 1, dogrulandi: true },
  { no: 18, kod: "M.4.1.6.4", ders: "mat", unite: "Kesirler", metin: "Paydaları eşit en çok üç kesri karşılaştırır ve sıralar.", uretec: "M.4.1.6.4", oncelik: 1, dogrulandi: true },
  { no: 19, kod: "M.4.1.7.1", ders: "mat", unite: "Kesirler", metin: "Paydaları eşit kesirlerle toplama ve çıkarma yapar.", uretec: "M.4.1.7.1", oncelik: 1, dogrulandi: true },
  { no: 20, kod: "M.4.1.7.2", ders: "mat", unite: "Kesirler", metin: "Kesir problemlerini çözer.", uretec: "M.4.1.7.2", oncelik: 2, dogrulandi: true },
  { no: 13, kod: "M.4.3.2.1", ders: "mat", unite: "Ölçme", metin: "Kare ve dikdörtgenin çevresi ile kenar uzunlukları arasındaki ilişkiyi açıklar.", uretec: "cevre", oncelik: 1, dogrulandi: true },
  { no: 14, kod: "M.4.3.3.2", ders: "mat", unite: "Ölçme", metin: "Kare ve dikdörtgenin alanını toplama ve çarpma ile ilişkilendirir.", uretec: "alan", oncelik: 1, dogrulandi: true },
  { no: 15, kod: "M.4.3.1.2", ders: "mat", unite: "Ölçme", metin: "Uzunluk birimlerini birbirine dönüştürür (mm–cm, cm–m, m–km).", uretec: "M.4.3.1.2", oncelik: 2, dogrulandi: true },
  { no: 22, kod: "M.4.3.2.3", ders: "mat", unite: "Ölçme", metin: "Şekillerin çevre uzunluklarını hesaplamayı gerektiren problemleri çözer.", uretec: "cevreProblemi", oncelik: 2, dogrulandi: true },
  { no: 23, kod: "M.4.3.4.1", ders: "mat", unite: "Ölçme", metin: "Zaman ölçme birimleri arasındaki ilişkileri açıklar.", uretec: "M.4.3.4.1", oncelik: 2, dogrulandi: true },
  { no: 24, kod: "M.4.1.3.4", ders: "mat", unite: "Çıkarma İşlemi", metin: "Doğal sayılarla toplama ve çıkarma gerektiren problemleri çözer.", uretec: "M.4.1.3.4", oncelik: 2, dogrulandi: true },
  { no: 40, kod: "T.4.1.7", ders: "turkce", unite: "Dinleme", metin: "Dinlediklerine ya da izlediklerine yönelik soruları cevaplar.", uretec: "banka", oncelik: 2, dogrulandi: true },
  { no: 41, kod: "T.4.3.6", ders: "turkce", unite: "Okuma", metin: "Kelimelerin eş anlamlılarını bulur.", uretec: "banka", oncelik: 0, dogrulandi: true },
  { no: 42, kod: "T.4.3.7", ders: "turkce", unite: "Okuma", metin: "Kelimelerin zıt anlamlılarını bulur.", uretec: "banka", oncelik: 0, dogrulandi: true },
  { no: 43, kod: "T.4.3.11", ders: "turkce", unite: "Okuma", metin: "Deyim ve atasözlerinin metnin anlamına katkısını kavrar.", uretec: "banka", oncelik: 1, dogrulandi: true },
  { no: 44, kod: "T.4.3.12", ders: "turkce", unite: "Okuma", metin: "Bağlamdan yararlanarak bilinmeyen kelimelerin anlamını tahmin eder.", uretec: "banka", oncelik: 0, dogrulandi: true },
  { no: 45, kod: "T.4.3.17", ders: "turkce", unite: "Okuma", metin: "Metnin ana fikrini veya ana duygusunu belirler.", uretec: "banka", oncelik: 0, dogrulandi: true },
  { no: 46, kod: "T.4.3.18", ders: "turkce", unite: "Okuma", metin: "Okuduğu metinle ilgili soruları cevaplar.", uretec: "banka", oncelik: 0, dogrulandi: true },
  { no: 47, kod: "T.4.3.20", ders: "turkce", unite: "Okuma", metin: "Metindeki hikâye unsurlarını (yer, zaman, kişi, olay) belirler.", uretec: "banka", oncelik: 1, dogrulandi: true },
  { no: 48, kod: "T.4.3.22", ders: "turkce", unite: "Okuma", metin: "Şekil, sembol ve işaretlerin anlamlarını kavrar.", uretec: "banka", oncelik: 2, dogrulandi: true },
  { no: 49, kod: "T.4.3.26", ders: "turkce", unite: "Okuma", metin: "Metindeki gerçek ve hayalî ögeleri ayırt eder.", uretec: "banka", oncelik: 2, dogrulandi: true },
  { no: 50, kod: "T.4.3.34", ders: "turkce", unite: "Okuma", metin: "Grafik, tablo ve çizelgelerle ilgili soruları cevaplar.", uretec: "banka", oncelik: 2, dogrulandi: true },
  { no: 51, kod: "T.4.4.10", ders: "turkce", unite: "Yazma", metin: "Büyük harfleri ve noktalama işaretlerini uygun yerlerde kullanır.", uretec: "banka", oncelik: 1, dogrulandi: true },
  { no: 80, kod: "F.4.1.1.1", ders: "fen", unite: "Yer Kabuğu ve Dünya'nın Hareketleri", metin: "Yer kabuğunun kara tabakasının kayaçlardan oluştuğunu belirtir.", uretec: "banka", oncelik: 1, dogrulandi: true },
  { no: 81, kod: "F.4.1.1.2", ders: "fen", unite: "Yer Kabuğu ve Dünya'nın Hareketleri", metin: "Kayaçlarla madenleri ilişkilendirir, kayaçların ham madde olarak önemini tartışır.", uretec: "banka", oncelik: 2, dogrulandi: true },
  { no: 82, kod: "F.4.1.1.3", ders: "fen", unite: "Yer Kabuğu ve Dünya'nın Hareketleri", metin: "Fosillerin oluşumunu açıklar.", uretec: "banka", oncelik: 2, dogrulandi: true },
  { no: 83, kod: "F.4.1.2.1", ders: "fen", unite: "Yer Kabuğu ve Dünya'nın Hareketleri", metin: "Dünya'nın dönme ve dolanma hareketleri arasındaki farkı açıklar.", uretec: "banka", oncelik: 1, dogrulandi: true },
  { no: 84, kod: "F.4.1.2.2", ders: "fen", unite: "Yer Kabuğu ve Dünya'nın Hareketleri", metin: "Dünya'nın hareketleri sonucu oluşan olayları (gece-gündüz, mevsimler) açıklar.", uretec: "banka", oncelik: 1, dogrulandi: true },
  { no: 85, kod: "F.4.2.1.1", ders: "fen", unite: "Besinlerimiz", metin: "Canlı yaşamı ile besin içerikleri arasındaki ilişkiyi açıklar.", uretec: "banka", oncelik: 0, dogrulandi: true },
  { no: 86, kod: "F.4.2.1.2", ders: "fen", unite: "Besinlerimiz", metin: "Su ve minerallerin bütün besinlerde bulunduğu çıkarımını yapar.", uretec: "banka", oncelik: 2, dogrulandi: true },
  { no: 87, kod: "F.4.2.1.3", ders: "fen", unite: "Besinlerimiz", metin: "Sağlıklı yaşam için besinlerin tazeliğinin ve doğallığının önemini tartışır.", uretec: "banka", oncelik: 1, dogrulandi: true },
  { no: 88, kod: "F.4.2.1.4", ders: "fen", unite: "Besinlerimiz", metin: "İnsan sağlığı ile dengeli beslenmeyi ilişkilendirir.", uretec: "banka", oncelik: 0, dogrulandi: true },
  { no: 89, kod: "F.4.3.1.1", ders: "fen", unite: "Kuvvetin Etkileri", metin: "Kuvvetin, cisimlere hareket kazandırmasına ve cisimlerin şekillerini değiştirmesine yönelik deneyler yapar.", uretec: "banka", oncelik: 1, dogrulandi: true },
  { no: 90, kod: "F.4.4.3.1", ders: "fen", unite: "Maddenin Özellikleri", metin: "Maddelerin hâllerine ait temel özellikleri karşılaştırır.", uretec: "banka", oncelik: 1, dogrulandi: true },
  { no: 91, kod: "F.4.7.1.1", ders: "fen", unite: "Basit Elektrik Devreleri", metin: "Basit elektrik devresini oluşturan devre elemanlarını işlevleri ile tanır.", uretec: "banka", oncelik: 2, dogrulandi: true },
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
