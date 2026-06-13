import type { Access } from 'payload'

import { isSuperAdmin } from './isSuperAdmin'
import { getUserTenantIDs } from '../utilities/getUserTenantIDs'

/**
 * Read access for tenant-scoped content: super-admins see everything, tenant
 * members see only their own tenants' documents, everyone else sees nothing via
 * the API. (Public pages are rendered server-side via the Local API, which
 * filters by tenant + active status explicitly — see src/lib/tenant.ts.)
 */
export const tenantContentRead: Access = ({ req }) => {
  if (isSuperAdmin(req.user)) {
    return true
  }
  const ids = getUserTenantIDs(req.user)
  if (ids.length > 0) {
    return { tenant: { in: ids } }
  }
  return false
}

/** Update/delete access for tenant-scoped content. */
export const tenantContentWrite: Access = ({ req }) => {
  if (isSuperAdmin(req.user)) {
    return true
  }
  const ids = getUserTenantIDs(req.user)
  if (ids.length === 0) {
    return false
  }
  return { tenant: { in: ids } }
}

/** Create access for tenant-scoped content (the tenant is assigned by the plugin). */
export const tenantContentCreate: Access = ({ req }) => {
  if (isSuperAdmin(req.user)) {
    return true
  }
  return getUserTenantIDs(req.user).length > 0
}
