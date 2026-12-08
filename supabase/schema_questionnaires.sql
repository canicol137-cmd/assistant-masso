-- =====================================================================
-- Assistant Masso : questionnaires envoyés aux clients (script n° 2)
-- À coller UNE FOIS dans Supabase → SQL Editor → New query → Run.
--
-- Principe :
--  • Tu crées une « invitation » (un lien unique, valide 14 jours, utilisable une seule fois).
--  • Le client remplit le formulaire; ses réponses sont CHIFFRÉES dans son téléphone avec
--    ta clé publique. Supabase ne reçoit que du charabia : seul toi peux les lire.
--  • Le client n'a accès à rien d'autre : il passe par 2 petites fonctions contrôlées.
-- =====================================================================

-- 1) Les invitations (aucun renseignement personnel du client ici)
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users,
  infos jsonb not null,          -- tes coordonnées pro + textes des consentements (publics)
  cle_publique jsonb not null,   -- ta clé PUBLIQUE (sert seulement à chiffrer)
  cle_id text not null,
  expire_le timestamptz not null,
  utilisee_le timestamptz,
  cree_le timestamptz not null default now()
);

-- 2) Les réponses reçues (chiffrées)
create table public.reponses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users,
  invitation_id uuid not null references public.invitations,
  cle_id text not null,
  cle_chiffree text not null,
  iv text not null,
  donnees text not null,
  recu_le timestamptz not null default now(),
  importee_le timestamptz
);

-- 3) Sécurité : toi seul vois tes invitations et tes réponses
alter table public.invitations enable row level security;
alter table public.reponses enable row level security;
create policy "lire mes invitations" on public.invitations for select to authenticated using (user_id = (select auth.uid()));
create policy "creer mes invitations" on public.invitations for insert to authenticated with check (user_id = (select auth.uid()));
create policy "lire mes reponses" on public.reponses for select to authenticated using (user_id = (select auth.uid()));
create policy "marquer mes reponses importees" on public.reponses for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert on public.invitations to authenticated;
grant select, update (importee_le) on public.reponses to authenticated;
revoke all on public.invitations, public.reponses from anon;

-- 4) Ce que le CLIENT peut faire (sans compte) : lire SON invitation…
create function public.lire_invitation(p_id uuid)
returns table (infos jsonb, cle_publique jsonb, cle_id text)
language sql security definer set search_path = public as $$
  select infos, cle_publique, cle_id from invitations
  where id = p_id and utilisee_le is null and expire_le > now();
$$;

-- … et envoyer SA réponse chiffrée, une seule fois.
create function public.envoyer_reponse(p_id uuid, p_cle_id text, p_cle_chiffree text, p_iv text, p_donnees text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  if length(p_donnees) > 3000000 then raise exception 'Réponse trop volumineuse'; end if;
  update invitations set utilisee_le = now()
    where id = p_id and utilisee_le is null and expire_le > now()
    returning user_id into v_user;
  if v_user is null then return false; end if;
  insert into reponses (user_id, invitation_id, cle_id, cle_chiffree, iv, donnees)
    values (v_user, p_id, p_cle_id, p_cle_chiffree, p_iv, p_donnees);
  return true;
end $$;

revoke all on function public.lire_invitation(uuid) from public;
revoke all on function public.envoyer_reponse(uuid, text, text, text, text) from public;
grant execute on function public.lire_invitation(uuid) to anon, authenticated;
grant execute on function public.envoyer_reponse(uuid, text, text, text, text) to anon, authenticated;
