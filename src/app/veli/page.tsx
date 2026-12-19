import { AppShell } from "@/components/app-shell";
import { AiPlayground } from "@/components/ai-playground";
import { Card, CardTitle, EmptyState } from "@/components/ui";
import { requireRole } from "@/lib/auth";

export default async function ParentPage() {
  const user = await requireRole("veli");
  return (
    <AppShell user={user}>
      <h1 className="mb-4 text-2xl font-bold">Veli paneli</h1>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardTitle>Çocuğumun durumu</CardTitle>
          <EmptyState title="Henüz içerik yok">Fikir netleşince burası dolacak.</EmptyState>
        </Card>
        <AiPlayground />
      </div>
    </AppShell>
  );
}
