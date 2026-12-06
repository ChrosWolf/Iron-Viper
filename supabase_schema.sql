-- Esquema y políticas RLS para la Leaderboard global de IRON VIPER
create table if not exists public.leaderboard (
  id bigint generated always as identity primary key,
  player_name text not null,
  category text not null,
  time_ms integer not null,
  score integer not null default 0,
  created_at timestamptz not null default now(),
  constraint leaderboard_player_name_len check (char_length(btrim(player_name)) between 1 and 16),
  constraint leaderboard_category_valid check (category in ('campaign', 'stage_1', 'stage_2', 'stage_3', 'stage_4', 'stage_5')),
  constraint leaderboard_time_bounds check (
    (category = 'campaign' and time_ms between 100000 and 36000000)
    or (category <> 'campaign' and time_ms between 18000 and 7200000)
  ),
  constraint leaderboard_score_bounds check (score between 0 and 1000000)
);

-- Índice compuesto para consultar el Top N por categoría ordenado por menor tiempo y mayor puntaje
create index if not exists leaderboard_category_time_score_idx
  on public.leaderboard (category, time_ms asc, score desc);

-- Habilitar Row Level Security y otorgar mínimos privilegios públicos (solo lectura e inserción)
alter table public.leaderboard enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert on table public.leaderboard to anon, authenticated;

drop policy if exists "leaderboard_public_select" on public.leaderboard;
create policy "leaderboard_public_select"
  on public.leaderboard
  for select
  to anon, authenticated
  using (true);

drop policy if exists "leaderboard_public_insert" on public.leaderboard;
create policy "leaderboard_public_insert"
  on public.leaderboard
  for insert
  to anon, authenticated
  with check (
    char_length(btrim(player_name)) between 1 and 16
    and category in ('campaign', 'stage_1', 'stage_2', 'stage_3', 'stage_4', 'stage_5')
    and (
      (category = 'campaign' and time_ms between 100000 and 36000000)
      or (category <> 'campaign' and time_ms between 18000 and 7200000)
    )
    and score between 0 and 1000000
  );
