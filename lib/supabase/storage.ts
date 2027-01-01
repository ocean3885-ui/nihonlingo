import { getSupabaseStorageBucket } from "./env";

export function getStorageBucket(): string {
  const bucket = getSupabaseStorageBucket();
  if (!bucket) {
    throw new Error('SUPABASE_STORAGE_BUCKET 환경 변수가 설정되지 않았습니다. (.env 또는 .env.local 확인)');
  }
  return bucket;
}

export function isBucketNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const maybeError = error as { statusCode?: string | number; message?: string };
  return (
    String(maybeError.statusCode) === '404' ||
    (typeof maybeError.message === 'string' && maybeError.message.includes('Bucket not found'))
  );
}
