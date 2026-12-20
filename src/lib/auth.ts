import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { DEFAULT_ROLE, isRole, ROLE_HOME, type Role } from "./roles";
import { isSupabaseConfigured } from "./supabase/config";
import { createClient } from "./supabase/server";

export type CurrentUser = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
};

/**
 * Giriş yapmış kullanıcıyı döndürür, yoksa /giris'e yollar.
 * Demo modunda (Supabase yok) sahte bir kullanıcı döner.
 */
export async function getCurrentUser(demoRole: Role = DEFAULT_ROLE): Promise<CurrentUser> {
  await connection(); // sayfayı her istekte render et (statik önbelleğe alma)
  if (!isSupabaseConfigured) {
    return { id: "demo", email: "demo@ornek.com", fullName: "Demo Kullanıcı", role: demoRole };
  }
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) redirect("/giris");

  const meta = user.user_metadata ?? {};
  // Eski hesaplarda başka rol kalmış olabilir; web'de herkes öğretmen sayılır
  const role = isRole(meta.role) ? meta.role : DEFAULT_ROLE;
  return {
    id: user.id,
    email: user.email ?? "",
    fullName: typeof meta.full_name === "string" ? meta.full_name : "",
    role,
  };
}

/** Sayfayı belirli bir role kilitler. Yanlış roldeyse kendi paneline gönderir. */
export async function requireRole(role: Role): Promise<CurrentUser> {
  const user = await getCurrentUser(role);
  if (user.role !== role) redirect(ROLE_HOME[user.role]);
  return user;
}
