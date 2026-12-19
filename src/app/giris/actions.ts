"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { isRole, ROLE_HOME } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; message?: string };

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Giriş başarısız: " + error.message };
  const role = isRole(data.user.user_metadata?.role) ? data.user.user_metadata.role : "ogrenci";
  redirect(ROLE_HOME[role]);
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const fullName = String(formData.get("full_name") ?? "");
  const role = formData.get("role");
  if (!isRole(role)) return { error: "Lütfen bir rol seçin." };

  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { role, full_name: fullName },
      emailRedirectTo: `${origin}/auth/callback`,
    },
  });
  if (error) return { error: "Kayıt başarısız: " + error.message };
  // E-posta onayı kapalıysa oturum hemen açılır
  if (data.session) redirect(ROLE_HOME[role]);
  return { message: "Kayıt alındı. E-postanızdaki bağlantıya tıklayın." };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/giris");
}
