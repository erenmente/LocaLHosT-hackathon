export const ROLES = ["ogretmen", "ogrenci", "veli"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  ogretmen: "Öğretmen",
  ogrenci: "Öğrenci",
  veli: "Veli",
};

/** Her rolün paneli. Yeni rol eklerken buraya ve src/app altına klasör ekleyin. */
export const ROLE_HOME: Record<Role, string> = {
  ogretmen: "/ogretmen",
  ogrenci: "/ogrenci",
  veli: "/veli",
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
