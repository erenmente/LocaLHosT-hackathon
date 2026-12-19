// Öğretmen cümlesi → plan formu denemesi. Ollama açıkken: node shared/yanki/content/ollama-deneme.mjs
// Ollama'sız yalnızca sayı okuma kuralları: node shared/yanki/content/ollama-deneme.mjs --kural
import { PLAN_SCHEMA, PLAN_SYSTEM, toPlanForm } from "./plan-istemi.ts";

const URL = process.env.OLLAMA_URL || "http://localhost:11434";
const MODEL = process.env.OLLAMA_MODEL || "gemma3:4b";
const RULES_ONLY = process.argv.includes("--kural");

// [cümle, sinif, zorluk, mat, turkce, fen, odak]
const TUNED = [
  ["Yarın 4. sınıf, çarpmada zorlanıyorlar, 20 soruluk plan", 4, 2, 10, 5, 5, 3],
  ["4. sınıflar için 10 matematik, 5 Türkçe, 5 fen sorusu hazırla", 4, 2, 10, 5, 5, 0],
  ["Çocuklar eldeli toplamayı karıştırıyor, kolay olsun", 4, 1, 10, 5, 5, 1],
  ["Sadece matematik olsun, 12 soru, zor seviyede bölme", 4, 3, 12, 0, 0, 4],
  ["Bugün fen yok. 8 matematik 6 türkçe yeter", 4, 2, 8, 6, 0, 0],
  ["Onluk bozarak çıkarma çalışalım, orta zorlukta 10 matematik sorusu", 4, 2, 10, 0, 0, 2],
  ["4. sınıf kolay bir tekrar planı istiyorum", 4, 1, 10, 5, 5, 0],
  ["carpim tablosunu unuttular 15 mat sorusu koy", 4, 2, 15, 0, 0, 3],
  ["Türkçeye ağırlık ver: 10 Türkçe, 3 fen, 3 matematik", 4, 2, 3, 10, 3, 0],
  ["Sınıfın yarısı bölmede takılıyor, biraz zorlayalım", 4, 3, 10, 5, 5, 4],
  ["on matematik beş fen sorusu, çıkarma ağırlıklı", 4, 2, 10, 0, 5, 2],
  ["Deprem sonrası ilk gün, çok yormayalım, kolay 6 soru", 4, 1, 4, 1, 1, 0],
  ["30 matematik sorusu gönder", 4, 2, 20, 0, 0, 0],
  ["Merhaba, nasılsın?", 4, 2, 10, 5, 5, 0],
  ["Yarın için 16 soru hazırlar mısın, çocuklar çıkarma yaparken takılıyor", 4, 2, 8, 4, 4, 2],
  ["3. sınıflara basit bir plan lazım", 3, 1, 10, 5, 5, 0],
  ["Matematikten 12, Türkçeden 4, fenden 4 soru olsun", 4, 2, 12, 4, 4, 0],
  ["Kerrat cetvelini ezberleyemediler, yedi matematik sorusu yeter", 4, 2, 7, 0, 0, 3],
  ["Yalnızca Türkçe çalışalım, 10 soru", 4, 2, 0, 10, 0, 0],
  ["Türkçe olmasın, 15 soru, toplama tekrarı yapacağız", 4, 2, 10, 0, 5, 1],
  ["Bu sefer zor sorular gelsin, iyi gidiyorlar", 4, 3, 10, 5, 5, 0],
  ["4. sınıfta bölme işlemini yeni öğrendik, kolaydan başlayalım, on iki matematik", 4, 1, 12, 0, 0, 4],
  ["5 fen 5 türkçe, matematik istemiyorum", 4, 2, 0, 5, 5, 0],
  ["Çocuklar yorgun, hafif geçelim, toplam 8 soru", 4, 1, 4, 2, 2, 0],
  ["Eldeyi hep unutuyorlar", 4, 2, 10, 5, 5, 1],
  ["20 tane matematik, çarpma ve zor olsun", 4, 3, 20, 0, 0, 3],
];
// İstem ve kurallar yazılırken kullanılmayan cümleler: asıl başarı ölçüsü bunlar
const HELD_OUT = [
  ["Kardeş payı yaptırınca şaşırıyorlar, 10 soru", 4, 2, 6, 2, 2, 4],
  ["Yedi kere sekiz deyince donup kalıyorlar", 4, 2, 10, 5, 5, 3],
  ["Geçen hafta çok iyiydiler, bu kez çıtayı yükseltelim", 4, 3, 10, 5, 5, 0],
  ["Moralleri bozuk, onları üzmeyecek sorular seç", 4, 1, 10, 5, 5, 0],
  ["6 matematik ve 3 fen gönder", 4, 2, 6, 0, 3, 0],
  ["Eksiltme sorularında hata yapıyorlar, 12 matematik", 4, 2, 12, 0, 0, 2],
  ["Fen sınavı var, sadece fen 15 soru", 4, 2, 0, 0, 15, 0],
  ["Toplam 20 soru, ders fark etmez", 4, 2, 10, 5, 5, 0],
  ["2. sınıflar için kolay toplama, 5 matematik", 2, 1, 5, 0, 0, 1],
  ["Haftaya yazılı var, genel tekrar yapalım", 4, 2, 10, 5, 5, 0],
  ["Matematik az olsun, 4 matematik 8 Türkçe 8 fen", 4, 2, 4, 8, 8, 0],
  ["Orta seviye 16 soruluk karışık plan", 4, 2, 8, 4, 4, 0],
];
const KEYS = ["sinif", "zorluk", "mat", "turkce", "fen", "odak"];

async function ask(text) {
  const start = performance.now();
  const res = await fetch(`${URL}/api/chat`, {
    method: "POST",
    body: JSON.stringify({
      model: MODEL,
      stream: false,
      format: PLAN_SCHEMA,
      keep_alive: "30m",
      options: { temperature: 0, num_predict: 60 },
      messages: [{ role: "system", content: PLAN_SYSTEM }, { role: "user", content: text }],
    }),
  });
  if (!res.ok) throw new Error(`Ollama ${res.status}: ${await res.text()}`);
  const { message } = await res.json();
  return { json: JSON.parse(message.content), seconds: (performance.now() - start) / 1000 };
}

if (!RULES_ONLY) console.log(`ısınma: ${(await ask("deneme")).seconds.toFixed(1)} sn`);
let failed = 0;
for (const [name, cases] of [["Ayar cümleleri", TUNED], ["Yeni cümleler", HELD_OUT]]) {
  let ok = 0;
  const times = [];
  console.log(`\n${name}`);
  for (const [text, ...expected] of cases) {
    const { json, seconds } = RULES_ONLY ? { json: null, seconds: 0 } : await ask(text);
    times.push(seconds);
    const form = toPlanForm(text, json);
    // Kural modunda yalnızca kodun okuduğu alanlar denetlenir
    const wrong = KEYS.filter((k, i) => form[k] !== expected[i] && !(RULES_ONLY && (k === "odak" || k === "zorluk")));
    if (wrong.length === 0) ok++;
    else failed++;
    const detail = wrong.map((k) => `${k}=${form[k]}, beklenen ${expected[KEYS.indexOf(k)]}`).join("; ");
    console.log(wrong.length ? "✖" : "✔", text, "→", form.aciklama, detail && `[${detail}]`);
  }
  times.sort((a, b) => a - b);
  console.log(`${ok}/${cases.length} doğru` + (RULES_ONLY ? "" : `, ortanca ${times[times.length >> 1].toFixed(2)} sn, en uzun ${times.at(-1).toFixed(2)} sn`));
}
if (RULES_ONLY && failed) process.exitCode = 1;
