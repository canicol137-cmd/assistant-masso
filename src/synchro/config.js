// Connexion à ton projet Supabase (région Canada).
// Ces deux valeurs sont PUBLIQUES par conception (Supabase les met dans les apps) :
// la sécurité vient de la connexion à ton compte + des règles RLS de la base,
// et surtout du chiffrement fait sur ton appareil.
// ⚠️ Ne JAMAIS mettre ici la clé « secret » ou « service_role ».
import { createClient } from '@supabase/supabase-js'

const URL_SUPABASE = 'https://cwohqqtsfnfjbnoyvfve.supabase.co'
const CLE_PUBLIQUE = 'sb_publishable_dw2wTqK06fytjR25s0XvXw_KnqHQ8YK'

export const supabase = createClient(URL_SUPABASE, CLE_PUBLIQUE, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

export const ADRESSE_APP = 'https://canicol137-cmd.github.io/assistant-masso/'
