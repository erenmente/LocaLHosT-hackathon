// Yalnızca içerik hazırlama bilgisayarında çalışır. Telefon ağ isteği yapmaz.
// node shared/yanki/prepare-lessons.mjs <çıktı dizini> [yerel PDF dizini]
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { registerHooks } from "node:module";
import { basename, dirname, join } from "node:path";

const [, , destination, local] = process.argv;
if (!destination) throw new Error("Çıktı dizinini belirtin.");
registerHooks({
  resolve(name, context, next) {
    return next(name === "./protocol" ? "./protocol.ts" : name, context);
  },
});
const { LESSONS } = await import("./lessons.ts");
for (const { source, pdf } of LESSONS) {
  try {
    let bytes;
    if (local) {
      bytes = await readFile(join(local, basename(pdf)));
    } else {
      const response = await fetch(source, { signal: AbortSignal.timeout(30000) });
      if (!response.ok) throw new Error("HTTP " + response.status);
      bytes = Buffer.from(await response.arrayBuffer());
    }
    if (!bytes.subarray(0, 5).equals(Buffer.from("%PDF-")) || !bytes.subarray(-1024).includes("%%EOF"))
      throw new Error("Eksik veya geçersiz PDF.");
    const target = join(destination, pdf);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, bytes, { flag: "wx" });
    console.log(target, bytes.length);
  } catch (error) {
    console.error(pdf, error.message, error.cause?.message ?? "");
    process.exitCode = 1;
  }
}
