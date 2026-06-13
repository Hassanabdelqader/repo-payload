import type { CollectionBeforeValidateHook } from 'payload'
import { APIError } from 'payload'

import type { TenantFeature } from '../constants'
import { FEATURE_LABELS } from '../constants'
import { isSuperAdmin } from '../access/isSuperAdmin'
import { getUserTenantIDs } from '../utilities/getUserTenantIDs'
import { extractID } from '../utilities/extractID'

/**
 * beforeValidate hook for tenant-scoped content collections. For non super-admins it:
 *   1. Auto-assigns the user's tenant when one isn't provided (single-tenant users).
 *   2. Rejects content targeting a tenant the user does not belong to (isolation).
 *   3. Rejects content when the owning tenant lacks the required feature.
 *
 * Super-admins bypass all of the above (they manage content for any tenant).
 * Accepts one or more features; the tenant must have at least ONE of them.
 */
export const enforceTenantFeatures = (features: TenantFeature[]): CollectionBeforeValidateHook => {
  return async ({ data, req, originalDoc }) => {
    // Trusted server contexts (seed / migrations / overrideAccess with no user) and
    // super-admins bypass enforcement. Unauthenticated API creates are already denied
    // by access.create, so reaching here without a user means a trusted system call.
    if (!req.user || isSuperAdmin(req.user)) {
      return data
    }

    const userTenantIDs = getUserTenantIDs(req.user)

    // Resolve the tenant this document belongs to.
    let tenantID = extractID(data?.tenant ?? originalDoc?.tenant ?? null)

    // Auto-assign for single-tenant users when not explicitly set.
    if (tenantID === null && userTenantIDs.length === 1) {
      tenantID = userTenantIDs[0] ?? null
      if (data && tenantID !== null) {
        data.tenant = tenantID
      }
    }

    if (tenantID === null) {
      return data
    }

    // Isolation: a tenant member may only manage their own tenants' content.
    const owns = userTenantIDs.some((id) => String(id) === String(tenantID))
    if (!owns) {
      throw new APIError('You cannot manage content for a tenant you do not belong to.', 403)
    }

    // Feature gating.
    const tenant = await req.payload.findByID({
      collection: 'tenants',
      id: tenantID,
      depth: 0,
      req,
      overrideAccess: true,
    })

    const enabled = (tenant.features ?? []) as TenantFeature[]
    const allowed = features.some((feature) => enabled.includes(feature))

    if (!allowed) {
      const names = features.map((feature) => FEATURE_LABELS[feature]).join(' or ')
      throw new APIError(
        `This tenant does not have the "${names}" feature enabled, so this content cannot be managed.`,
        403,
      )
    }

    return data
  }
}
