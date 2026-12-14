-- AR Constructora · Esquema inicial Supabase (Auth, Obras, Movimientos, Empleados, Pagos, Contactos, Compras, Settings, Storage, Keep-Alive)
-- Aplicado en proyecto: onrdkkyardwgwwfjllnl

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text not null default '',
  nombre     text not null default '',
  rol        text not null default 'pendiente' check (rol in ('admin', 'editor', 'lector', 'pendiente')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function private.es_autorizado()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.profiles
    where id = auth.uid() and rol in ('admin', 'editor', 'lector')
  );
$$;

create or replace function private.es_editor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.profiles
    where id = auth.uid() and rol in ('admin', 'editor')
  );
$$;

create or replace function private.es_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1 from public.profiles
    where id = auth.uid() and rol = 'admin'
  );
$$;

revoke all on function private.es_autorizado() from public;
revoke all on function private.es_editor() from public;
revoke all on function private.es_admin() from public;
grant execute on function private.es_autorizado() to authenticated;
grant execute on function private.es_editor() to authenticated;
grant execute on function private.es_admin() to authenticated;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, nombre, rol)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'nombre', split_part(coalesce(new.email, ''), '@', 1)),
    case when not exists (select 1 from public.profiles) then 'admin' else 'pendiente' end
  )
  on conflict (id) do nothing;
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
  if auth.uid() is not null and new.rol is distinct from old.rol and not (select private.es_admin()) then
    raise exception 'Solo un administrador puede cambiar roles';
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

drop trigger if exists profiles_proteger_rol on public.profiles;
create trigger profiles_proteger_rol
  before update on public.profiles
  for each row execute function private.proteger_rol();

drop trigger if exists profiles_updated on public.profiles;
create trigger profiles_updated
  before update on public.profiles
  for each row execute function public.set_updated_at();

create table if not exists public.empresa_settings (
  id         int primary key default 1 check (id = 1),
  settings   jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

drop trigger if exists empresa_settings_updated on public.empresa_settings;
create trigger empresa_settings_updated
  before update on public.empresa_settings
  for each row execute function public.set_updated_at();

create table if not exists public.obras (
  id             text primary key,
  nombre         text not null,
  cliente        text not null default '',
  telefono       text not null default '',
  ubicacion      text not null default '',
  capataz        text not null default '',
  superficie     numeric not null default 0,
  estado         text not null default 'cotizacion' check (estado in ('cotizacion','aprobado','acopio','estructura','revoques_techos','terminaciones','entregado')),
  progreso       int not null default 0 check (progreso between 0 and 100),
  presupuesto    numeric not null default 0,
  fecha_inicio   text not null default '',
  fecha_fin      text not null default '',
  cantidades     jsonb not null default '{}'::jsonb,
  lineas_sueltas jsonb not null default '[]'::jsonb,
  created_by     uuid references auth.users(id) on delete set null default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

drop trigger if exists obras_updated on public.obras;
create trigger obras_updated
  before update on public.obras
  for each row execute function public.set_updated_at();

create table if not exists public.empleados (
  id               text primary key,
  nombre           text not null,
  rol              text not null default 'oficial' check (rol in ('oficial','ayudante','capataz','maquinista','administrativo','otro')),
  cuil_dni         text not null default '',
  telefono         text not null default '',
  valor_jornal     numeric not null default 0,
  valor_hora       numeric not null default 0,
  obra_asignada_id text references public.obras(id) on delete set null,
  activo           boolean not null default true,
  notas            text not null default '',
  created_by       uuid references auth.users(id) on delete set null default auth.uid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists idx_empleados_obra on public.empleados (obra_asignada_id);

drop trigger if exists empleados_updated on public.empleados;
create trigger empleados_updated
  before update on public.empleados
  for each row execute function public.set_updated_at();

create table if not exists public.movimientos (
  id          text primary key,
  obra_id     text references public.obras(id) on delete cascade,
  empleado_id text references public.empleados(id) on delete set null,
  tipo        text not null check (tipo in ('ingreso','egreso')),
  fecha       text not null default '',
  contra      text not null default '',
  concepto    text not null default '',
  monto       numeric not null default 0 check (monto >= 0),
  categoria   text not null default 'otros' check (categoria in ('materiales','mano_obra','subcontrato','equipos','honorarios','impuestos','otros')),
  pagado      boolean not null default true,
  vencimiento text not null default '',
  created_by  uuid references auth.users(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_movimientos_obra on public.movimientos (obra_id);
create index if not exists idx_movimientos_empleado on public.movimientos (empleado_id);

drop trigger if exists movimientos_updated on public.movimientos;
create trigger movimientos_updated
  before update on public.movimientos
  for each row execute function public.set_updated_at();

create table if not exists public.pagos_empleados (
  id              text primary key,
  empleado_id     text not null references public.empleados(id) on delete cascade,
  obra_id         text references public.obras(id) on delete set null,
  movimiento_id   text references public.movimientos(id) on delete set null,
  fecha           text not null default '',
  dias_trabajados numeric not null default 0,
  horas_extra     numeric not null default 0,
  monto           numeric not null default 0 check (monto >= 0),
  concepto        text not null default '',
  pagado          boolean not null default true,
  created_by      uuid references auth.users(id) on delete set null default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_pagos_empleados_emp on public.pagos_empleados (empleado_id);
create index if not exists idx_pagos_empleados_obra on public.pagos_empleados (obra_id);
create index if not exists idx_pagos_empleados_mov on public.pagos_empleados (movimiento_id);

drop trigger if exists pagos_empleados_updated on public.pagos_empleados;
create trigger pagos_empleados_updated
  before update on public.pagos_empleados
  for each row execute function public.set_updated_at();

create table if not exists public.recordatorios (
  id         text primary key,
  obra_id    text not null references public.obras(id) on delete cascade,
  fecha      text not null default '',
  titulo     text not null,
  tipo       text not null default 'otro' check (tipo in ('pago','material','inspeccion','otro')),
  hecho      boolean not null default false,
  creado_en  text not null default '',
  updated_at timestamptz not null default now()
);

create index if not exists idx_recordatorios_obra on public.recordatorios (obra_id);

drop trigger if exists recordatorios_updated on public.recordatorios;
create trigger recordatorios_updated
  before update on public.recordatorios
  for each row execute function public.set_updated_at();

create table if not exists public.notas_obra (
  id         text primary key,
  obra_id    text not null references public.obras(id) on delete cascade,
  fecha      text not null,
  texto      text not null,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists idx_notas_obra_obra on public.notas_obra (obra_id);

create table if not exists public.contactos (
  id         text primary key,
  tipo       text not null default 'proveedor' check (tipo in ('cliente','proveedor','subcontratista','otro')),
  nombre     text not null,
  empresa    text not null default '',
  rubro      text not null default '',
  telefono   text not null default '',
  email      text not null default '',
  cuit       text not null default '',
  direccion  text not null default '',
  notas      text not null default '',
  activo     boolean not null default true,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists contactos_updated on public.contactos;
create trigger contactos_updated
  before update on public.contactos
  for each row execute function public.set_updated_at();

create table if not exists public.ordenes_compra (
  id              text primary key,
  obra_id         text references public.obras(id) on delete cascade,
  proveedor       text not null default '',
  material_key    text not null,
  material_nombre text not null,
  cantidad        numeric not null default 0,
  unidad          text not null default '',
  monto           numeric not null default 0,
  estado          text not null default 'pendiente' check (estado in ('pendiente','comprado','recibido')),
  fecha           text not null default '',
  notas           text not null default '',
  movimiento_id   text references public.movimientos(id) on delete set null,
  created_by      uuid references auth.users(id) on delete set null default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists idx_ordenes_compra_obra on public.ordenes_compra (obra_id);
create index if not exists idx_ordenes_compra_mov on public.ordenes_compra (movimiento_id);

drop trigger if exists ordenes_compra_updated on public.ordenes_compra;
create trigger ordenes_compra_updated
  before update on public.ordenes_compra
  for each row execute function public.set_updated_at();

create table if not exists public.archivos_nube (
  id           text primary key,
  bucket       text not null check (bucket in ('pdfs','backups')),
  storage_path text not null unique,
  nombre       text not null,
  tipo         text not null check (tipo in ('presupuesto_pdf','backup_json','documento')),
  obra_id      text references public.obras(id) on delete set null,
  size_bytes   bigint not null default 0,
  created_by   uuid references auth.users(id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now()
);

create index if not exists idx_archivos_nube_bucket on public.archivos_nube (bucket, created_at desc);
create index if not exists idx_archivos_nube_obra on public.archivos_nube (obra_id);

create table if not exists public.keep_alive (
  id        int primary key default 1 check (id = 1),
  last_ping timestamptz not null default now()
);

insert into public.keep_alive (id, last_ping) values (1, now()) on conflict (id) do nothing;

alter table public.profiles enable row level security;
drop policy if exists profiles_sel on public.profiles;
create policy profiles_sel on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id or (select private.es_admin()));

drop policy if exists profiles_upd on public.profiles;
create policy profiles_upd on public.profiles
  for update to authenticated
  using ((select private.es_admin()))
  with check ((select private.es_admin()));

alter table public.keep_alive enable row level security;
drop policy if exists keep_alive_sel on public.keep_alive;
create policy keep_alive_sel on public.keep_alive
  for select to anon, authenticated
  using (true);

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
    execute format('create policy %I on public.%I for select to authenticated using ((select private.es_autorizado()))', t || '_sel', t);
    execute format('drop policy if exists %I on public.%I', t || '_ins', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select private.es_editor()))', t || '_ins', t);
    execute format('drop policy if exists %I on public.%I', t || '_upd', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select private.es_editor())) with check ((select private.es_editor()))', t || '_upd', t);
    execute format('drop policy if exists %I on public.%I', t || '_del', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select private.es_editor()))', t || '_del', t);
  end loop;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('pdfs', 'pdfs', false, 20971520, array['application/pdf']),
  ('backups', 'backups', false, 20971520, array['application/json'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists ar_storage_sel on storage.objects;
create policy ar_storage_sel on storage.objects
  for select to authenticated
  using (bucket_id in ('pdfs', 'backups') and (select private.es_autorizado()));

drop policy if exists ar_storage_ins on storage.objects;
create policy ar_storage_ins on storage.objects
  for insert to authenticated
  with check (bucket_id in ('pdfs', 'backups') and (select private.es_editor()));

drop policy if exists ar_storage_upd on storage.objects;
create policy ar_storage_upd on storage.objects
  for update to authenticated
  using (bucket_id in ('pdfs', 'backups') and (select private.es_editor()))
  with check (bucket_id in ('pdfs', 'backups') and (select private.es_editor()));

drop policy if exists ar_storage_del on storage.objects;
create policy ar_storage_del on storage.objects
  for delete to authenticated
  using (bucket_id in ('pdfs', 'backups') and (select private.es_editor()));
