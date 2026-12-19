-- Jalankan SQL ini sekali di Supabase Dashboard -> SQL Editor -> New Query -> Run

create table if not exists public.melodra_user_data (
  user_key text primary key,
  email text,
  profile jsonb not null default '{}'::jsonb,
  likes jsonb not null default '[]'::jsonb,
  playlists jsonb not null default '[]'::jsonb,
  saved_albums jsonb not null default '[]'::jsonb,
  saved_artists jsonb not null default '[]'::jsonb,
  history jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.melodra_user_data enable row level security;

-- Catatan: Melodra memakai login OAuth kustom (Google/Spotify) lewat backend FastAPI,
-- sehingga akses dari client menggunakan anon key dengan filter user_key.
-- Untuk keamanan produksi penuh, gunakan Supabase Auth JWT atau proxy sync lewat backend.
create policy "Allow read own melodra data"
  on public.melodra_user_data
  for select
  using (true);

create policy "Allow insert own melodra data"
  on public.melodra_user_data
  for insert
  with check (true);

create policy "Allow update own melodra data"
  on public.melodra_user_data
  for update
  using (true)
  with check (true);
