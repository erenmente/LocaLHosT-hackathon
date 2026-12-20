import { redirect } from "next/navigation";
import { DEFAULT_ROLE, ROLE_HOME } from "@/lib/roles";

/** Karşılama sayfası yok: doğrudan öğretmen paneline gider (giriş yoksa proxy /giris'e yollar). */
export default function Home() {
  redirect(ROLE_HOME[DEFAULT_ROLE]);
}
