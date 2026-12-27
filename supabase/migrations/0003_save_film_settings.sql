-- Both changes commit together under the calling user's row policies.
create or replace function public.save_film_settings(profile jsonb, preferences jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  account uuid := auth.uid();
  pref public.user_preferences;
begin
  if account is null or (profile->>'id')::uuid is distinct from account
    or (preferences->>'user_id')::uuid is distinct from account then
    raise exception 'Account mismatch';
  end if;
  pref := jsonb_populate_record(null::public.user_preferences, preferences);
  insert into public.profiles (id, display_name, bio)
    values (account, profile->>'display_name', profile->>'bio')
    on conflict (id) do update set display_name = excluded.display_name, bio = excluded.bio;
  insert into public.user_preferences (user_id, favorite_genres, preferred_languages, favorite_moods,
    minimum_rating, region, no_spoilers, avoid_watched, avoid_rejected, avoid_recent)
    values (account, pref.favorite_genres, pref.preferred_languages, pref.favorite_moods,
      pref.minimum_rating, pref.region, pref.no_spoilers, pref.avoid_watched, pref.avoid_rejected, pref.avoid_recent)
    on conflict (user_id) do update set
      favorite_genres = excluded.favorite_genres, preferred_languages = excluded.preferred_languages,
      favorite_moods = excluded.favorite_moods, minimum_rating = excluded.minimum_rating,
      region = excluded.region, no_spoilers = excluded.no_spoilers, avoid_watched = excluded.avoid_watched,
      avoid_rejected = excluded.avoid_rejected, avoid_recent = excluded.avoid_recent;
end $$;
revoke all on function public.save_film_settings(jsonb, jsonb) from public, anon;
grant execute on function public.save_film_settings(jsonb, jsonb) to authenticated;
