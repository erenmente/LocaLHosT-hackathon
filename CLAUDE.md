# Proje bağlamı (ekip için ortak)

Doğu Anadolu Hackathon'26, tema: **Eğitim Eşitliğinde Yapay Zeka**. 3 kişilik ekip, uygulama 20 Aralık 10.00'da biter, sunum dosyası 12.00'ye kadar yüklenir, sunum 16.00.
Ürün: **YANKI AI**. Afet sonrası okula gidemeyen, interneti olmayan 4. sınıf öğrencisi için: öğretmen laptopundaki yerel model (Ollama) günlük planı hazırlar, plan 12 baytlık bir komut olarak **ses sinyaliyle** (ggwave; hoparlör, kayıt veya radyo) telefona ulaşır. Telefondaki **APK** (Capacitor) planı internetsiz olarak matematik, Türkçe ve fen sorularına dönüştürür, cevabı kontrol eder, hatanın nedenine göre ipucu verir.
**Önce `docs/01-plan.md`'yi oku** (kararlar, kapsam, iş dağılımı, saatler). Mimari: `docs/02-mimari.md`.

## Kurallar
- Arayüz metinleri ve kod yorumları Türkçe. Kod (değişken, fonksiyon) adları İngilizce.
- Hız önce gelir: demo akışını çalıştıran en basit çözümü yaz, gereksiz soyutlama yapma.
- Yeni paket eklemeden önce mevcut yardımcılara bak (aşağıda).
- Her değişiklikten sonra `npm run build` geçmeli. Push etmeden önce çalıştır.
- Gizli anahtarlar yalnızca `.env.local` ve Vercel'de. Asla commit etme, `NEXT_PUBLIC_` önekiyle istemciye açma.

## Stack
- Next.js 16 (App Router, TypeScript, `src/`), Tailwind v4, PWA
- Supabase: auth (e-posta + şifre), Postgres, storage
- Claude API (`@anthropic-ai/sdk`), Vercel'de yayın
- **Next 16 dikkat:** `middleware.ts` yerine `src/proxy.ts`. API'ler eğitim verinden farklı olabilir; emin değilsen `node_modules/next/dist/docs/` içindeki ilgili rehberi oku.

## Nerede ne var
| Ne | Dosya |
|---|---|
| Uygulama adı, açıklama, tema rengi | `src/lib/site.ts`, `src/app/globals.css` (@theme) |
| Rol (yalnızca ogretmen; öğrenci APK kullanır, veli yok) ve panel adresi | `src/lib/roles.ts` |
| Giriş yapan kullanıcı, rol kilidi | `src/lib/auth.ts` → `getCurrentUser()`, `requireRole("ogretmen")` |
| Oturum yenileme + rol yönlendirme | `src/proxy.ts` |
| Supabase istemcisi | sunucu: `src/lib/supabase/server.ts`, tarayıcı: `src/lib/supabase/client.ts` |
| Veritabanı şeması | `supabase/schema.sql` (yeni tabloları buraya ekle, SQL Editor'de çalıştır) |
| LLM çağrısı (sunucu) | `src/lib/ai.ts` → `ask({ prompt, system, images, json })` |
| LLM çağrısı (tarayıcı) | `src/lib/ai-client.ts` → `askAi()`, `fileToAiImage(file)`; uç nokta `POST /api/ai` |
| Ses | `src/lib/speech.ts` (`speak`, `listen`), hook'lar `src/hooks/use-speech.ts` |
| UI kit | `src/components/ui` → Button, Input, Textarea, Select, Label, Card, CardTitle, Badge, Alert, EmptyState |
| Panel çerçevesi | `src/components/app-shell.tsx` |
| Örnek AI + ses kartı | `src/components/ai-playground.tsx` (kopyalayıp uyarla) |
| **YANKI ses paketi sözleşmesi** (ORTAK) | `shared/yanki/protocol.ts` → `encodePacket`, `decodePacket`, `TEMPLATES`, `validateParams`, `seededRandom`. Next.js'te `@shared/yanki/protocol` |
| Öğrenme motoru, içerik, ggwave (ORTAK) | `shared/yanki/seed/`, `shared/yanki/content/`, `shared/yanki/wave.ts` |
| Öğrenci uygulaması (APK) | `ogrenci-app/` (Vite + React + Capacitor), kendi `package.json`'ı var |
| YANKI planı, mimari, test/demo, jüri | `docs/01-plan.md`, `docs/02-mimari.md`, `docs/03-test-ve-demo.md`, `docs/04-degerlendirme.md` |

## Kalıplar
- Yeni panel sayfası: `src/app/ogretmen/xyz/page.tsx` içinde `const user = await requireRole("ogretmen")` ve `<AppShell user={user}>`.
- Belirli işler için özel AI uç noktası gerekiyorsa `src/app/api/<ad>/route.ts` aç, içinde `ask()` çağır; prompt'u sunucuda tut.
- Yapılandırılmış çıktı: `ask({ prompt, json: true })` → `result.json`.
- Supabase .env boşsa uygulama **demo modunda** çalışır: giriş kapalı, paneller açık. Sunumda internet sorunu olursa bu yedek.

## Ekip / iş bölümü
Ayrıntı: `docs/01-plan.md` bölüm 4.
- Mali: içerik ve öğrenme motoru (MEB 4. sınıf kazanımları, soru üreteçleri, hata teşhisi, soru bankası) → `shared/yanki/seed/`, `shared/yanki/content/` (arayüz yok, saf TypeScript)
- Enes: öğrenci uygulaması (APK, ekran tasarımı, ggwave dinleme, ilerleme, APK derleme) → `ogrenci-app/`, `shared/yanki/wave.ts`
- Eren: öğretmen paneli, Ollama + `/api/yanki/*`, ölçümler, sunum → `src/app/ogretmen/`, `src/app/api/yanki/`, `src/lib/ai.ts`

## YANKI kuralları
- Yapay zekâ yalnızca plan (sayılar) **önerir**, soru metni yazmaz; paket her zaman `validateParams` ile doğrulanır. Ollama yoksa form elle doldurulabilir olmalı.
- Öğrenci uygulaması (`ogrenci-app`) tamamen internetsiz çalışır: sunucu, Supabase, `/api` veya uzak dosya kullanma. Her şey APK'nın içinde.
- `shared/` içindeki kod tarayıcı API'si dışında hiçbir şeye bağlı olmamalı (Next.js veya Capacitor import etme).
- ggwave yalnızca istemcide: `"use client"` + `await import("ggwave")`.
- AI için API kredisi yok: varsayılan sağlayıcı Ollama (`OLLAMA_URL`, `OLLAMA_MODEL`).
- Her kişi kendi klasöründe çalışsın. Ortak dosyalara (`shared/yanki/protocol.ts`, `src/lib/`, `components/ui`) dokunmadan önce ekibe haber verin.

## Git akışı (zorunlu)
`main`'e doğrudan push kapalı (ruleset). Her değişiklik kişisel branch + PR ile girer, onay gerekmez.
- Branch adları: `mali`, `enes`, `eren` (gerekirse `eren-ses-testi` gibi). İlk seferde: `git checkout -b <ad>`.
- İşe başlamadan önce: `git checkout <ad> && git pull origin main` (başkalarının bitmiş işini al).
- İş bitince: `npm run build` → commit → `git push -u origin <ad>` → GitHub'da PR aç (başlıkta görev kodu, açıklamada `Closes #<issue no>`) → kendin **merge** et.
- Sık merge edin (en az 1–2 saatte bir). Uzun yaşayan branch = büyük conflict.
- Conflict çıkarsa: `git pull origin main`, işaretli yerleri birleştir, `npm run build`, commit, push. Emin değilsen sahibine sor.
- `git push --force` kullanmayın.
