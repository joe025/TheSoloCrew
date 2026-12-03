/**
 * Small dependency-free ID generator. We deliberately avoid pulling in the
 * `uuid` package for one function — `expo-crypto`'s randomUUID (or the
 * global crypto.randomUUID on newer RN) is a fine swap-in later if you need
 * strict RFC4122 compliance, but for locally-scoped, never-synced records
 * this is sufficient and keeps the dependency list small.
 */
export function generateId(prefix?: string): string {
  const random = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36);
  return prefix ? `${prefix}_${time}${random}` : `${time}${random}`;
}
