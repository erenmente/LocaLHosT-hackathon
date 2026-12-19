import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth";
import { PlanStudio } from "./plan-studio";

export default async function TeacherPage() {
  const user = await requireRole("ogretmen");
  return (
    <AppShell user={user}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold sm:text-3xl">Bugünün planı</h1>
        <p className="mt-1 text-subtle">
          Planı hazırlayın, önizleyin ve ses ile öğrencilerin telefonuna gönderin. İnternet gerekmez.
        </p>
      </div>
      <PlanStudio />
    </AppShell>
  );
}
