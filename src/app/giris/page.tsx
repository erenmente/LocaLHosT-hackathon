import Link from "next/link";
import { Alert, Card } from "@/components/ui";
import { APP_NAME } from "@/lib/site";
import { DEFAULT_ROLE, ROLE_HOME } from "@/lib/roles";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { AuthForm } from "./auth-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center p-6">
      <h1 className="text-center text-3xl font-bold text-brand-deep">{APP_NAME}</h1>
      <p className="mt-1 mb-6 text-center text-subtle">Öğretmen girişi</p>
      <Card className="rounded-[20px] border-2 p-6 shadow-none">
        {isSupabaseConfigured ? (
          <AuthForm />
        ) : (
          <div className="space-y-4">
            <Alert>Demo modu: Supabase ayarlı değil (.env.local). Giriş kapalı.</Alert>
            <Link
              href={ROLE_HOME[DEFAULT_ROLE]}
              className="press flex h-12 items-center justify-center rounded-2xl bg-brand font-bold text-white"
            >
              Öğretmen paneline gir
            </Link>
          </div>
        )}
      </Card>
      <p className="mt-4 text-center text-sm text-subtle">
        Öğrenciler YANKI uygulamasını telefonda internetsiz kullanır; hesap açmaları gerekmez.
      </p>
    </main>
  );
}
