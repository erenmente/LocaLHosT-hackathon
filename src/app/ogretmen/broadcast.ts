"use client";

/**
 * Yayın adaptörü: paketi ses olarak çalar (shared/yanki/wave.ts, ggwave).
 * Ses çalınamazsa (ör. tarayıcı Web Audio desteklemiyor) "yok" döner;
 * arayüz de paketi ekranda büyük gösterip elle yapıştırmaya yönlendirir.
 *
 * Not: sendPacket tekrarları kendisi yapar (aralarda 0,5 sn sessizlik) ve
 * çalma bitince çözülen bir Promise döner; bu yüzden döngü yerine tek çağrı.
 */
export async function playPacket(text: string, times = 3): Promise<"ggwave" | "yok"> {
  try {
    const { sendPacket } = await import("@shared/yanki/wave");
    await sendPacket(text, { repeat: times });
    return "ggwave";
  } catch (e) {
    console.error("Ses yayını başarısız", e);
    return "yok";
  }
}

/**
 * Paketi 3 tekrarlı .wav dosyası olarak indirir: radyoda, okul anonsunda ya da mesajla paylaşmak için.
 * Başarısızsa false döner.
 */
export async function downloadPacketWav(text: string, fileName: string, times = 3): Promise<boolean> {
  try {
    const { packetToWav } = await import("@shared/yanki/wave");
    const blob = await packetToWav(text, { repeat: times });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return true;
  } catch (e) {
    console.error("Ses dosyası oluşturulamadı", e);
    return false;
  }
}
