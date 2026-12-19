"use client";

/**
 * Yayın adaptörü: paketi ses olarak çalar.
 * Şimdilik ses modülü (shared/yanki/wave.ts) hazır olmadığı için "yok" döner,
 * arayüz de paketi ekranda büyük gösterip elle yapıştırmaya yönlendirir.
 *
 * TODO(wave.ts hazır olunca): aşağıdaki gövdeyi şu 3 satırla değiştirin:
 *   const { sendPacket } = await import("@shared/yanki/wave");
 *   for (let i = 0; i < times; i++) await sendPacket(text);
 *   return "ggwave";
 * (sendPacket her çalışın sonunu bekleyen bir Promise döndürmeli; dönmüyorsa aralara bekleme koyun.)
 */
export async function playPacket(text: string, times = 3): Promise<"ggwave" | "yok"> {
  void text;
  void times;
  return "yok";
}
