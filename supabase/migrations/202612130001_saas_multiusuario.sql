-- ObraSaaS · Multiusuario abierto (Google + Email/Contraseña), licencias por producto (30 días / trial) y perfil de empresa editable

-- 1. Licencias por usuario y aplicación (arquitectura Hub & Spoke)
create table if not exists public.user_licenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  app_slug text not null,
  status text not null check (status in ('active', 'trialing', 'expired')),
  plan_type text not null default 'mensual' check (plan_type in ('trial', 'mensual', 'pago_unico')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, app_slug)
);

create index if not exists user_licenses_user_app_idx on public.user_licenses (user_id, app_slug);

alter table public.user_licenses enable row level security;

drop policy if exists user_licenses_sel_own on public.user_licenses;
create policy user_licenses_sel_own on public.user_licenses
  for select using (auth.uid() = user_id);

-- 2. Registro de pagos de Mercado Pago (idempotencia por mp_payment_id)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  app_slug text not null,
  mp_payment_id text not null unique,
  amount numeric(12,2) not null default 0,
  currency text not null default 'ARS',
  status text not null,
  days_granted integer not null default 30,
  raw_payload jsonb,
  created_at timestamptz not null default now()
);

alter table public.payments enable row level security;

drop policy if exists payments_sel_own on public.payments;
create policy payments_sel_own on public.payments
  for select using (auth.uid() = user_id);

-- 3. Perfil comercial editable por cada empresa/cliente (para encabezados y PDFs)
create table if not exists public.empresa_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nombre_empresa text not null default '',
  titular text not null default '',
  matricula text not null default '',
  direccion text not null default '',
  telefono text not null default '',
  email text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.empresa_profiles enable row level security;

drop policy if exists empresa_profiles_all_own on public.empresa_profiles;
create policy empresa_profiles_all_own on public.empresa_profiles
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Función de verificación de licencia activa (usada en RLS y consultas)
create or replace function public.has_active_license(p_app_slug text default 'calculadora_obras')
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.user_licenses l
    where l.user_id = auth.uid()
      and l.app_slug = p_app_slug
      and l.status in ('active', 'trialing')
      and (l.expires_at is null or l.expires_at > now())
  );
$$;

revoke all on function public.has_active_license(text) from public;
grant execute on function public.has_active_license(text) to authenticated;

-- 5. Función para acreditar días de licencia desde webhook (solo service_role)
create or replace function public.grant_license_days(
  p_user_id uuid,
  p_app_slug text,
  p_days integer,
  p_plan_type text default 'mensual'
)
returns public.user_licenses
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.user_licenses;
  v_next_exp timestamptz;
begin
  if p_plan_type = 'pago_unico' then
    v_next_exp := null;
  else
    select case
      when exists (select 1 from public.user_licenses l where l.user_id = p_user_id and l.app_slug = p_app_slug) then
        (select greatest(coalesce(l.expires_at, now()), now()) + make_interval(days => greatest(p_days, 1))
         from public.user_licenses l
         where l.user_id = p_user_id and l.app_slug = p_app_slug)
      else
        now() + make_interval(days => greatest(p_days, 1))
    end into v_next_exp;
  end if;

  insert into public.user_licenses (user_id, app_slug, status, plan_type, expires_at, updated_at)
  values (p_user_id, p_app_slug, 'active', p_plan_type, v_next_exp, now())
  on conflict (user_id, app_slug) do update
    set status = 'active',
        plan_type = excluded.plan_type,
        expires_at = v_next_exp,
        updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.grant_license_days(uuid, text, integer, text) from public, anon, authenticated;
grant execute on function public.grant_license_days(uuid, text, integer, text) to service_role;

-- 6. Abrir registro multiusuario en profiles y asignar 7 días de prueba al registrarse
create or replace function private.es_usuario_permitido()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.rol in ('admin', 'editor')
    )
    and public.has_active_license('calculadora_obras');
$$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  correo text := lower(coalesce(new.email, ''));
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
    'editor'
  )
  on conflict (id) do update
  set email = excluded.email;

  insert into public.user_licenses (user_id, app_slug, status, plan_type, expires_at)
  values (
    new.id,
    'calculadora_obras',
    'trialing',
    'trial',
    now() + interval '7 days'
  )
  on conflict (user_id, app_slug) do nothing;

  return new;
end;
$$;
