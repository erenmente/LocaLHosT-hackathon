import Link from "next/link";
import { Alert, Card } from "@/components/ui";
import { APP_NAME } from "@/lib/site";
import { ROLE_HOME, ROLE_LABELS, ROLES } from "@/lib/roles";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { AuthForm } from "./auth-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center p-6">
      <h1 className="mb-6 text-center text-2xl font-bold">{APP_NAME}</h1>
      <Card>
        {isSupabaseConfigured ? (
          <AuthForm />
        ) : (
          <div className="space-y-4">
            <Alert>
              Demo modu: Supabase ayarlı değil (.env.local). Giriş kapalı, panellere doğrudan
              gidebilirsiniz.
            </Alert>
            <div className="grid gap-2">
              {ROLES.map((r) => (
                <Link
                  key={r}
                  href={ROLE_HOME[r]}
                  className="rounded-xl border border-line p-3 text-center font-medium hover:bg-muted"
                >
                  {ROLE_LABELS[r]} paneli
                </Link>
              ))}
            </div>
          </div>
        )}
      </Card>
    </main>
  );
}
