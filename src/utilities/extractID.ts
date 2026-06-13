/**
 * Normalizes a Payload relationship value (which may be a populated document or
 * just an ID) down to its ID.
 */
export const extractID = <T extends { id: number | string }>(
  value: number | string | T | null | undefined,
): number | string | null => {
  if (value === null || value === undefined) {
    return null
  }
  if (typeof value === 'object') {
    return value.id
  }
  return value
}
