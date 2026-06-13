/**
 * Shared, runtime-safe enums for the platform. Kept separate from the
 * generated `payload-types.ts` so they can be imported anywhere (collections,
 * hooks, seed, tests, frontend) without a circular dependency on generated types.
 */

export const TENANT_STATUSES = ['active', 'suspended', 'deactivated'] as const
export type TenantStatus = (typeof TENANT_STATUSES)[number]

export const TENANT_FEATURES = ['landing', 'cms', 'ecommerce'] as const
export type TenantFeature = (typeof TENANT_FEATURES)[number]

/** Global (platform-wide) roles, stored on `users.roles`. */
export const GLOBAL_ROLES = ['super-admin'] as const
export type GlobalRole = (typeof GLOBAL_ROLES)[number]

/** Per-tenant roles, stored on each `users.tenants[].roles` row. */
export const TENANT_ROLES = ['tenant-admin', 'editor'] as const
export type TenantRole = (typeof TENANT_ROLES)[number]

export const STATUS_LABELS: Record<TenantStatus, string> = {
  active: 'Active',
  suspended: 'Suspended (temporary block)',
  deactivated: 'Deactivated (permanent)',
}

export const FEATURE_LABELS: Record<TenantFeature, string> = {
  landing: 'Landing Page',
  cms: 'CMS',
  ecommerce: 'E-commerce',
}

export const TENANT_ROLE_LABELS: Record<TenantRole, string> = {
  'tenant-admin': 'Tenant Admin',
  editor: 'Editor',
}

/** Helper to build Payload select `options` from a label map. */
export const toOptions = <T extends string>(labels: Record<T, string>): { label: string; value: T }[] =>
  (Object.keys(labels) as T[]).map((value) => ({ label: labels[value], value }))
