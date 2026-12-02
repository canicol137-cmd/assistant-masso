-- =====================================================================
-- Assistant Masso : préparation de la base Supabase
-- À coller UNE FOIS dans Supabase → SQL Editor → New query → Run.
--
-- Principe : la base ne reçoit QUE des données déjà chiffrées sur ton
-- appareil. Supabase ne voit que du charabia.
-- Règle d'intégrité : on peut AJOUTER et LIRE, jamais modifier ni effacer
-- (aucune règle « update » ni « delete » n'est créée).
-- =====================================================================

-- 1) Le coffre : ta clé de données, scellée avec ta phrase secrète
create table public.coffre (
  user_id uuid primary key default auth.uid() references auth.users,
  iv text not null,
  enveloppe text not null,
  cree_le timestamptz not null default now()
);

-- 2) Les versions de tes écritures (dépenses, revenus, notes…), chiffrées
create table public.versions (
  user_id uuid not null default auth.uid() references auth.users,
  id_ecriture uuid not null,
  version int not null,
  type text not null,
  enregistre_le timestamptz not null,
  iv text not null,
  donnees text not null,
  recu_le timestamptz not null default now(),
  primary key (user_id, id_ecriture, version)
);

-- 3) La liste des photos de reçus (les fichiers chiffrés vont dans « recus »)
create table public.photos (
  user_id uuid not null default auth.uid() references auth.users,
  id uuid not null,
  type_fichier text not null,
  iv text not null,
  ajoutee_le timestamptz not null,
  primary key (user_id, id)
);

-- 4) Sécurité : chaque personne ne voit que SES lignes (RLS)
alter table public.coffre enable row level security;
alter table public.versions enable row level security;
alter table public.photos enable row level security;

create policy "lire mon coffre" on public.coffre for select to authenticated using (user_id = (select auth.uid()));
create policy "creer mon coffre" on public.coffre for insert to authenticated with check (user_id = (select auth.uid()));
create policy "lire mes versions" on public.versions for select to authenticated using (user_id = (select auth.uid()));
create policy "ajouter mes versions" on public.versions for insert to authenticated with check (user_id = (select auth.uid()));
create policy "lire mes photos" on public.photos for select to authenticated using (user_id = (select auth.uid()));
create policy "ajouter mes photos" on public.photos for insert to authenticated with check (user_id = (select auth.uid()));

grant select, insert on public.coffre, public.versions, public.photos to authenticated;
revoke all on public.coffre, public.versions, public.photos from anon;

-- 5) Le classeur privé des fichiers de reçus (chiffrés)
insert into storage.buckets (id, name, public) values ('recus', 'recus', false);

create policy "lire mes recus" on storage.objects for select to authenticated
  using (bucket_id = 'recus' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "ajouter mes recus" on storage.objects for insert to authenticated
  with check (bucket_id = 'recus' and (storage.foldername(name))[1] = (select auth.uid())::text);
