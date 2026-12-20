-- Supabase > SQL Editor'de çalıştırın. Tekrar çalıştırmak güvenli.
-- Her kullanıcı için profiles satırı tutar; rol, kayıt sırasında user_metadata'dan kopyalanır.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'ogrenci' check (role in ('ogretmen', 'ogrenci', 'veli')),
  full_name text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Herkes yalnızca kendi profilini görür ve günceller
drop policy if exists "profiles: kendini oku" on public.profiles;
drop policy if exists "profiles: kendini güncelle" on public.profiles;
create policy "profiles: kendini oku" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles: kendini güncelle" on public.profiles
  for update using (auth.uid() = id);

-- Yeni kayıt olunca profili otomatik oluştur
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, role, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'role', 'ogretmen'),
    new.raw_user_meta_data ->> 'full_name'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Fikre göre yeni tablolar buraya. Şablon:
-- create table public.ornek (
--   id uuid primary key default gen_random_uuid(),
--   owner_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
--   created_at timestamptz not null default now()
-- );
-- alter table public.ornek enable row level security;
-- create policy "ornek: sahibi" on public.ornek for all using (auth.uid() = owner_id);
