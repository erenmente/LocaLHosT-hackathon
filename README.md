# LocaLHosT-hackathon

Doğu Anadolu Hackathon'26 için başlangıç iskeleti: Next.js 16 + Tailwind + PWA, Supabase giriş, öğretmen paneli (öğrenci tarafı internetsiz APK: `ogrenci-app/`), Claude API ve tarayıcı içi ses (TTS/STT).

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
