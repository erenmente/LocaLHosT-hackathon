# YANKI AI

**İnternet yok, okul yok, ders devam ediyor.**

YANKI AI, afet sonrası okula gidemeyen ve interneti olmayan 4. sınıf öğrencileri için geliştirildi. Öğretmen günlük planı laptopunda hazırlar, plan 12 baytlık bir komut olarak **ses sinyaliyle** telefona ulaşır. Telefondaki uygulama bu komutu internetsiz olarak matematik, Türkçe ve fen sorularına dönüştürür.

Doğu Anadolu Hackathon'26'da, "Eğitim Eşitliğinde Yapay Zeka" temasıyla LocaLHosT ekibi tarafından yapıldı.

## Videolar

### Plan telefona sesle nasıl geçiyor?

[![Laptop planı hoparlörden yayınlıyor, telefon sesi dinleyip soruları açıyor](docs/medya/sesle-aktarim.webp)](docs/medya/yanki-sesle-aktarim-demo.mp4?raw=true)

⬇️ [Sesli demo videosunu indir (32 sn, 5 MB)](docs/medya/yanki-sesle-aktarim-demo.mp4?raw=true)

### Uygulamanın öne çıkan özellikleri

[![Öğrenci uygulaması yanlışın nedenini bulup ipucu veriyor](docs/medya/telefon-ipucu.jpg)](docs/medya/yanki-ozellik-tanitimi.mp4?raw=true)

⬇️ [Özellik tanıtım videosunu indir (48 sn, sessiz, 3 MB)](docs/medya/yanki-ozellik-tanitimi.mp4?raw=true)

## Nasıl çalışır?

1. **Öğretmen planlar.** Sınıfın durumunu bir cümleyle yazar. Laptoptaki yerel model (Ollama) soru sayısını, zorluğu ve odağı önerir. Yapay zekâ soru metni yazmaz, son sözü öğretmen söyler.
2. **Ses taşır.** Plan hoparlörden, ses kaydından ya da radyodan yayınlanır ([ggwave](https://github.com/ggerganov/ggwave)).
3. **Telefon soruları kurar.** Android uygulaması soruları kendi içindeki kütüphaneden üretir, internet kullanmaz.
4. **Çocuk ipucuyla ilerler.** Uygulama yanlışın nedenini bulur (örneğin eldeyi unutma) ve ona göre ipucu verir.

| Öğretmen paneli | Öğrenci uygulaması |
|---|---|
| ![Öğretmen paneli: yapay zekâ laptopta, internetsiz](docs/medya/panel-yapay-zeka.jpg) | ![Öğrenci uygulaması: plan telefonda, internet olmadan](docs/medya/telefon-plan.jpg) |
| ![Öğretmen paneli: bir haftalık ders tek seste](docs/medya/panel-haftalik-program.jpg) | ![Öğrenci uygulaması: seviye çocuğa göre ayarlanır](docs/medya/telefon-seviye.jpg) |

Ayrıntılar: [mimari](docs/02-mimari.md), [ölçümler](docs/olcumler.md), [tüm belgeler](docs/README.md).

## Ekip

[Eren](https://github.com/erenmente) (öğretmen paneli, yerel yapay zekâ), [Mali](https://github.com/mehmetalikaraa) (içerik, öğrenme motoru), [Enes](https://github.com/enesaladagg) (öğrenci uygulaması)

---

# Kurulum

Next.js 16 + Tailwind öğretmen paneli (`src/`), Vite + React + Capacitor öğrenci uygulaması (`ogrenci-app/`), ortak kod (`shared/yanki/`).

## Hızlı başlangıç (her ekip üyesi)
```bash
git clone https://github.com/erenmente/LocaLHosT-hackathon.git
cd LocaLHosT-hackathon
npm install
cp .env.example .env.local   # değerleri ekipten al
npm run dev                  # http://localhost:3000
```
`.env.local` boşsa uygulama demo modunda açılır (giriş yok, paneller açık).

## Bir kerelik kurulum (Eren)

**1. Supabase** (supabase.com, ücretsiz)
1. New project → bölge: Frankfurt (eu-central-1).
2. SQL Editor → `supabase/schema.sql` içeriğini yapıştır → Run.
3. Authentication → Sign In / Providers → Email: hackathon için **Confirm email kapat** (kayıt anında giriş).
4. Project Settings → API: `Project URL` ve `anon public` anahtarını `.env.local`'a yaz.
5. Authentication → URL Configuration: Site URL = Vercel adresi, Redirect URLs'e `http://localhost:3000/**` ve `https://<vercel-adresi>/**` ekle.

**2. Claude API anahtarı** (Claude Pro aboneliği API'yi kapsamaz)
1. console.anthropic.com → hesap aç → Billing'e kredi yükle (birkaç dolar yeter) ya da hackathonun verdiği krediyi kullan.
2. API Keys → Create key → `ANTHROPIC_API_KEY` olarak `.env.local`'a yaz.
3. Hız/maliyet: `LLM_EFFORT=low` hızlıdır; daha kaliteli cevap için `medium`.

**3. Vercel**
1. vercel.com → GitHub ile giriş → Add New Project → `LocaLHosT-hackathon` reposunu seç.
2. Environment Variables: `.env.example`'daki tüm anahtarları gir → Deploy.
3. Çıkan adresi Supabase'deki Site URL'e yaz.
4. Ekip üyelerini Vercel'e eklemene gerek yok; `main`'e her push otomatik yayınlanır.

**4. GitHub**: Settings → Collaborators → iki takım arkadaşını ekle.

## Komutlar
| | |
|---|---|
| `npm run dev` | geliştirme sunucusu |
| `npm run build` | üretim derlemesi (push etmeden önce çalıştır) |
| `npm run lint` | lint |

## Telefonda deneme (PWA)
Vercel adresini telefonda aç → Paylaş / menü → "Ana ekrana ekle". Service worker yalnızca production'da çalışır.
Mikrofon (sesle yazma) Chrome/Edge/Safari'de ve yalnızca https veya localhost'ta çalışır.

## Claude Code ile çalışma
Ortak bağlam `CLAUDE.md`'de. Fikir netleşince en üstteki "Ürün fikri" satırını ve iş bölümünü doldurun.
