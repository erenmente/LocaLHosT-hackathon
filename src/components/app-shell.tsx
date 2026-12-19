import Link from "next/link";
import { signOut } from "@/app/giris/actions";
import { Badge, Button } from "@/components/ui";
import type { CurrentUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/roles";
import { APP_NAME } from "@/lib/site";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/** Tüm rol panellerinin ortak üst çubuğu ve sayfa çerçevesi. */
export function AppShell({
  user,
  wide,
  children,
}: {
  user: CurrentUser;
  /** Geniş sayfa (ör. öğretmen paneli, projeksiyon) */
  wide?: boolean;
  children: React.ReactNode;
}) {
  const width = wide ? "max-w-7xl" : "max-w-5xl";
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b-2 border-line bg-white/90 backdrop-blur">
        <div className={`mx-auto flex h-14 ${width} items-center justify-between gap-3 px-4`}>
          <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-brand-deep">
            <span className="flex size-8 items-center justify-center rounded-lg bg-brand text-white" aria-hidden>
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2" />
              </svg>
            </span>
            {APP_NAME}
          </Link>
          <div className="flex items-center gap-2">
            <Badge tone="brand">{ROLE_LABELS[user.role]}</Badge>
            <span className="hidden text-sm text-subtle sm:inline">{user.fullName || user.email}</span>
            {isSupabaseConfigured && (
              <form action={signOut}>
                <Button variant="ghost" size="sm" type="submit">
                  Çıkış
                </Button>
              </form>
            )}
          </div>
        </div>
      </header>
      <main className={`mx-auto w-full ${width} flex-1 p-4 sm:p-6`}>{children}</main>
    </div>
  );
}
