"use client";

import type { AiImage, AskResult } from "./ai";

/** Tarayıcıdan /api/ai'ye istek atar. */
export async function askAi(input: {
  prompt: string;
  system?: string;
  images?: AiImage[];
  json?: boolean;
}): Promise<AskResult> {
  const res = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "İstek başarısız.");
  return data as AskResult;
}

/** <input type="file"> ile seçilen görseli API'nin beklediği biçime çevirir. Büyük görselleri küçültür. */
export async function fileToAiImage(file: File, maxSize = 1568): Promise<AiImage> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return { data: dataUrl.split(",")[1], mediaType: "image/jpeg" };
}
