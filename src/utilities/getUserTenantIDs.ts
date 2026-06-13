import type { User } from '@payload-types'

import type { TenantRole } from '../constants'
import { extractID } from './extractID'

/**
 * Returns the IDs of the tenants a user belongs to. Optionally filters to only
 * the tenants where the user holds a specific role (e.g. `tenant-admin`).
 */
export const getUserTenantIDs = (
  user: Pick<User, 'tenants'> | null | undefined,
  role?: TenantRole,
): (number | string)[] => {
  if (!user) {
    return []
  }

  const memberships = user.tenants ?? []

  return memberships
    .filter((row) => (role ? Boolean(row.roles?.includes(role)) : true))
    .map((row) => extractID(row.tenant))
    .filter((id): id is number | string => id !== null)
}
