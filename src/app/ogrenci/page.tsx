import { AppShell } from "@/components/app-shell";
import { AiPlayground } from "@/components/ai-playground";
import { Card, CardTitle, EmptyState } from "@/components/ui";
import { requireRole } from "@/lib/auth";

export default async function StudentPage() {
  const user = await requireRole("ogrenci");
  return (
    <AppShell user={user}>
      <h1 className="mb-4 text-2xl font-bold">Öğrenci paneli</h1>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardTitle>Görevlerim</CardTitle>
          <EmptyState title="Henüz içerik yok">Fikir netleşince burası dolacak.</EmptyState>
        </Card>
        <AiPlayground />
      </div>
    </AppShell>
  );
}
