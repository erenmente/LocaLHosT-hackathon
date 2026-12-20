import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_ROLE, isRole, ROLE_HOME, roleForPath } from "@/lib/roles";
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/config";

/**
 * Her istekte Supabase oturumunu yeniler ve rol panellerini korur.
 * - Giriş yoksa panel sayfaları -> /giris
 * - Yanlış rol -> kendi paneli
 */
export async function proxy(request: NextRequest) {
  if (!isSupabaseConfigured) {
    // Demo modu: giriş yok, giriş sayfası doğrudan öğretmen paneline açılır
    if (request.nextUrl.pathname === "/giris") {
      const url = request.nextUrl.clone();
      url.pathname = ROLE_HOME[DEFAULT_ROLE];
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  const user = data.user;
  const path = request.nextUrl.pathname;
  const panelRole = roleForPath(path);

  const redirectTo = (to: string) => {
    const url = request.nextUrl.clone();
    url.pathname = to;
    url.search = "";
    const res = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  };

  if ((panelRole || path === "/panel") && !user) return redirectTo("/giris");

  if (user) {
    const role = isRole(user.user_metadata?.role) ? user.user_metadata.role : DEFAULT_ROLE;
    if (path === "/giris" || path === "/panel") return redirectTo(ROLE_HOME[role]);
    if (panelRole && panelRole !== role) return redirectTo(ROLE_HOME[role]);
  }

  return response;
}

export const config = {
  matcher: [
    // Statik dosyalar, service worker, manifest ve API hariç her şey
    "/((?!_next/static|_next/image|api|favicon.ico|sw.js|manifest.webmanifest|icons|offline|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
