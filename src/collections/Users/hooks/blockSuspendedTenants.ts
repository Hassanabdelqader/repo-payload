import type { CollectionBeforeLoginHook } from 'payload'
import { APIError } from 'payload'

import { isSuperAdmin } from '../../../access/isSuperAdmin'
import { getUserTenantIDs } from '../../../utilities/getUserTenantIDs'

/**
 * Prevents login when a (non super-admin) user's tenants are all suspended or
 * deactivated. Super-admins are never blocked. This enforces the rule that
 * "suspended or deactivated tenants cannot access the platform".
 */
export const blockSuspendedTenants: CollectionBeforeLoginHook = async ({ req, user }) => {
  if (isSuperAdmin(user)) {
    return
  }

  const tenantIDs = getUserTenantIDs(user)

  if (tenantIDs.length === 0) {
    throw new APIError('This account is not associated with any tenant.', 403)
  }

  const activeTenants = await req.payload.count({
    collection: 'tenants',
    where: {
      and: [{ id: { in: tenantIDs } }, { status: { equals: 'active' } }],
    },
    req,
    overrideAccess: true,
  })

  if (activeTenants.totalDocs === 0) {
    throw new APIError('Your tenant is suspended or deactivated. Access is blocked.', 403)
  }
}
