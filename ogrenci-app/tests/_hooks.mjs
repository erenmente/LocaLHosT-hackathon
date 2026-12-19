// Testler paket kurmadan Node'un yerleşik test koşucusuyla çalışır (Node 22.18+, TS tip silme).
// Kaynaklar uzantısız import ve @shared takma adı kullanıyor (Vite böyle çözer); Node için çevir.
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { resolve as resolvePath } from "node:path";
import { existsSync, statSync } from "node:fs";

const sharedDir = resolvePath(import.meta.dirname, "../../shared");

registerHooks({
  resolve(specifier, context, next) {
    // shared/yanki/wave.ts'deki import("ggwave"): kökte kurulu değil, ogrenci-app'inkini kullan (Vite'taki alias gibi)
    if (specifier === "ggwave")
      return next(pathToFileURL(resolvePath(import.meta.dirname, "../node_modules/ggwave/ggwave.js")).href, context);
    if (specifier.startsWith("@shared/")) {
      const target = resolvePath(sharedDir, specifier.slice("@shared/".length));
      // Klasör importu (ör. @shared/yanki/seed) → klasördeki index.ts
      if (existsSync(target) && statSync(target).isDirectory())
        return next(pathToFileURL(resolvePath(target, "index.ts")).href, context);
      return next(pathToFileURL(/\.\w+$/.test(target) ? target : `${target}.ts`).href, context);
    }
    const bare = specifier.startsWith(".") && !/\.\w+$/.test(specifier);
    return next(bare ? `${specifier}.ts` : specifier, context);
  },
});
