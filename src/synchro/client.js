// TA connexion Supabase (dans l'app seulement, jamais dans la page publique du questionnaire).
import { createClient } from '@supabase/supabase-js'
import { CLE_PUBLIQUE, URL_SUPABASE } from './config.js'

export const supabase = createClient(URL_SUPABASE, CLE_PUBLIQUE, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})
