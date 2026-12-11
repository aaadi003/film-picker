-- Security hardening. Run once, after 0001_init.sql (SQL editor, "Run and enable RLS" is fine).
-- It changes no column and no policy; it only adds limits and removes privileges nobody needs.

-- 1. Size limits, so one account cannot store unbounded data.
alter table public.profiles
  add constraint profiles_avatar_url_len check (avatar_url is null or char_length(avatar_url) <= 500);

alter table public.user_preferences
  add constraint prefs_genres_len check (cardinality(favorite_genres) <= 30),
  add constraint prefs_languages_len check (cardinality(preferred_languages) <= 40),
  add constraint prefs_moods_len check (cardinality(favorite_moods) <= 20);

alter table public.watchlists
  add constraint watchlists_genres_len check (cardinality(genre_ids) <= 20),
  add constraint watchlists_poster_len check (poster_path is null or char_length(poster_path) <= 200);

alter table public.movie_ratings
  add constraint ratings_genres_len check (cardinality(genre_ids) <= 20);

-- 2. Row caps per user. Re-saving a film that is already stored is always allowed.
create function public.limit_rows_per_user() returns trigger language plpgsql set search_path = '' as $$
declare
  cap integer := tg_argv[0]::integer;
  total integer;
  already boolean;
begin
  execute format('select exists (select 1 from public.%I where user_id = $1 and tmdb_movie_id = $2)', tg_table_name)
    into already using new.user_id, new.tmdb_movie_id;
  if already then return new; end if;
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into total using new.user_id;
  if total >= cap then
    raise exception 'Limit of % rows reached for %', cap, tg_table_name using errcode = '54000';
  end if;
  return new;
end $$;

create trigger watchlists_cap before insert on public.watchlists
  for each row execute function public.limit_rows_per_user(2000);
create trigger movie_ratings_cap before insert on public.movie_ratings
  for each row execute function public.limit_rows_per_user(5000);
create trigger watched_movies_cap before insert on public.watched_movies
  for each row execute function public.limit_rows_per_user(10000);
create trigger rejected_movies_cap before insert on public.rejected_movies
  for each row execute function public.limit_rows_per_user(10000);
create trigger recommendation_history_cap before insert on public.recommendation_history
  for each row execute function public.limit_rows_per_user(20000);

-- 3. Trigger functions are internal. Nobody should be able to call them through the API.
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.limit_rows_per_user() from public, anon, authenticated;

-- 4. Anything created in this schema later is not exposed to signed-out visitors by default.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on functions from anon;
alter default privileges in schema public revoke all on sequences from anon;
