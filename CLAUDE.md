# Proje bağlamı (ekip için ortak)

Doğu Anadolu Hackathon'26, tema: **Eğitim Eşitliğinde Yapay Zeka**. 3 kişilik ekip, teslim 20 Aralık 12.00.
Ürün fikri: **[FİKİR NETLEŞİNCE BURAYA 2-3 CÜMLE YAZIN]**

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
| Roller (ogretmen, ogrenci, veli) ve panel adresleri | `src/lib/roles.ts` |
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

## Kalıplar
- Yeni panel sayfası: `src/app/ogretmen/xyz/page.tsx` içinde `const user = await requireRole("ogretmen")` ve `<AppShell user={user}>`.
- Belirli işler için özel AI uç noktası gerekiyorsa `src/app/api/<ad>/route.ts` aç, içinde `ask()` çağır; prompt'u sunucuda tut.
- Yapılandırılmış çıktı: `ask({ prompt, json: true })` → `result.json`.
- Supabase .env boşsa uygulama **demo modunda** çalışır: giriş kapalı, paneller açık. Sunumda internet sorunu olursa bu yedek.

## Ekip / iş bölümü
- [İsim 1]: ...
- [İsim 2]: ...
- [İsim 3]: ...
Aynı dosyada çakışmamak için her kişi kendi rol paneli klasöründe çalışsın, ortak dosyalara (`lib/`, `components/ui`) dokunmadan önce ekibe haber verin.
