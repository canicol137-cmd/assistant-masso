-- =====================================================================
-- Assistant Masso : permettre de CHANGER la phrase secrète (script n° 3)
-- À coller UNE FOIS dans Supabase → SQL Editor → New query → Run.
--
-- Changer la phrase = re-sceller TA clé de données dans une nouvelle enveloppe.
-- La clé elle-même ne change pas (tes données restent lisibles), et seul TOI,
-- connecté et sur un appareil déverrouillé par ton NIP, peux le faire.
-- =====================================================================
create policy "changer l'enveloppe de mon coffre" on public.coffre for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant update (iv, enveloppe) on public.coffre to authenticated;
