-- ============================================================================
-- Family to Family — Supabase schema (source of truth)
-- Applied to project `famtofam` (aaslhjdpyaydwkmuxvss) via migration
-- `phase2_auth_family_pages`. Idempotent — safe to re-run.
--
-- Pre-existing in the project (NOT created here):
--   • tables: profiles, family_profiles, donations (RLS already enabled)
--   • trigger `on_auth_user_created` -> public.handle_new_user(): inserts a
--     profiles row (id, full_name) on signup; role defaults to 'donor'.
--     Family/admin roles are set explicitly by app code afterwards.
--   • storage bucket `family-photos` (public)
-- ============================================================================

-- ── profiles: self insert/update (select-own already exists as
--    "users can read own profile") ──────────────────────────────────────────
drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check (auth.uid() = id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- ── family_profiles: widen CHECK constraints (add 'draft' status, 'prisoner'
--    category) to match the app's lifecycle and 5 categories ────────────────
alter table public.family_profiles drop constraint if exists family_profiles_registration_status_check;
alter table public.family_profiles add constraint family_profiles_registration_status_check
  check (registration_status in ('draft','pending','approved','rejected'));

alter table public.family_profiles drop constraint if exists family_profiles_category_id_check;
alter table public.family_profiles add constraint family_profiles_category_id_check
  check (category_id in ('disability','died','missing','active','prisoner'));

-- ── family_profiles: account link + structured profile fields ───────────────
alter table public.family_profiles add column if not exists user_id          uuid references auth.users(id) on delete set null;
alter table public.family_profiles add column if not exists member_status     text;     -- died|missing|prisoner|wounded|active
alter table public.family_profiles add column if not exists member_bio        text;     -- short bio (<=600)
alter table public.family_profiles add column if not exists member_birthday   date;
alter table public.family_profiles add column if not exists member_event_date date;     -- death/missing/capture date
alter table public.family_profiles add column if not exists family_members    jsonb default '[]'::jsonb;  -- [{id,name,relation,birthday}]
alter table public.family_profiles add column if not exists gallery_photos    jsonb default '[]'::jsonb;  -- [public url] (first = card hero)
alter table public.family_profiles add column if not exists documents         jsonb default '[]'::jsonb;  -- [{name,path}] in private bucket
alter table public.family_profiles add column if not exists payment_methods   jsonb default '[]'::jsonb;  -- [{type,value,label}]
alter table public.family_profiles add column if not exists story_uk          text;
alter table public.family_profiles add column if not exists story_en          text;
alter table public.family_profiles add column if not exists rejection_note    text;
-- children jsonb already exists; item shape extended in app code to {id,name,birthday}.
create index if not exists family_profiles_user_id_idx on public.family_profiles (user_id);

-- ── helper: is the current user an admin? ───────────────────────────────────
create or replace function public.is_admin()
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ── family_profiles policies: public sees only approved; families manage
--    their own row; admins manage everything. (admin_select pre-exists.)
--    Old permissive anon write policies are removed. ──────────────────────────
drop policy if exists anon_insert on public.family_profiles;
drop policy if exists anon_update on public.family_profiles;

drop policy if exists family_public_read_approved on public.family_profiles;
create policy family_public_read_approved on public.family_profiles
  for select using (registration_status = 'approved');

drop policy if exists family_owner_read on public.family_profiles;
create policy family_owner_read on public.family_profiles
  for select to authenticated using (user_id = auth.uid());

drop policy if exists family_owner_insert on public.family_profiles;
create policy family_owner_insert on public.family_profiles
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists family_owner_update on public.family_profiles;
create policy family_owner_update on public.family_profiles
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists family_admin_update on public.family_profiles;
create policy family_admin_update on public.family_profiles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ── donations: record which payment rail the donor used (e.g. monobank_jar,
--    paypal, swift). Amount stays a USD intent; currency column pre-exists. ───
alter table public.donations add column if not exists method text;

-- ── donations: SELECT policies (funding totals + donor history).
--    INSERT (anyone) and admin UPDATE already exist. ─────────────────────────
drop policy if exists donations_select_approved on public.donations;
create policy donations_select_approved on public.donations
  for select using (status = 'approved');

drop policy if exists donations_own_select on public.donations;
create policy donations_own_select on public.donations
  for select to authenticated using (donor_email = auth.email());

-- ── storage: private documents bucket ───────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('family-documents', 'family-documents', false)
on conflict (id) do nothing;

-- Files stored under '<user_id>/...'. Owner manages own folder; admins can read.
drop policy if exists family_docs_insert_own on storage.objects;
create policy family_docs_insert_own on storage.objects
  for insert to authenticated
  with check (bucket_id = 'family-documents' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists family_docs_select_own_or_admin on storage.objects;
create policy family_docs_select_own_or_admin on storage.objects
  for select to authenticated
  using (bucket_id = 'family-documents' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

drop policy if exists family_docs_delete_own on storage.objects;
create policy family_docs_delete_own on storage.objects
  for delete to authenticated
  using (bucket_id = 'family-documents' and (storage.foldername(name))[1] = auth.uid()::text);

-- ── storage: allow authenticated families to upload gallery photos to the
--    existing public `family-photos` bucket (anon_upload also pre-exists). ───
drop policy if exists family_photos_auth_insert on storage.objects;
create policy family_photos_auth_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'family-photos');

drop policy if exists family_photos_auth_update on storage.objects;
create policy family_photos_auth_update on storage.objects
  for update to authenticated using (bucket_id = 'family-photos') with check (bucket_id = 'family-photos');
