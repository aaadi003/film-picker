-- Film Picker schema. Every table is private to its owner through Row Level Security.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 50),
  bio text not null default '' check (char_length(bio) <= 300),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  favorite_genres integer[] not null default '{}',
  preferred_languages text[] not null default '{}',
  favorite_moods text[] not null default '{}',
  minimum_rating numeric(3,1) not null default 0 check (minimum_rating between 0 and 10),
  region text not null default 'IN' check (region ~ '^[A-Z]{2}$'),
  no_spoilers boolean not null default false,
  avoid_watched boolean not null default true,
  avoid_rejected boolean not null default true,
  avoid_recent boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.watchlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  tmdb_movie_id integer not null check (tmdb_movie_id > 0),
  movie_title text not null check (char_length(movie_title) <= 500),
  poster_path text,
  release_date date,
  vote_average numeric(3,1) not null default 0,
  genre_ids integer[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (user_id, tmdb_movie_id)
);
create index watchlists_user_created on public.watchlists (user_id, created_at desc);

create table public.movie_ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  tmdb_movie_id integer not null check (tmdb_movie_id > 0),
  rating smallint not null check (rating between 1 and 10),
  genre_ids integer[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (user_id, tmdb_movie_id)
);

create table public.recommendation_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  tmdb_movie_id integer not null check (tmdb_movie_id > 0),
  recommendation_source text not null check (recommendation_source in ('preferences', 'ai', 'roulette', 'together')),
  recommended_at timestamptz not null default now(),
  unique (user_id, tmdb_movie_id)
);
create index recommendation_history_user_time on public.recommendation_history (user_id, recommended_at desc);

create table public.rejected_movies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  tmdb_movie_id integer not null check (tmdb_movie_id > 0),
  created_at timestamptz not null default now(),
  unique (user_id, tmdb_movie_id)
);

create table public.watched_movies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  tmdb_movie_id integer not null check (tmdb_movie_id > 0),
  created_at timestamptz not null default now(),
  unique (user_id, tmdb_movie_id)
);

create function public.touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger preferences_touch before update on public.user_preferences for each row execute function public.touch_updated_at();

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
create policy "own profile" on public.profiles for all to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

do $$
declare t text;
begin
  foreach t in array array['user_preferences', 'watchlists', 'movie_ratings', 'recommendation_history', 'rejected_movies', 'watched_movies'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own rows" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- Signed-out visitors get nothing; signed-in users are limited by the policies above.
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
