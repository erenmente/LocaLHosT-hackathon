import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth";
import { PlanStudio } from "./plan-studio";

export default async function TeacherPage() {
  const user = await requireRole("ogretmen");
  const today = new Date().toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "Europe/Istanbul" });
  return (
    <AppShell user={user} wide>
      <div className="mb-8">
        <p className="font-medium text-brand">{today}</p>
        <h1 className="mt-1 text-4xl font-bold tracking-tight text-brand-deep sm:text-5xl">Bugünün planı</h1>
        <p className="mt-3 max-w-2xl text-lg text-subtle">
          Planı hazırlayın, kontrol edin ve hoparlörden öğrencilerin telefonuna gönderin. İnternet gerekmez; yapay zekâ
          bu bilgisayarda çalışır.
        </p>
      </div>
      <PlanStudio />
    </AppShell>
  );
}
