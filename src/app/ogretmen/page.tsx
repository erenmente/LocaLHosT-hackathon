import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth";
import { PlanStudio } from "./plan-studio";

export default async function TeacherPage() {
  const user = await requireRole("ogretmen");
  const today = new Date().toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "Europe/Istanbul" });
  return (
    <AppShell user={user} wide>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand">{today}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Bugünün planı</h1>
          <p className="mt-2 max-w-2xl text-lg text-subtle">
            Planı hazırlayın, kontrol edin ve sesle öğrencilerin telefonuna gönderin.
          </p>
        </div>
        <ul className="flex flex-wrap gap-2 text-sm font-medium">
          <li className="rounded-full border border-line bg-white px-3 py-1.5">📵 İnternet gerekmez</li>
          <li className="rounded-full border border-line bg-white px-3 py-1.5">💻 Yapay zekâ bu bilgisayarda</li>
          <li className="rounded-full border border-line bg-white px-3 py-1.5">🔊 Ses dalgasıyla yayın</li>
        </ul>
      </div>
      <PlanStudio />
    </AppShell>
  );
}
