-- Additive migration. No changes to private user_data, existing auth, or existing records.
begin;
create table public.social_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(trim(display_name)) between 1 and 40),
  bio text not null default '' check (char_length(bio) <= 160),
  avatar text not null default '' check (char_length(avatar) <= 90000 and
    (avatar = '' or avatar ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$')),
  is_public boolean not null default false
);
alter table public.social_profiles enable row level security;
revoke all on public.social_profiles from public, anon, authenticated;
grant select, insert, update, delete on public.social_profiles to authenticated;
create policy "Own or opted-in profile" on public.social_profiles for select to authenticated
using (user_id = (select auth.uid()) or is_public);
create policy "Create own profile" on public.social_profiles for insert to authenticated
with check (user_id = (select auth.uid()));
create policy "Edit own profile" on public.social_profiles for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Delete own profile" on public.social_profiles for delete to authenticated
using (user_id = (select auth.uid()));
create table public.social_follows (
  follower_id uuid not null references public.social_profiles(user_id) on delete cascade,
  following_id uuid not null references public.social_profiles(user_id) on delete cascade,
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index social_follows_following_idx on public.social_follows(following_id);
alter table public.social_follows enable row level security;
revoke all on public.social_follows from public, anon, authenticated;
grant select, insert, delete on public.social_follows to authenticated;
create policy "Read own connections" on public.social_follows for select to authenticated
using ((select auth.uid()) in (follower_id, following_id));
create policy "Follow discoverable profiles as self" on public.social_follows for insert to authenticated
with check (follower_id = (select auth.uid()) and exists (
  select 1 from public.social_profiles p where p.user_id = following_id and p.is_public
));
create policy "Unfollow or remove follower" on public.social_follows for delete to authenticated
using ((select auth.uid()) in (follower_id, following_id));
commit;
