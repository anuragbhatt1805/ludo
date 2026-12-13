-- Initial schema for Online Custom Ludo (v1)

create extension if not exists pgcrypto;

create table public.profiles (
  user_id uuid primary key references auth.users on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 20),
  created_at timestamptz not null default now()
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  invite_code text not null unique,
  host_id uuid not null references auth.users,
  house_count int check (house_count between 4 and 8),
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'finished')),
  lobby_version bigint not null default 1,
  created_at timestamptz not null default now()
);
create index rooms_created_at_idx on public.rooms (created_at);

create table public.room_players (
  room_id uuid not null references public.rooms on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  seat int not null check (seat between 0 and 7),
  colour text not null,
  ready boolean not null default false,
  miss_count int not null default 0,
  state text not null default 'active' check (state in ('active', 'removed', 'finished')),
  rank int,
  seat_token_hash text not null,
  stream_id uuid,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id),
  unique (room_id, seat),
  unique (room_id, colour)
);

create table public.game_states (
  room_id uuid primary key references public.rooms on delete cascade,
  version bigint not null default 1,
  state jsonb not null,
  turn_seat int not null,
  deadline_at timestamptz
);
create index game_states_deadline_at_idx on public.game_states (deadline_at);

create table public.game_events (
  room_id uuid not null references public.rooms on delete cascade,
  version bigint not null,
  seq int not null,
  type text not null,
  payload jsonb not null,
  primary key (room_id, version, seq)
);

create table public.processed_actions (
  room_id uuid not null references public.rooms on delete cascade,
  action_id uuid not null,
  primary key (room_id, action_id)
);

-- Kept permanently: no foreign key to rooms
create table public.match_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  room_id uuid not null,
  players int not null,
  rank int not null,
  finished_at timestamptz not null default now(),
  unique (user_id, room_id)
);

create table public.system_heartbeat (
  id int primary key default 1 check (id = 1),
  last_tick_at timestamptz not null default now()
);

insert into public.system_heartbeat (id) values (1) on conflict (id) do nothing;

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.game_states enable row level security;
alter table public.game_events enable row level security;
alter table public.processed_actions enable row level security;
alter table public.match_history enable row level security;
alter table public.system_heartbeat enable row level security;

create policy own_profile on public.profiles
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy own_history on public.match_history
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Atomic state transition function (server-only)
create or replace function public.commit_game(
  p_room_id uuid,
  p_expected_version bigint,
  p_action_id uuid,
  p_state jsonb,
  p_turn_seat int,
  p_deadline_at timestamptz,
  p_events jsonb,
  p_player_updates jsonb default '[]'::jsonb,
  p_room_status text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_version bigint;
  v_player_count int;
begin
  insert into public.processed_actions (room_id, action_id)
  values (p_room_id, p_action_id)
  on conflict (room_id, action_id) do nothing;

  if not found then
    return jsonb_build_object('status', 'duplicate');
  end if;

  update public.game_states
  set
    version = version + 1,
    state = p_state,
    turn_seat = p_turn_seat,
    deadline_at = p_deadline_at
  where room_id = p_room_id
    and version = p_expected_version
  returning version into v_new_version;

  if not found then
    raise exception 'VERSION_CONFLICT' using errcode = 'P0001';
  end if;

  if p_events is not null and jsonb_array_length(p_events) > 0 then
    insert into public.game_events (room_id, version, seq, type, payload)
    select
      p_room_id,
      v_new_version,
      (e.ord - 1)::int,
      coalesce(e.elem->>'type', 'unknown'),
      e.elem
    from jsonb_array_elements(p_events) with ordinality as e(elem, ord);
  end if;

  if p_player_updates is not null and jsonb_array_length(p_player_updates) > 0 then
    update public.room_players rp
    set
      miss_count = coalesce((upd->>'miss_count')::int, rp.miss_count),
      state = coalesce(upd->>'state', rp.state),
      rank = case
        when upd ? 'rank' then (upd->>'rank')::int
        else rp.rank
      end
    from jsonb_array_elements(p_player_updates) as upd
    where rp.room_id = p_room_id
      and rp.user_id = (upd->>'user_id')::uuid;
  end if;

  if p_room_status is not null then
    update public.rooms
    set status = p_room_status
    where id = p_room_id;
  end if;

  if p_room_status = 'finished' then
    select count(*) into v_player_count
    from public.room_players
    where room_id = p_room_id;

    insert into public.match_history (user_id, room_id, players, rank)
    select
      rp.user_id,
      p_room_id,
      v_player_count,
      rp.rank
    from public.room_players rp
    join auth.users u on u.id = rp.user_id
    where rp.room_id = p_room_id
      and coalesce(u.is_anonymous, false) = false
      and rp.rank is not null
    on conflict (user_id, room_id) do nothing;
  end if;

  return jsonb_build_object('status', 'committed', 'version', v_new_version);
end;
$$;

revoke all on function public.commit_game(uuid, bigint, uuid, jsonb, int, timestamptz, jsonb, jsonb, text)
  from public, anon, authenticated;
grant execute on function public.commit_game(uuid, bigint, uuid, jsonb, int, timestamptz, jsonb, jsonb, text)
  to service_role;
