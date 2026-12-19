import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/roles";

/** Giriş sonrası ortak adres: kullanıcıyı rolünün paneline yollar. */
export default async function PanelPage() {
  const user = await getCurrentUser();
  redirect(ROLE_HOME[user.role]);
}
