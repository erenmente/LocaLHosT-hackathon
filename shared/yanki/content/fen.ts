import type { BankItem, BankSkill } from "./types";

/** 4. sınıf Fen Bilimleri konu başlıkları. MEB kazanım kodlarıyla eşleştirme M3'te yapılacak (mebKodu eklenecek). */
export const FEN_SKILLS: BankSkill[] = [
  { id: "fen-yer-kabugu", no: 151, subject: "fen", title: "Yer kabuğu ve fosiller" },
  { id: "fen-besinler", no: 152, subject: "fen", title: "Besinler ve dengeli beslenme" },
  { id: "fen-kuvvet", no: 153, subject: "fen", title: "Kuvvet: itme, çekme, sürtünme" },
  { id: "fen-madde", no: 154, subject: "fen", title: "Maddenin hâlleri" },
  { id: "fen-isik-ses", no: 155, subject: "fen", title: "Işık ve ses" },
  { id: "fen-elektrik", no: 156, subject: "fen", title: "Basit elektrik devreleri" },
  { id: "fen-cevre", no: 157, subject: "fen", title: "İnsan ve çevre" },
];

export const FEN_ITEMS: BankItem[] = [
  {
    id: "fen-yerkabugu-katman",
    skill: "fen-yer-kabugu",
    text: "Dünya’nın üzerinde yaşadığımız, en dıştaki katmanına ne denir?",
    answer: "Yer kabuğu",
    explanation: "Üzerinde yaşadığımız en dış katmana yer kabuğu denir.",
    wrong: [
      { text: "Manto", errorType: "katman-karisti", hint: "Manto, yer kabuğunun altındadır ve çok sıcaktır. Biz en dıştakini arıyoruz." },
      { text: "Çekirdek", errorType: "katman-karisti", hint: "Çekirdek Dünya’nın tam merkezidir. En dış katmanı bul." },
      { text: "Atmosfer", errorType: "katman-karisti", hint: "Atmosfer Dünya’yı saran gazlardır. Üzerinde yürüdüğümüz katmanı düşün." },
    ],
  },
  {
    id: "fen-fosil",
    skill: "fen-yer-kabugu",
    text: "Milyonlarca yıl önce yaşamış canlıların kayaçlarda kalan izlerine ne denir?",
    answer: "Fosil",
    explanation: "Eski canlıların taşlaşmış kalıntı ve izlerine fosil denir.",
    wrong: [
      { text: "Maden", errorType: "kavram-karisti", hint: "Maden, yer kabuğundan çıkarılan demir, altın gibi maddelerdir. Canlı izi değildir." },
      { text: "Kum", errorType: "kavram-karisti", hint: "Kum çok küçük taş parçalarıdır. Eski canlıların izini anlatan sözcüğü bul." },
      { text: "Toprak", errorType: "kavram-karisti", hint: "Toprak bitkilerin yetiştiği tabakadır. Eski canlıların izini düşün." },
    ],
  },
  {
    id: "fen-besin-sut",
    skill: "fen-besinler",
    text: "Kemik ve dişlerimizin sağlıklı gelişmesi için hangi besin daha yararlıdır?",
    answer: "Süt",
    explanation: "Süt, kemik ve dişler için gerekli kalsiyum bakımından zengindir.",
    wrong: [
      { text: "Kola", errorType: "yanlis-beslenme", hint: "Gazlı ve şekerli içecekler dişlere zarar verebilir." },
      { text: "Şeker", errorType: "yanlis-beslenme", hint: "Fazla şeker dişleri çürütebilir. Kemik ve dişleri güçlendiren besini bul." },
      { text: "Patates cipsi", errorType: "yanlis-beslenme", hint: "Cips yağlı bir atıştırmalıktır, kemikleri güçlendirmez." },
    ],
  },
  {
    id: "fen-besin-dengeli",
    skill: "fen-besinler",
    text: "Dengeli beslenmek için ne yapmalıyız?",
    answer: "Her besin grubundan yeterli ve çeşitli yemeliyiz.",
    explanation: "Vücudumuz her besinden farklı bir şey alır. Çeşitli beslenmek gerekir.",
    wrong: [
      { text: "Yalnızca sevdiğimiz yiyecekleri yemeliyiz.", errorType: "yanlis-beslenme", hint: "Sevmediğimiz ama sağlıklı besinler de vücudumuza gerekli." },
      { text: "Sadece et yemeliyiz.", errorType: "yanlis-beslenme", hint: "Tek besin grubu vücudun tüm ihtiyacını karşılamaz. Çeşit önemli." },
      { text: "Öğünleri atlamalıyız.", errorType: "yanlis-beslenme", hint: "Öğün atlamak vücudu yorar. Düzenli beslenmek gerekir." },
    ],
  },
  {
    id: "fen-kuvvet-cekme",
    skill: "fen-kuvvet",
    text: "Çekmeceyi açmak için çekmeceye hangi kuvveti uygularız?",
    answer: "Çekme",
    explanation: "Çekmeceyi kendimize doğru çekerek açarız.",
    wrong: [
      { text: "İtme", errorType: "kuvvet-yonu", hint: "İtmede cisim bizden uzaklaşır. Çekmeceyi açarken kendimize doğru getiririz." },
      { text: "Sürtünme", errorType: "kuvvet-karisti", hint: "Sürtünme hareketi zorlaştıran kuvvettir; biz onu uygulamayız. Elimizle ne yaparız?" },
      { text: "Hiçbir kuvvet uygulamayız.", errorType: "kuvvet-yok-sanmak", hint: "Çekmeceyi hareket ettirmek için kuvvet gerekir. Elimizle ne yaparız?" },
    ],
  },
  {
    id: "fen-kuvvet-surtunme",
    skill: "fen-kuvvet",
    text: "Yerde yuvarlanan bir top bir süre sonra yavaşlayıp durur. Bunun nedeni nedir?",
    answer: "Sürtünme kuvveti",
    explanation: "Top ile zemin arasındaki sürtünme topu yavaşlatır.",
    wrong: [
      { text: "Topun ağırlığının artması", errorType: "yanlis-neden", hint: "Topun ağırlığı yuvarlanırken değişmez. Zemin ile top arasında ne olur?" },
      { text: "Top yorulur", errorType: "yanlis-neden", hint: "Cisimler canlı gibi yorulmaz. Hareketi azaltan bir kuvvet var." },
      { text: "Havanın ısınması", errorType: "yanlis-neden", hint: "Isınma topu durdurmaz. Zemin ve topun birbirine değmesini düşün." },
    ],
  },
  {
    id: "fen-madde-buz",
    skill: "fen-madde",
    text: "Buz maddenin hangi hâlindedir?",
    answer: "Katı",
    explanation: "Buz katıdır; ısınınca erir ve sıvı su olur.",
    wrong: [
      { text: "Sıvı", errorType: "hal-karisti", hint: "Sıvı su, buz erince oluşur. Buzun kendi şeklini koruduğunu düşün." },
      { text: "Gaz", errorType: "hal-karisti", hint: "Su buharı gazdır. Buz elimizde tutabildiğimiz bir maddedir." },
      { text: "Hiçbiri", errorType: "dikkatsizlik", hint: "Her madde katı, sıvı ya da gaz hâlindedir. Buzu elimize alabiliyoruz." },
    ],
  },
  {
    id: "fen-madde-sivi",
    skill: "fen-madde",
    text: "Aşağıdakilerden hangisi belirli bir şekle sahip değildir ve konulduğu kabın şeklini alır?",
    answer: "su",
    explanation: "Sıvılar konuldukları kabın şeklini alır.",
    wrong: [
      { text: "taş", errorType: "hal-karisti", hint: "Katıların kendi şekli vardır, kaba göre değişmez." },
      { text: "buz", errorType: "hal-karisti", hint: "Buz katıdır; kabın şeklini almaz." },
      { text: "tahta kalem", errorType: "hal-karisti", hint: "Katılar şeklini korur. Kabın şeklini alabilen maddeyi bul." },
    ],
  },
  {
    id: "fen-isik-kaynak",
    skill: "fen-isik-ses",
    text: "Aşağıdakilerden hangisi kendi ışığını yayan bir ışık kaynağıdır?",
    answer: "Güneş",
    explanation: "Güneş kendi ışığını yayar; Ay ve ayna ise ışığı yansıtır.",
    wrong: [
      { text: "Ay", errorType: "isik-kaynagi-karisti", hint: "Ay, Güneş’ten gelen ışığı yansıtır. Kendi ışığı yoktur." },
      { text: "Ayna", errorType: "isik-kaynagi-karisti", hint: "Ayna ışığı yansıtır, kendisi yaymaz. Işığı kendisi üreten ne?" },
      { text: "Defter", errorType: "isik-kaynagi-karisti", hint: "Defter ışık yaymaz, ışık onun üzerine düşer." },
    ],
  },
  {
    id: "fen-ses-yayilma",
    skill: "fen-isik-ses",
    text: "Ses yayılabilmek için neye ihtiyaç duyar?",
    answer: "Hava, su gibi bir madde",
    explanation: "Ses, maddeler içinde yayılır. Maddenin olmadığı boşlukta yayılamaz.",
    wrong: [
      { text: "Boşluk", errorType: "ortam-karisti", hint: "Boşlukta madde yoktur, ses de yayılacak yer bulamaz." },
      { text: "Işık", errorType: "isik-ses-karisti", hint: "Işık ve ses farklı şeylerdir. Sesin yayıldığı ortamı düşün." },
      { text: "Yalnızca katı maddeler", errorType: "ortam-eksik", hint: "Ses katılarda olduğu gibi gazlarda ve sıvılarda da yayılır." },
    ],
  },
  {
    id: "fen-elektrik-anahtar",
    skill: "fen-elektrik",
    text: "Basit bir elektrik devresinde anahtar açıkken ampul neden yanmaz?",
    answer: "Devre kapalı değildir, akım geçemez.",
    explanation: "Ampulün yanması için devrenin kapalı olması gerekir.",
    wrong: [
      { text: "Pil hemen biter.", errorType: "yanlis-neden", hint: "Anahtar açıkken pil harcanmaz. Devrenin tamamlanıp tamamlanmadığına bak." },
      { text: "Ampul büyür.", errorType: "yanlis-neden", hint: "Böyle bir şey olmaz. Elektrik akımının yolunu düşün." },
      { text: "Kablo uzar.", errorType: "yanlis-neden", hint: "Kablonun boyu değişmez. Anahtarın devredeki görevini düşün." },
    ],
  },
  {
    id: "fen-elektrik-iletken",
    skill: "fen-elektrik",
    text: "Aşağıdakilerden hangisi elektriği iyi iletir?",
    answer: "Bakır tel",
    explanation: "Bakır gibi metaller elektriği iyi iletir.",
    wrong: [
      { text: "Plastik kalem", errorType: "iletken-yalitkan", hint: "Plastik elektriği iletmez, yalıtkandır." },
      { text: "Lastik silgi", errorType: "iletken-yalitkan", hint: "Lastik yalıtkandır, elektrik akımı geçirmez." },
      { text: "Tahta cetvel", errorType: "iletken-yalitkan", hint: "Kuru tahta elektriği iletmez. Metal bir madde düşün." },
    ],
  },
  {
    id: "fen-cevre-geri-donusum",
    skill: "fen-cevre",
    text: "Cam, kâğıt ve plastik atıklar için en doğru davranış hangisidir?",
    answer: "Geri dönüşüm kutusuna atmak",
    explanation: "Geri dönüşüm, doğayı korur ve kaynakları tasarruflu kullanmamızı sağlar.",
    wrong: [
      { text: "Yakmak", errorType: "cevre-zarari", hint: "Yakmak havayı kirletir. Atıkları yeniden kullanmanın yolunu düşün." },
      { text: "Dereye atmak", errorType: "cevre-zarari", hint: "Suyu kirletir. Atıkları doğaya bırakmamalıyız." },
      { text: "Toprağa gömmek", errorType: "cevre-zarari", hint: "Atıklar toprakta çok uzun süre yok olmaz. Yeniden değerlendirmeyi düşün." },
    ],
  },
];
