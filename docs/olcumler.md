# YANKI AI — Ölçümler

## Soru hatası ölçümü (M10)

Tarih: 20 Aralık 2026, 05.40 (`main`, PR #69 sonrası). İlk ölçüm 19 Aralık'taydı. Komut: `node shared/yanki/seed/olcum-hata.mjs` (yaklaşık 1 sn, paket kurmak gerekmez).
Matematik cevapları motordan bağımsız, ekrandaki metinden yeniden hesaplanır. Ayrıca her yakın yanlış cevap (±1, ±10, ±100, ±1000) için teşhis ve ipucu denenir. Kesir ve banka sorularında seçenek sayısı, tek doğru seçenek ve her yanlış seçenek için ipucu kontrol edilir.

| Küme | Soru | Cevap hatası | Plan içi tekrar | Seçenek hatası | İpucu eksik | Bozuk metin | İpucu cevabı veriyor |
|---|---|---|---|---|---|---|---|
| Demo paketi, 100 matematik sorusu | 100 | 0 | 0 | 0 | 0 | 0 | 0 |
| 1500 plan × 20 matematik (zorluk 1–3, 5 odak) | 30000 | 0 | 0 | 0 | 0 | 0 | 0 |
| Kesir M.4.1.6.1, 1000 soru (benzersiz 968) | 1000 | 0 | 0 | 0 | 0 | 0 | 0 |
| Kesir M.4.1.6.2, 1000 soru (benzersiz 988) | 1000 | 0 | 0 | 0 | 0 | 0 | 0 |
| Kesir M.4.1.6.3, 1000 soru (benzersiz 979) | 1000 | 0 | 0 | 0 | 0 | 0 | 0 |
| Kesir M.4.1.6.4, 1000 soru (benzersiz 924) | 1000 | 0 | 0 | 0 | 0 | 0 | 0 |
| Kesir M.4.1.7.1, 1000 soru (benzersiz 1000) | 1000 | 0 | 0 | 0 | 0 | 0 | 0 |
| Kesir M.4.1.7.2, 1000 soru (benzersiz 1000) | 1000 | 0 | 0 | 0 | 0 | 0 | 0 |
| Banka: turkce | 60 | 0 | 0 | 0 | 0 | 0 | 0 |
| Banka: fen | 50 | 0 | 0 | 0 | 0 | 0 | 0 |

**Sonuç: ölçülen 36.000+ soruda hatalı soru 0** (36.210) (ölçüt: 100 üretilen soruda 0 hata, sağlandı). `validateBank()` hata sayısı 0.

Notlar:
- "Plan içi tekrar": aynı planda aynı soru metninin iki kez çıkması. Hepsinde 0.
- Kesir kazanımlarında 1000 ham örnekte benzersiz soru sayısı artık 924 ile 1000 arasındadır (19 Aralık'ta 105–929). Betiğin yazdığı birkaç "tekrar:" satırı bu 1000 örnek içindeki aynı soruları gösterir; aynı planda tekrar değildir, hata sayılmaz.
- Türkçe bankası 60, fen bankası 50 sorudur (19 Aralık'ta 16 ve 14). Günlük 5+5 soru ile en az 10 gün tekrarsız soru çıkar.
- Sunumda yalnızca "ölçtük, 0 hata" ve yukarıdaki sayılar söylenmeli; bank boyutu "hedef" olarak sunulmamalı.
