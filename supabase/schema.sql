-- Игра по сети. Выполните этот файл целиком в Supabase: SQL Editor -> Run.
--
-- Прямого доступа к таблице из браузера нет: всё идёт через функции ниже.
-- Они проверяют, кто ходит и чья очередь. Правила самих шахмат проверяет
-- chess.js в браузере обоих игроков.

create table if not exists public.games (
  id          uuid primary key default gen_random_uuid(),
  white_token uuid,
  black_token uuid,
  moves       text[]  not null default '{}',   -- 'e2e4', 'a7a8q'
  undo_by     text    check (undo_by in ('w', 'b')),
  map_allowed boolean not null default true,
  version     integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- RLS без политик: anon не может ни читать, ни менять таблицу напрямую
alter table public.games enable row level security;
revoke all on public.games from anon, authenticated;

-- Что видит клиент. Чужие токены наружу не отдаются.
create or replace function public.game_view(g public.games, p_token uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', g.id,
    'moves', to_jsonb(g.moves),
    'version', g.version,
    'undo_by', g.undo_by,
    'map_allowed', g.map_allowed,
    'color', case when g.white_token = p_token then 'w'
                  when g.black_token = p_token then 'b' end,
    'full', g.white_token is not null and g.black_token is not null
  )
$$;

create or replace function public.create_game(p_token uuid, p_color text, p_map_allowed boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  if p_token is null or p_color not in ('w', 'b') then
    raise exception 'bad_request';
  end if;
  insert into public.games (white_token, black_token, map_allowed)
  values (
    case when p_color = 'w' then p_token end,
    case when p_color = 'b' then p_token end,
    coalesce(p_map_allowed, true)
  )
  returning * into g;
  return public.game_view(g, p_token);
end $$;

create or replace function public.get_game(p_id uuid, p_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  select * into g from public.games where id = p_id;
  if not found then raise exception 'game_not_found'; end if;
  return public.game_view(g, p_token);
end $$;

-- Занять свободное место. Повторный вызов тем же игроком ничего не меняет.
create or replace function public.join_game(p_id uuid, p_token uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  if p_token is null then raise exception 'bad_request'; end if;
  select * into g from public.games where id = p_id for update;
  if not found then raise exception 'game_not_found'; end if;

  if p_token is not distinct from g.white_token
     or p_token is not distinct from g.black_token then
    return public.game_view(g, p_token);
  end if;

  if g.white_token is null then
    g.white_token := p_token;
  elsif g.black_token is null then
    g.black_token := p_token;
  else
    return public.game_view(g, p_token);  -- мест нет, только наблюдать
  end if;

  update public.games
     set white_token = g.white_token, black_token = g.black_token,
         version = version + 1, updated_at = now()
   where id = p_id
  returning * into g;
  return public.game_view(g, p_token);
end $$;

create or replace function public.make_move(p_id uuid, p_token uuid, p_move text, p_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  g public.games;
  my_color text;
  turn text;
begin
  select * into g from public.games where id = p_id for update;
  if not found then raise exception 'game_not_found'; end if;

  my_color := case when g.white_token = p_token then 'w'
                   when g.black_token = p_token then 'b' end;
  turn := case when cardinality(g.moves) % 2 = 0 then 'w' else 'b' end;

  if my_color is null then raise exception 'not_a_player'; end if;
  if g.white_token is null or g.black_token is null then raise exception 'no_opponent'; end if;
  if g.version is distinct from p_version then raise exception 'stale'; end if;
  if my_color <> turn then raise exception 'not_your_turn'; end if;
  if p_move is null or p_move !~ '^[a-h][1-8][a-h][1-8][qrbn]?$' or cardinality(g.moves) >= 2000 then
    raise exception 'bad_move';
  end if;

  update public.games
     set moves = array_append(moves, p_move), undo_by = null,
         version = version + 1, updated_at = now()
   where id = p_id
  returning * into g;
  return public.game_view(g, p_token);
end $$;

create or replace function public.request_undo(p_id uuid, p_token uuid, p_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  g public.games;
  my_color text;
begin
  select * into g from public.games where id = p_id for update;
  if not found then raise exception 'game_not_found'; end if;

  my_color := case when g.white_token = p_token then 'w'
                   when g.black_token = p_token then 'b' end;

  if my_color is null then raise exception 'not_a_player'; end if;
  if g.version is distinct from p_version then raise exception 'stale'; end if;
  if g.undo_by is not null
     or cardinality(g.moves) < (case when my_color = 'w' then 1 else 2 end) then
    raise exception 'nothing_to_undo';
  end if;

  update public.games
     set undo_by = my_color, version = version + 1, updated_at = now()
   where id = p_id
  returning * into g;
  return public.game_view(g, p_token);
end $$;

-- Соперник соглашается или отказывает; автор просьбы может только отозвать её.
create or replace function public.answer_undo(p_id uuid, p_token uuid, p_accept boolean, p_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  g public.games;
  my_color text;
  turn text;
  keep integer;
begin
  select * into g from public.games where id = p_id for update;
  if not found then raise exception 'game_not_found'; end if;

  my_color := case when g.white_token = p_token then 'w'
                   when g.black_token = p_token then 'b' end;

  if my_color is null then raise exception 'not_a_player'; end if;
  if g.version is distinct from p_version then raise exception 'stale'; end if;
  if g.undo_by is null or (p_accept and g.undo_by = my_color) then
    raise exception 'bad_request';
  end if;

  keep := cardinality(g.moves);
  if p_accept then
    turn := case when keep % 2 = 0 then 'w' else 'b' end;
    -- отменяется последний ход просившего (и ответ на него, если он уже сделан)
    keep := keep - (case when turn = g.undo_by then 2 else 1 end);
  end if;

  update public.games
     set moves = moves[1:keep], undo_by = null,
         version = version + 1, updated_at = now()
   where id = p_id
  returning * into g;
  return public.game_view(g, p_token);
end $$;

revoke execute on function
  public.game_view(public.games, uuid),
  public.create_game(uuid, text, boolean),
  public.get_game(uuid, uuid),
  public.join_game(uuid, uuid),
  public.make_move(uuid, uuid, text, integer),
  public.request_undo(uuid, uuid, integer),
  public.answer_undo(uuid, uuid, boolean, integer)
from public, anon, authenticated;

grant execute on function
  public.create_game(uuid, text, boolean),
  public.get_game(uuid, uuid),
  public.join_game(uuid, uuid),
  public.make_move(uuid, uuid, text, integer),
  public.request_undo(uuid, uuid, integer),
  public.answer_undo(uuid, uuid, boolean, integer)
to anon, authenticated;
