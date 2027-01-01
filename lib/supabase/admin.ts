import { createClient } from "@supabase/supabase-js";
import { getSupabaseSecretKey, getSupabaseUrl } from "./env";

/**
 * Admin 전용 Supabase 클라이언트 (Secret Key / Service Role Key 사용)
 * RLS를 우회하여 스토리지 삭제 등 관리 작업에 사용
 */
export function createAdminClient() {
  const supabaseUrl = getSupabaseUrl();
  const secretKey = getSupabaseSecretKey();

  if (!supabaseUrl || !secretKey) {
    throw new Error(
      'Supabase URL(SUPABASE_URL 또는 NEXT_PUBLIC_SUPABASE_URL) 또는 Secret Key(SUPABASE_SECRET_KEY 또는 SUPABASE_SERVICE_ROLE_KEY)가 설정되지 않았습니다.'
    );
  }

  return createClient(supabaseUrl, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}
