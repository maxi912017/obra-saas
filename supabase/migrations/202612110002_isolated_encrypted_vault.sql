-- AR Constructora · Aislamiento estricto para 2 usuarios (Google OAuth), bóveda cifrada por fila (datos_cifrados) y bucket de fotos

-- 1. Lista blanca estricta en profiles y soporte de verificación de bóveda E2E
alter table public.profiles
  drop constraint if exists profiles_rol_check;

alter table public.profiles
  add constraint profiles_rol_check check (rol in ('admin', 'editor', 'bloqueado'));

alter table public.profiles
  add column if not exists vault_salt text,
  add column if not exists vault_check text;

create or replace function private.es_usuario_permitido()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and lower(p.email) in ('aruiz.estudioarl@gmail.com', 'maxi.91.2017@gmail.com')
      and p.rol in ('admin', 'editor')
  );
$$;

create or replace function private.es_autorizado()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select private.es_usuario_permitido();
$$;

create or replace function private.es_editor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select private.es_usuario_permitido();
$$;

create or replace function private.es_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and lower(p.email) = 'aruiz.estudioarl@gmail.com'
      and p.rol = 'admin'
  );
$$;

revoke all on function private.es_usuario_permitido() from public;
grant execute on function private.es_usuario_permitido() to authenticated;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  correo text := lower(coalesce(new.email, ''));
  rol_asignado text := case
    when correo = 'aruiz.estudioarl@gmail.com' then 'admin'
    when correo = 'maxi.91.2017@gmail.com' then 'editor'
    else 'bloqueado'
  end;
begin
  insert into public.profiles (id, email, nombre, rol)
  values (
    new.id,
    correo,
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'nombre'), ''),
      nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(new.raw_user_meta_data->>'name'), ''),
      split_part(correo, '@', 1)
    ),
    rol_asignado
  )
  on conflict (id) do update
  set email = excluded.email,
      rol = excluded.rol;
  return new;
end;
$$;

create or replace function private.proteger_rol()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    if new.rol is distinct from old.rol then
      raise exception 'El rol es fijo y no puede modificarse desde el cliente';
    end if;
    if new.email is distinct from old.email then
      raise exception 'El correo no puede modificarse desde el cliente';
    end if;
  end if;
  return new;
end;
$$;

drop policy if exists profiles_sel on public.profiles;
create policy profiles_sel on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists profiles_upd on public.profiles;
create policy profiles_upd on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id and (select private.es_usuario_permitido()))
  with check ((select auth.uid()) = id and (select private.es_usuario_permitido()));

-- 2. Tablas de negocio aisladas por owner_id y con payload cifrado (AES-256-GCM en cliente)
drop table if exists public.archivos_nube cascade;
drop table if exists public.ordenes_compra cascade;
drop table if exists public.pagos_empleados cascade;
drop table if exists public.movimientos cascade;
drop table if exists public.recordatorios cascade;
drop table if exists public.notas_obra cascade;
drop table if exists public.empleados cascade;
drop table if exists public.contactos cascade;
drop table if exists public.obras cascade;
drop table if exists public.empresa_settings cascade;

create table public.empresa_settings (
  owner_id       uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  datos_cifrados text not null,
  updated_at     timestamptz not null default now()
);

create trigger empresa_settings_updated
  before update on public.empresa_settings
  for each row execute function public.set_updated_at();

create table public.obras (
  id             text primary key,
  owner_id       uuid not null references auth.users(id) on delete cascade default auth.uid(),
  datos_cifrados text not null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index idx_obras_owner on public.obras (owner_id, updated_at desc);

create trigger obras_updated
  before update on public.obras
  for each row execute function public.set_updated_at();

create table public.empleados (
  id               text primary key,
  owner_id         uuid not null references auth.users(id) on delete cascade default auth.uid(),
  obra_asignada_id text references public.obras(id) on delete set null,
  datos_cifrados   text not null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index idx_empleados_owner on public.empleados (owner_id);
create index idx_empleados_obra on public.empleados (obra_asignada_id);

create trigger empleados_updated
  before update on public.empleados
  for each row execute function public.set_updated_at();

create table public.movimientos (
  id             text primary key,
  owner_id       uuid not null references auth.users(id) on delete cascade default auth.uid(),
  obra_id        text references public.obras(id) on delete cascade,
  empleado_id    text references public.empleados(id) on delete set null,
  datos_cifrados text not null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index idx_movimientos_owner on public.movimientos (owner_id);
create index idx_movimientos_obra on public.movimientos (obra_id);
create index idx_movimientos_empleado on public.movimientos (empleado_id);

create trigger movimientos_updated
  before update on public.movimientos
  for each row execute function public.set_updated_at();

create table public.pagos_empleados (
  id             text primary key,
  owner_id       uuid not null references auth.users(id) on delete cascade default auth.uid(),
  empleado_id    text not null references public.empleados(id) on delete cascade,
  obra_id        text references public.obras(id) on delete set null,
  movimiento_id  text references public.movimientos(id) on delete set null,
  datos_cifrados text not null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index idx_pagos_empleados_owner on public.pagos_empleados (owner_id);
create index idx_pagos_empleados_emp on public.pagos_empleados (empleado_id);
create index idx_pagos_empleados_obra on public.pagos_empleados (obra_id);
create index idx_pagos_empleados_mov on public.pagos_empleados (movimiento_id);

create trigger pagos_empleados_updated
  before update on public.pagos_empleados
  for each row execute function public.set_updated_at();

create table public.recordatorios (
  id             text primary key,
  owner_id       uuid not null references auth.users(id) on delete cascade default auth.uid(),
  obra_id        text not null references public.obras(id) on delete cascade,
  datos_cifrados text not null,
  updated_at     timestamptz not null default now()
);

create index idx_recordatorios_owner on public.recordatorios (owner_id);
create index idx_recordatorios_obra on public.recordatorios (obra_id);

create trigger recordatorios_updated
  before update on public.recordatorios
  for each row execute function public.set_updated_at();

create table public.notas_obra (
  id             text primary key,
  owner_id       uuid not null references auth.users(id) on delete cascade default auth.uid(),
  obra_id        text not null references public.obras(id) on delete cascade,
  datos_cifrados text not null,
  created_at     timestamptz not null default now()
);

create index idx_notas_obra_owner on public.notas_obra (owner_id);
create index idx_notas_obra_obra on public.notas_obra (obra_id);

create table public.contactos (
  id             text primary key,
  owner_id       uuid not null references auth.users(id) on delete cascade default auth.uid(),
  datos_cifrados text not null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index idx_contactos_owner on public.contactos (owner_id);

create trigger contactos_updated
  before update on public.contactos
  for each row execute function public.set_updated_at();

create table public.ordenes_compra (
  id             text primary key,
  owner_id       uuid not null references auth.users(id) on delete cascade default auth.uid(),
  obra_id        text references public.obras(id) on delete cascade,
  movimiento_id  text references public.movimientos(id) on delete set null,
  datos_cifrados text not null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index idx_ordenes_compra_owner on public.ordenes_compra (owner_id);
create index idx_ordenes_compra_obra on public.ordenes_compra (obra_id);
create index idx_ordenes_compra_mov on public.ordenes_compra (movimiento_id);

create trigger ordenes_compra_updated
  before update on public.ordenes_compra
  for each row execute function public.set_updated_at();

create table public.archivos_nube (
  id             text primary key,
  owner_id       uuid not null references auth.users(id) on delete cascade default auth.uid(),
  bucket         text not null check (bucket in ('pdfs','backups','fotos')),
  storage_path   text not null unique,
  obra_id        text references public.obras(id) on delete set null,
  size_bytes     bigint not null default 0,
  datos_cifrados text not null,
  created_at     timestamptz not null default now()
);

create index idx_archivos_nube_owner on public.archivos_nube (owner_id, bucket, created_at desc);
create index idx_archivos_nube_obra on public.archivos_nube (obra_id);

-- 3. RLS estricto: cada usuario permitido solo lee/escribe SUS propias filas
do $$
declare
  t text;
begin
  foreach t in array array[
    'empresa_settings',
    'obras',
    'empleados',
    'movimientos',
    'pagos_empleados',
    'recordatorios',
    'notas_obra',
    'contactos',
    'ordenes_compra',
    'archivos_nube'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_sel', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using ((select private.es_usuario_permitido()) and owner_id = (select auth.uid()))',
      t || '_sel', t
    );
    execute format('drop policy if exists %I on public.%I', t || '_ins', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select private.es_usuario_permitido()) and owner_id = (select auth.uid()))',
      t || '_ins', t
    );
    execute format('drop policy if exists %I on public.%I', t || '_upd', t);
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select private.es_usuario_permitido()) and owner_id = (select auth.uid())) with check ((select private.es_usuario_permitido()) and owner_id = (select auth.uid()))',
      t || '_upd', t
    );
    execute format('drop policy if exists %I on public.%I', t || '_del', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select private.es_usuario_permitido()) and owner_id = (select auth.uid()))',
      t || '_del', t
    );
  end loop;
end $$;

-- 4. Storage buckets cifrados (octet-stream) y aislados por carpeta <auth.uid()>/...
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('pdfs', 'pdfs', false, 20971520, array['application/octet-stream']),
  ('backups', 'backups', false, 20971520, array['application/octet-stream']),
  ('fotos', 'fotos', false, 20971520, array['application/octet-stream'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists ar_storage_sel on storage.objects;
create policy ar_storage_sel on storage.objects
  for select to authenticated
  using (
    bucket_id in ('pdfs', 'backups', 'fotos')
    and (select private.es_usuario_permitido())
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists ar_storage_ins on storage.objects;
create policy ar_storage_ins on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('pdfs', 'backups', 'fotos')
    and (select private.es_usuario_permitido())
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists ar_storage_upd on storage.objects;
create policy ar_storage_upd on storage.objects
  for update to authenticated
  using (
    bucket_id in ('pdfs', 'backups', 'fotos')
    and (select private.es_usuario_permitido())
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id in ('pdfs', 'backups', 'fotos')
    and (select private.es_usuario_permitido())
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists ar_storage_del on storage.objects;
create policy ar_storage_del on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('pdfs', 'backups', 'fotos')
    and (select private.es_usuario_permitido())
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
