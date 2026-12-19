"use client";

import { useEffect } from "react";

/** Service worker'ı yalnızca production'da kaydeder (dev'de önbellek kafa karıştırmasın). */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(console.error);
  }, []);
  return null;
}
