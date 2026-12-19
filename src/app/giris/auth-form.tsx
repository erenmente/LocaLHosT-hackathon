"use client";

import { useActionState, useState } from "react";
import { Alert, Button, Input, Label, Select } from "@/components/ui";
import { ROLE_LABELS, ROLES } from "@/lib/roles";
import { signIn, signUp, type AuthState } from "./actions";

export function AuthForm() {
  const [mode, setMode] = useState<"giris" | "kayit">("giris");
  const [state, action, pending] = useActionState<AuthState, FormData>(
    mode === "giris" ? signIn : signUp,
    {},
  );

  return (
    <form action={action} className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
        {(["giris", "kayit"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`h-9 rounded-lg text-sm font-medium ${mode === m ? "bg-white shadow-sm" : "text-subtle"}`}
          >
            {m === "giris" ? "Giriş yap" : "Kayıt ol"}
          </button>
        ))}
      </div>

      {mode === "kayit" && (
        <>
          <div>
            <Label htmlFor="full_name">Ad soyad</Label>
            <Input id="full_name" name="full_name" required autoComplete="name" />
          </div>
          <div>
            <Label htmlFor="role">Rol</Label>
            <Select id="role" name="role" defaultValue="ogrenci">
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </Select>
          </div>
        </>
      )}

      <div>
        <Label htmlFor="email">E-posta</Label>
        <Input id="email" name="email" type="email" required autoComplete="email" />
      </div>
      <div>
        <Label htmlFor="password">Şifre</Label>
        <Input
          id="password"
          name="password"
          type="password"
          required
          minLength={6}
          autoComplete={mode === "giris" ? "current-password" : "new-password"}
        />
      </div>

      {state.error && <Alert tone="danger">{state.error}</Alert>}
      {state.message && <Alert tone="success">{state.message}</Alert>}

      <Button type="submit" loading={pending} className="w-full">
        {mode === "giris" ? "Giriş yap" : "Hesap oluştur"}
      </Button>
    </form>
  );
}
