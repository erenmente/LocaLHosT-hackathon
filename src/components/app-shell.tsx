import Link from "next/link";
import { signOut } from "@/app/giris/actions";
import { Badge, Button } from "@/components/ui";
import type { CurrentUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/roles";
import { APP_NAME } from "@/lib/site";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/** Tüm rol panellerinin ortak üst çubuğu ve sayfa çerçevesi. */
export function AppShell({ user, children }: { user: CurrentUser; children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
          <Link href="/" className="font-semibold">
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
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 sm:p-6">{children}</main>
    </div>
  );
}
