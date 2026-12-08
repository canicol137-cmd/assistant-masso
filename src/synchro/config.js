// Connexion à ton projet Supabase (région Canada).
// Ces deux valeurs sont PUBLIQUES par conception (Supabase les met dans les apps) :
// la sécurité vient de la connexion à ton compte + des règles RLS de la base,
// et surtout du chiffrement fait sur ton appareil.
// ⚠️ Ne JAMAIS mettre ici la clé « secret » ou « service_role ».
import { createClient } from '@supabase/supabase-js'

export const URL_SUPABASE = 'https://cwohqqtsfnfjbnoyvfve.supabase.co'
export const CLE_PUBLIQUE = 'sb_publishable_dw2wTqK06fytjR25s0XvXw_KnqHQ8YK'
export const ADRESSE_APP = 'https://canicol137-cmd.github.io/assistant-masso/'

// Connexion « anonyme » pour la page publique du questionnaire :
// elle ne lit, n'écrit et ne renouvelle JAMAIS ta session (même ouverte sur ton propre téléphone).
export const creerClientPublic = () =>
  createClient(URL_SUPABASE, CLE_PUBLIQUE, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'assistant-masso-public' },
  })

// Clé Google (Places API New) pour suggérer les adresses. PUBLIQUE par conception :
// elle est limitée dans Google Cloud à ton site et à l'API Places seulement (+ plafonds par jour).
// Vide = le champ d'adresse fonctionne sans suggestions.
export const CLE_GOOGLE = ''
