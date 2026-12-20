/**
 * Web uygulamasına yalnızca öğretmen girer (laptoptan). Öğrenci, internetsiz APK'yı (ogrenci-app) kullanır;
 * veli paneli yok.
 */
export const ROLES = ["ogretmen"] as const;
export type Role = (typeof ROLES)[number];

export const DEFAULT_ROLE: Role = "ogretmen";

export const ROLE_LABELS: Record<Role, string> = {
  ogretmen: "Öğretmen",
};

/** Her rolün paneli. */
export const ROLE_HOME: Record<Role, string> = {
  ogretmen: "/ogretmen",
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/** URL yolundan hangi rolün paneline girildiğini bulur. */
export function roleForPath(pathname: string): Role | null {
  for (const role of ROLES) {
    const home = ROLE_HOME[role];
    if (pathname === home || pathname.startsWith(home + "/")) return role;
  }
  return null;
}
