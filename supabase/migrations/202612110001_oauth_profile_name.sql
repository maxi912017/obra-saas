-- Soporta nombres provenientes de Google / Apple OAuth (full_name, name) además de nombre manual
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
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'nombre'), ''),
      nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(new.raw_user_meta_data->>'name'), ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    case when not exists (select 1 from public.profiles) then 'admin' else 'pendiente' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
