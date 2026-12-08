-- Corley's Island realism check (js/realism.js, docs/realism.html). At the end of every island tour test on the Vercel
-- site the game sends ten pictures of the same views (640 x 360 JPEG data URLs, about 400 KB a set) with its version,
-- graphics level and graphics card name. The table is closed to the public API and reached only through these
-- functions; a set holds no save data. Only the newest 60 sets are kept.
create table if not exists public.island_realism_shots (
  id bigserial primary key,
  t timestamptz not null default now(),
  v int not null,
  gfx text not null check (length(gfx) <= 40),
  device text not null check (length(device) <= 200),
  shots jsonb not null check (length(shots::text) <= 1500000)
);
alter table public.island_realism_shots enable row level security;
revoke all on public.island_realism_shots from anon, authenticated;
create index if not exists island_realism_shots_t on public.island_realism_shots (t desc);

-- add a set (only data URLs of JPEG pictures, under known view ids); returns its id
create or replace function public.island_realism_put(p_v int, p_gfx text, p_device text, p_shots jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare nid bigint; k text; val jsonb;
begin
  if jsonb_typeof(p_shots) <> 'object' then raise exception 'shots must be an object'; end if;
  for k, val in select * from jsonb_each(p_shots) loop
    if k !~ '^[a-z]{2,12}$' then raise exception 'bad view id'; end if;
    if jsonb_typeof(val) <> 'string' or left(val #>> '{}', 23) <> 'data:image/jpeg;base64,' then raise exception 'bad picture'; end if;
  end loop;
  insert into public.island_realism_shots(v, gfx, device, shots)
    values (p_v, left(coalesce(p_gfx, ''), 40), left(coalesce(p_device, ''), 200), p_shots) returning id into nid;
  delete from public.island_realism_shots where id in (select id from public.island_realism_shots order by t desc offset 60);
  return nid;
end $$;

-- the newest sets (at most 6), newest first, pictures and all: what docs/realism.html shows
create or replace function public.island_realism_list(p_n int) returns table(t timestamptz, v int, gfx text, device text, shots jsonb)
language sql stable security definer set search_path = '' as $$
  select r.t, r.v, r.gfx, r.device, r.shots from public.island_realism_shots r order by r.t desc limit least(greatest(p_n, 1), 6)
$$;

grant execute on function public.island_realism_put(int, text, text, jsonb) to anon;
grant execute on function public.island_realism_list(int) to anon;
