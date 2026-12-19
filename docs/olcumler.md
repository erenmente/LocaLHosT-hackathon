# YANKI AI — Ölçümler

## Soru hatası ölçümü (M10)

Tarih: 19 Aralık 2026. Komut: `node shared/yanki/seed/olcum-hata.mjs` (yaklaşık 1 sn, paket kurmak gerekmez).
Matematik cevapları motordan bağımsız, ekrandaki metinden yeniden hesaplanır. Ayrıca her yakın yanlış cevap (±1, ±10, ±100, ±1000) için teşhis ve ipucu denenir. Kesir ve banka sorularında seçenek sayısı, tek doğru seçenek ve her yanlış seçenek için ipucu kontrol edilir.

| Küme | Soru | Cevap hatası | Plan içi tekrar | Seçenek hatası | İpucu eksik | Bozuk metin | İpucu cevabı veriyor |
|---|---|---|---|---|---|---|---|
| Demo paketi, 100 matematik sorusu | 100 | 0 | 0 | 0 | 0 | 0 | 0 |
| 1500 plan × 20 matematik (zorluk 1–3, 5 odak) | 30000 | 0 | 0 | 0 | 0 | 0 | 0 |
| Kesir M.4.1.6.1, 1000 soru (benzersiz 105) | 1000 | 0 | 0 | 0 | 0 | 0 | 0 |
| Kesir M.4.1.6.2, 1000 soru (benzersiz 929) | 1000 | 0 | 0 | 0 | 0 | 0 | 0 |
| Kesir M.4.1.6.3, 1000 soru (benzersiz 292) | 1000 | 0 | 0 | 0 | 0 | 0 | 0 |
| Kesir M.4.1.6.4, 1000 soru (benzersiz 551) | 1000 | 0 | 0 | 0 | 0 | 0 | 0 |
| Kesir M.4.1.7.1, 1000 soru (benzersiz 309) | 1000 | 0 | 0 | 0 | 0 | 0 | 0 |
| Kesir M.4.1.7.2, 1000 soru (benzersiz 322) | 1000 | 0 | 0 | 0 | 0 | 0 | 0 |
| Banka: turkce | 16 | 0 | 0 | 0 | 0 | 0 | 0 |
| Banka: fen | 14 | 0 | 0 | 0 | 0 | 0 | 0 |

**Sonuç: ölçülen 33.000+ soruda hatalı soru 0** (ölçüt: 100 üretilen soruda 0 hata, sağlandı). `validateBank()` hata sayısı 0.

Notlar:
- "Plan içi tekrar": aynı planda aynı soru metninin iki kez çıkması. Hepsinde 0.
- Kesir kazanımlarında soru uzayı küçüktür: 1000 ham örnekte benzersiz soru sayısı kazanıma göre 105 ile 929 arasındadır (en dar: M.4.1.6.1, 105). Plan üreticisi aynı planda tekrarı eler, bu yüzden hata sayılmadı; ancak bir öğrenci günlerce aynı kazanımdan çözerse tekrar görür.
- Türkçe (16) ve fen (14) bankası kısadır: günlük 5+5 soru ile birkaç gün içinde tekrar başlar. Soru eklemek içerik görevidir.
- Sunumda yalnızca "ölçtük, 0 hata" ve yukarıdaki sayılar söylenmeli; bank boyutu "hedef" olarak sunulmamalı.
