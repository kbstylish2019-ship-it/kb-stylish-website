-- Admin-editable home offer popup + banner carousel, read by the website and the mobile app (6 Dec 2026).
--
-- action_route holds a DESTINATION KEY, not a path: the app and the site route differently
-- ('/(customer)/(tabs)/bookings' vs '/book-a-stylist'), so each client maps the key to its own route.
-- Keep the list in step with HOME_DESTINATIONS in the web (src/lib/homeContent.ts) and the app
-- (src/lib/api/homeContent.ts).
--
-- Reads: anyone (anon included) sees active rows inside their date window. Writes: admins only,
-- checked in Postgres via user_has_role, so the admin UI is not the security boundary.

create table if not exists public.home_popup (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  body text not null default '' check (char_length(body) <= 240),
  cta_text text not null default 'Book now' check (char_length(cta_text) between 1 and 30),
  image_url text,
  action_route text not null default 'book'
    check (action_route in ('book', 'shop', 'rewards', 'appointments')),
  is_active boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint home_popup_window check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create table if not exists public.home_banners (
  id uuid primary key default gen_random_uuid(),
  -- 9:5 phone cut (1080x600). Used by the app and by the site on narrow screens.
  image_url text not null,
  -- Optional 3:1 desktop cut (2400x800) for the website; falls back to image_url.
  image_url_desktop text,
  label text not null check (char_length(label) between 1 and 120),
  action_route text not null default 'book'
    check (action_route in ('book', 'shop', 'rewards', 'appointments')),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists home_banners_active_order_idx on public.home_banners (is_active, sort_order);

drop trigger if exists home_popup_set_updated_at on public.home_popup;
create trigger home_popup_set_updated_at before update on public.home_popup
  for each row execute function public.set_updated_at();
drop trigger if exists home_banners_set_updated_at on public.home_banners;
create trigger home_banners_set_updated_at before update on public.home_banners
  for each row execute function public.set_updated_at();

alter table public.home_popup enable row level security;
alter table public.home_banners enable row level security;

drop policy if exists "home_popup public read active" on public.home_popup;
create policy "home_popup public read active" on public.home_popup
  for select to anon, authenticated
  using (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()));

drop policy if exists "home_popup admin all" on public.home_popup;
create policy "home_popup admin all" on public.home_popup
  for all to authenticated
  using (public.user_has_role((select auth.uid()), 'admin'))
  with check (public.user_has_role((select auth.uid()), 'admin'));

drop policy if exists "home_banners public read active" on public.home_banners;
create policy "home_banners public read active" on public.home_banners
  for select to anon, authenticated
  using (is_active);

drop policy if exists "home_banners admin all" on public.home_banners;
create policy "home_banners admin all" on public.home_banners
  for all to authenticated
  using (public.user_has_role((select auth.uid()), 'admin'))
  with check (public.user_has_role((select auth.uid()), 'admin'));

grant select on public.home_popup, public.home_banners to anon, authenticated;
grant insert, update, delete on public.home_popup, public.home_banners to authenticated;

-- Public bucket for popup and banner artwork. Admin-only writes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('home-media', 'home-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "home-media public read" on storage.objects;
create policy "home-media public read" on storage.objects
  for select using (bucket_id = 'home-media');
drop policy if exists "home-media admin insert" on storage.objects;
create policy "home-media admin insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'home-media' and public.user_has_role((select auth.uid()), 'admin'));
drop policy if exists "home-media admin update" on storage.objects;
create policy "home-media admin update" on storage.objects
  for update to authenticated
  using (bucket_id = 'home-media' and public.user_has_role((select auth.uid()), 'admin'));
drop policy if exists "home-media admin delete" on storage.objects;
create policy "home-media admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'home-media' and public.user_has_role((select auth.uid()), 'admin'));

-- Seed the popup that both apps show today (text from the client's own seasonal artwork), so nothing
-- changes for customers until an admin edits it. Banners are not seeded: while home_banners has no
-- active row, both apps keep showing their bundled AI banner set.
insert into public.home_popup (title, body, cta_text, action_route, is_active)
select 'Glow up before the big day',
       'Herbal Gold O-Step Facial + Free Haircut & Beard Trim — Rs. 999',
       'Book now', 'book', true
where not exists (select 1 from public.home_popup);
