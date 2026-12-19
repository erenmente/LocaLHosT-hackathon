import Link from "next/link";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/site";

/** Karşılama sayfası. Fikir netleşince tanıtım metnini yazın. */
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
      <h1 className="text-4xl font-bold tracking-tight">{APP_NAME}</h1>
      <p className="text-lg text-subtle">{APP_DESCRIPTION}</p>
      <Link
        href="/giris"
        className="inline-flex h-12 items-center rounded-xl bg-brand px-6 font-medium text-white hover:bg-brand-dark"
      >
        Başla
      </Link>
    </main>
  );
}
