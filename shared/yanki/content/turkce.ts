import type { BankItem, BankSkill } from "./types";

/** 4. sınıf Türkçe konu başlıkları. MEB kazanım kodlarıyla eşleştirme M3'te yapılacak (mebKodu eklenecek). */
export const TURKCE_SKILLS: BankSkill[] = [
  { id: "turkce-sozcuk-anlami", no: 101, subject: "turkce", title: "Eş anlamlı, zıt anlamlı sözcükler, deyim ve atasözü" },
  { id: "turkce-dil-bilgisi", no: 102, subject: "turkce", title: "Sözcük türleri, hece, kök ve ek" },
  { id: "turkce-yazim-noktalama", no: 103, subject: "turkce", title: "Yazım kuralları ve noktalama işaretleri" },
  { id: "turkce-okuma-anlama", no: 104, subject: "turkce", title: "Okuduğunu anlama" },
];

export const TURKCE_ITEMS: BankItem[] = [
  {
    id: "tr-zit-sicak",
    skill: "turkce-sozcuk-anlami",
    text: "“Sıcak” sözcüğünün zıt (karşıt) anlamlısı hangisidir?",
    answer: "soğuk",
    explanation: "Sıcağın tam karşıtı soğuktur.",
    wrong: [
      { text: "ılık", errorType: "ara-deger", hint: "Ilık, sıcakla soğuğun arasındadır. Zıt anlam, tam karşıt demektir." },
      { text: "kaynar", errorType: "es-anlam-karisti", hint: "Kaynar, sıcaktan da sıcaktır. Biz sıcağın tersini arıyoruz." },
      { text: "yanık", errorType: "alakasiz", hint: "Yanık sıcakla ilgili bir sözcük. Sıcağın tersi olan bir sözcük bul." },
    ],
  },
  {
    id: "tr-es-cesur",
    skill: "turkce-sozcuk-anlami",
    text: "“Cesur” sözcüğünün eş (aynı) anlamlısı hangisidir?",
    answer: "yürekli",
    explanation: "Cesur ile yürekli aynı anlama gelir.",
    wrong: [
      { text: "korkak", errorType: "zit-es-karisti", hint: "Korkak, cesurun tersidir. Eş anlamlı, aynı anlama gelen sözcüktür." },
      { text: "çalışkan", errorType: "alakasiz", hint: "Çalışkan başka bir özelliği anlatır. Cesur, korkusuz kişi demektir." },
      { text: "yorgun", errorType: "alakasiz", hint: "Yorgun, cesurla ilgili değil. Korkusuz kişiyi anlatan sözcüğü bul." },
    ],
  },
  {
    id: "tr-atasozu-damla",
    skill: "turkce-sozcuk-anlami",
    text: "“Damlaya damlaya göl olur.” atasözünün anlamı hangisidir?",
    answer: "Az az biriktirilen şeyler zamanla çok olur.",
    explanation: "Küçük şeyler biriktikçe büyük bir şey olur.",
    wrong: [
      { text: "Yağmur yağınca göller dolar.", errorType: "kelime-anlami", hint: "Atasözü sadece yağmurdan söz etmiyor. Damlanın neyi anlattığını düşün." },
      { text: "Su israf edilmemelidir.", errorType: "yanlis-cikarim", hint: "Atasözünde israftan değil, birikmekten söz ediliyor." },
      { text: "Göllerde çok balık olur.", errorType: "kelime-anlami", hint: "Atasözü gölü gerçek anlamıyla anlatmıyor. Damla ne demek olabilir?" },
    ],
  },
  {
    id: "tr-deyim-goz",
    skill: "turkce-sozcuk-anlami",
    text: "“Gözü gibi bakmak” deyimi ne anlama gelir?",
    answer: "Çok özenle korumak",
    explanation: "Gözü gibi bakmak, bir şeyi çok değerli bilip özenle korumaktır.",
    wrong: [
      { text: "Gözünü hiç kırpmadan bakmak", errorType: "kelime-anlami", hint: "Deyimler sözcüğün gerçek anlamından farklı bir anlam taşır. Gözümüzü nasıl korursak?" },
      { text: "Gözüne bir şey kaçırmak", errorType: "kelime-anlami", hint: "Burada göz bir benzetme. Gözümüz bizim için ne kadar değerli?" },
      { text: "Gözlerini dinlendirmek", errorType: "kelime-anlami", hint: "Deyim gözümüzü dinlendirmekten söz etmiyor. Değerli bir şeye nasıl davranırız?" },
    ],
  },
  {
    id: "tr-hece-kelebek",
    skill: "turkce-dil-bilgisi",
    text: "“Kelebek” sözcüğü kaç heceden oluşur?",
    answer: "3",
    explanation: "ke-le-bek: üç hece.",
    wrong: [
      { text: "2", errorType: "hece-eksik", hint: "Her ünlü (sesli) harf bir hece yapar. Sözcükte üç tane e var, tekrar say." },
      { text: "4", errorType: "hece-fazla", hint: "Heceyi ünlü harfler belirler. Ünlüleri tek tek say: e, e, e." },
      { text: "7", errorType: "harf-say", hint: "7 harf sayısı. Biz heceleri soruyoruz: ünlü sayısı kadar hece vardır." },
    ],
  },
  {
    id: "tr-fiil-ece",
    skill: "turkce-dil-bilgisi",
    text: "“Ece kitabını masaya koydu.” cümlesinde fiil (eylem) hangisidir?",
    answer: "koydu",
    explanation: "Koydu, yapılan işi bildirir; bu yüzden fiildir.",
    wrong: [
      { text: "Ece", errorType: "isim-fiil", hint: "Ece bir kişinin adıdır. Fiil, cümlede yapılan işi anlatır." },
      { text: "kitabını", errorType: "isim-fiil", hint: "Kitap bir varlığın adıdır. Ece ne yaptı? Yapılan işi bul." },
      { text: "masaya", errorType: "isim-fiil", hint: "Masa bir eşyanın adıdır. Cümlede yapılan işi gösteren sözcüğü ara." },
    ],
  },
  {
    id: "tr-sifat-balon",
    skill: "turkce-dil-bilgisi",
    text: "“Kırmızı balon uçtu.” cümlesinde sıfat (niteleyen sözcük) hangisidir?",
    answer: "kırmızı",
    explanation: "Kırmızı, balonun nasıl olduğunu anlatır; bu yüzden sıfattır.",
    wrong: [
      { text: "balon", errorType: "isim-sifat", hint: "Balon bir varlığın adıdır. Sıfat, o varlığın nasıl olduğunu anlatır." },
      { text: "uçtu", errorType: "fiil-sifat", hint: "Uçtu, yapılan iştir. Sıfat bir şeyin rengini ya da özelliğini anlatır." },
      { text: "Hiçbiri", errorType: "dikkatsizlik", hint: "Cümlede balonun rengini anlatan bir sözcük var. Tekrar oku." },
    ],
  },
  {
    id: "tr-cogul-kitap",
    skill: "turkce-dil-bilgisi",
    text: "“Kitap” sözcüğünün çoğul (birden fazla) hâli hangisidir?",
    answer: "kitaplar",
    explanation: "Çoğul eki -lar/-ler’dir. Kitap sözcüğünün son ünlüsü a olduğu için -lar gelir.",
    wrong: [
      { text: "kitapler", errorType: "unlu-uyumu", hint: "Kitap sözcüğünün son ünlüsü a. -ler değil, a ile uyumlu olan eki seç." },
      { text: "kitapçı", errorType: "yanlis-ek", hint: "-çı eki meslek bildirir, çoğul yapmaz. Çoğul eki -lar ya da -ler’dir." },
      { text: "kitabı", errorType: "yanlis-ek", hint: "-ı eki sözcüğü çoğul yapmaz. Birden fazla kitabı anlatan sözcüğü bul." },
    ],
  },
  {
    id: "tr-kok-gozluk",
    skill: "turkce-dil-bilgisi",
    text: "“Gözlük” sözcüğünün kökü hangisidir?",
    answer: "göz",
    explanation: "Gözlük = göz + -lük. Kök, anlamlı en küçük parçadır.",
    wrong: [
      { text: "gözl", errorType: "kok-yanlis", hint: "Kök anlamlı bir parçadır. “gözl” bir şey ifade etmiyor." },
      { text: "lük", errorType: "kok-ek-karisti", hint: "Lük sözcüğün sonuna gelen bir ektir. Kök, ekten önceki anlamlı parçadır." },
      { text: "gözlü", errorType: "kok-yanlis", hint: "Kök, sözcüğü eklerinden ayırınca kalan anlamlı parçadır. Eki tam ayır." },
    ],
  },
  {
    id: "tr-yazim-yanlis",
    skill: "turkce-yazim-noktalama",
    text: "Aşağıdakilerden hangisi doğru yazılmıştır?",
    answer: "yanlış",
    explanation: "Doğru yazılış “yanlış”tır.",
    wrong: [
      { text: "yalnış", errorType: "harf-karisti", hint: "Sözcüğü yalnız ile karıştırmış olabilirsin. Doğrusu n ve l sırasına dikkat et." },
      { text: "yanlıs", errorType: "harf-karisti", hint: "Sözcüğün sonunda s değil ş sesi var. Okurken sonuna dikkat et." },
      { text: "yenlış", errorType: "harf-karisti", hint: "İlk hecedeki ünlüye dikkat et. “Yan” sözcüğünü düşün." },
    ],
  },
  {
    id: "tr-noktalama-soru",
    skill: "turkce-yazim-noktalama",
    text: "“Yarın bize gelecek misin” cümlesinin sonuna hangi işaret konur?",
    answer: "?",
    explanation: "Soru bildiren cümlenin sonuna soru işareti (?) konur.",
    wrong: [
      { text: ".", errorType: "noktalama", hint: "Nokta bildirme cümlelerinin sonuna konur. Bu cümle bir soru soruyor." },
      { text: "!", errorType: "noktalama", hint: "Ünlem sevinç, şaşkınlık gibi duygularda kullanılır. Bu cümle soru soruyor." },
      { text: ",", errorType: "noktalama", hint: "Virgül cümleyi bitirmez. Cümlenin sonuna konacak işareti seç." },
    ],
  },
  {
    id: "tr-noktalama-nokta",
    skill: "turkce-yazim-noktalama",
    text: "“Ali okula gitti” cümlesinin sonuna hangi işaret konur?",
    answer: ".",
    explanation: "Bir olayı bildiren cümlenin sonuna nokta (.) konur.",
    wrong: [
      { text: "?", errorType: "noktalama", hint: "Soru işareti soru cümlelerinin sonuna konur. Bu cümle bir olayı bildiriyor." },
      { text: "!", errorType: "noktalama", hint: "Ünlem duygu bildirir. Bu cümle sadece bilgi veriyor." },
      { text: ",", errorType: "noktalama", hint: "Virgül cümleyi bitirmez. Cümleyi bitiren işareti seç." },
    ],
  },
  {
    id: "tr-okuma-ali",
    skill: "turkce-okuma-anlama",
    text: "Ali sabah erken kalktı. Elini yüzünü yıkadı, kahvaltı yaptı ve okula gitti.\nAli kahvaltıdan sonra ne yaptı?",
    answer: "Okula gitti.",
    explanation: "Metinde kahvaltıdan sonra Ali’nin okula gittiği yazıyor.",
    wrong: [
      { text: "Elini yüzünü yıkadı.", errorType: "sira-karisti", hint: "Elini yüzünü kahvaltıdan önce yıkadı. Metinde sıraya dikkat et." },
      { text: "Erken kalktı.", errorType: "sira-karisti", hint: "Erken kalkmak ilk yaptığı iş. Kahvaltıdan sonrasını ara." },
      { text: "Yeniden uyudu.", errorType: "metinde-yok", hint: "Metinde böyle bir şey yazmıyor. Cevabı metinden bul." },
    ],
  },
  {
    id: "tr-okuma-sira",
    skill: "turkce-okuma-anlama",
    text: "Aşağıdaki sözcüklerden hangisi alfabe sırasına göre en başta gelir?",
    answer: "armut",
    explanation: "Alfabede a harfi diğer harflerden önce gelir.",
    wrong: [
      { text: "elma", errorType: "alfabe-sirasi", hint: "e, alfabede a’dan sonra gelir. İlk harflere bak." },
      { text: "kiraz", errorType: "alfabe-sirasi", hint: "k harfi alfabenin ortalarında. İlk harfi a ile karşılaştır." },
      { text: "üzüm", errorType: "alfabe-sirasi", hint: "ü harfi alfabenin sonlarında. Başa en yakın harfi bul." },
    ],
  },
];
