-- =====================================================================================
-- Familiar: initial database schema (Phase 1)
--
-- How to apply: Supabase dashboard → SQL Editor → paste this whole file → Run.
--
-- Privacy model, in one sentence: every row belongs to a patient, every patient belongs to
-- exactly one family account, and Row-Level Security (RLS) makes Postgres itself refuse to
-- return or change rows that belong to a different family — even if our app code had a bug.
-- =====================================================================================

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- The person practicing. One family account manages exactly one patient (UNIQUE).
create table public.patients (
  id uuid primary key default gen_random_uuid(),
  family_user_id uuid not null unique references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  -- Optional 4-digit PIN to leave Patient mode, stored as "salt:hash" (never the PIN itself).
  patient_mode_pin_hash text,
  created_at timestamptz not null default now()
);

-- A family photo. The image file itself lives in the private "photos" storage bucket.
create table public.photos (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients (id) on delete cascade,
  storage_path text not null,
  -- Optional short context from the family ("Ethan's hockey game last winter").
  -- Used later by Conversation mode (Phase 3).
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  -- Lets other tables reference (photo, patient) together - see items below.
  unique (id, patient_id)
);

-- One thing to name in a photo: an object ("mug") or someone ("Ethan").
create table public.items (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null,
  patient_id uuid not null references public.patients (id) on delete cascade,
  kind text not null check (kind in ('object', 'person')),
  word text not null check (char_length(word) between 1 and 40),
  -- Level-2 cue: "Something you drink from." / "your grandson"
  meaning_cue text check (char_length(meaning_cue) <= 120),
  -- Who wrote the label: the AI (needs family confirmation) or the family.
  source text not null default 'family' check (source in ('ai', 'family')),
  -- Only confirmed items appear in practice.
  confirmed boolean not null default false,
  -- Family voice recording (private "voice-cues" bucket) and its format (iPad records audio/mp4).
  voice_cue_path text,
  voice_cue_mime text,
  created_at timestamptz not null default now(),
  -- Composite foreign key: an item's photo must belong to the SAME patient as the item.
  -- This makes it impossible to attach an item to another family's photo.
  foreign key (photo_id, patient_id) references public.photos (id, patient_id) on delete cascade,
  unique (id, patient_id)
);

-- One practice attempt: which item, how much help (cue level 1-5) was needed, and the result.
create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null,
  patient_id uuid not null references public.patients (id) on delete cascade,
  -- Groups attempts from one sitting.
  session_id uuid not null,
  -- 1 = no cue, 2 = meaning, 3 = first sound, 4 = written, 5 = model (family voice / TTS)
  cue_level smallint not null check (cue_level between 1 and 5),
  result text not null check (result in ('correct', 'close', 'not_yet')),
  -- 'manual' = the "I got it" button; 'speech' = speech recognition (Phase 2)
  method text not null default 'manual' check (method in ('manual', 'speech')),
  heard_text text check (char_length(heard_text) <= 200),
  created_at timestamptz not null default now(),
  foreign key (item_id, patient_id) references public.items (id, patient_id) on delete cascade
);

create index photos_patient_idx on public.photos (patient_id, created_at desc);
create index items_photo_idx on public.items (photo_id);
create index items_patient_idx on public.items (patient_id);
create index attempts_patient_idx on public.attempts (patient_id, created_at desc);
create index attempts_item_idx on public.attempts (item_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Row-Level Security
-- ---------------------------------------------------------------------------

-- Helper: "is this patient managed by the currently signed-in user?"
-- SECURITY DEFINER lets it read the patients table without re-triggering RLS on it.
create or replace function public.is_my_patient(pid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.patients
    where id = pid and family_user_id = (select auth.uid())
  );
$$;

alter table public.patients enable row level security;
alter table public.photos   enable row level security;
alter table public.items    enable row level security;
alter table public.attempts enable row level security;

-- patients: you can only see and change the patient row that you own.
create policy "family manages own patient" on public.patients
  for all to authenticated
  using (family_user_id = (select auth.uid()))
  with check (family_user_id = (select auth.uid()));

-- photos / items / attempts: only rows for your own patient.
create policy "family manages own photos" on public.photos
  for all to authenticated
  using (public.is_my_patient(patient_id))
  with check (public.is_my_patient(patient_id));

create policy "family manages own items" on public.items
  for all to authenticated
  using (public.is_my_patient(patient_id))
  with check (public.is_my_patient(patient_id));

create policy "family manages own attempts" on public.attempts
  for all to authenticated
  using (public.is_my_patient(patient_id))
  with check (public.is_my_patient(patient_id));

-- ---------------------------------------------------------------------------
-- Private storage buckets
-- ---------------------------------------------------------------------------
-- public = false: files can only be fetched with a short-lived signed URL.
-- File paths always start with the patient's id, e.g. "3f2c…/a1b2….jpg".

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('photos', 'photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('voice-cues', 'voice-cues', false, 5242880, array['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/x-m4a'])
on conflict (id) do nothing;

-- Storage RLS: the first folder of the path must be the id of a patient you own.
-- (We compare as text so a malformed folder name simply doesn't match.)
create policy "family reads own files" on storage.objects
  for select to authenticated
  using (
    bucket_id in ('photos', 'voice-cues')
    and (storage.foldername(name))[1] in (
      select id::text from public.patients where family_user_id = (select auth.uid())
    )
  );

create policy "family uploads own files" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('photos', 'voice-cues')
    and (storage.foldername(name))[1] in (
      select id::text from public.patients where family_user_id = (select auth.uid())
    )
  );

create policy "family updates own files" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('photos', 'voice-cues')
    and (storage.foldername(name))[1] in (
      select id::text from public.patients where family_user_id = (select auth.uid())
    )
  );

create policy "family deletes own files" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('photos', 'voice-cues')
    and (storage.foldername(name))[1] in (
      select id::text from public.patients where family_user_id = (select auth.uid())
    )
  );
