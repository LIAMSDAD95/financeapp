import { cookies } from 'next/headers'
import { createServerActionClient } from '@supabase/auth-helpers-nextjs'

/**
 * Get Supabase client for server actions
 */
export function getSupabaseServerClient() {
  return createServerActionClient({ cookies })
}


