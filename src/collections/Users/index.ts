import type { CollectionConfig, Where } from 'payload'

import { isSuperAdmin } from '../../access/isSuperAdmin'
import { getUserTenantIDs } from '../../utilities/getUserTenantIDs'
import { GLOBAL_ROLES, TENANT_ROLE_LABELS, toOptions } from '../../constants'
import { blockSuspendedTenants } from './hooks/blockSuspendedTenants'

/**
 * Users are the single auth collection for the whole platform.
 *
 * - Global admin: `roles` contains `super-admin`. Full control everywhere.
 * - Tenant members: listed in `tenants[]`, each with a role (`tenant-admin` or
 *   `editor`) scoped to that tenant. Tenant admins can manage users within their
 *   own tenant; editors only manage content.
 *
 * Admin-panel access is denied to tenant members whose tenants are all
 * suspended/deactivated, and `beforeLogin` blocks their login entirely.
 */
const Users: CollectionConfig = {
  slug: 'users',
  auth: true,
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'roles', 'tenants'],
    group: 'Platform',
  },
  hooks: {
    beforeLogin: [blockSuspendedTenants],
  },
  access: {
    // Can this user open the admin panel at all?
    admin: async ({ req }) => {
      const { user } = req
      if (!user) {
        return false
      }
      if (isSuperAdmin(user)) {
        return true
      }
      const ids = getUserTenantIDs(user)
      if (ids.length === 0) {
        return false
      }
      const active = await req.payload.count({
        collection: 'tenants',
        where: { and: [{ id: { in: ids } }, { status: { equals: 'active' } }] },
        req,
        overrideAccess: true,
      })
      return active.totalDocs > 0
    },
    create: ({ req }) => {
      if (isSuperAdmin(req.user)) {
        return true
      }
      // Tenant admins can create users (editors/admins) for their tenant.
      return getUserTenantIDs(req.user, 'tenant-admin').length > 0
    },
    read: ({ req }) => {
      const { user } = req
      if (isSuperAdmin(user)) {
        return true
      }
      const adminTenantIDs = getUserTenantIDs(user, 'tenant-admin')
      if (adminTenantIDs.length > 0) {
        return { 'tenants.tenant': { in: adminTenantIDs } } as Where
      }
      // Everyone else can only read their own record.
      return user ? ({ id: { equals: user.id } } as Where) : false
    },
    update: ({ req }) => {
      const { user } = req
      if (isSuperAdmin(user)) {
        return true
      }
      const adminTenantIDs = getUserTenantIDs(user, 'tenant-admin')
      if (adminTenantIDs.length > 0) {
        return { 'tenants.tenant': { in: adminTenantIDs } } as Where
      }
      return user ? ({ id: { equals: user.id } } as Where) : false
    },
    delete: ({ req }) => {
      if (isSuperAdmin(req.user)) {
        return true
      }
      const adminTenantIDs = getUserTenantIDs(req.user, 'tenant-admin')
      if (adminTenantIDs.length > 0) {
        return { 'tenants.tenant': { in: adminTenantIDs } } as Where
      }
      return false
    },
  },
  fields: [
    {
      name: 'roles',
      type: 'select',
      hasMany: true,
      defaultValue: [],
      options: GLOBAL_ROLES.map((value) => ({ label: 'Super Admin (Global)', value })),
      admin: {
        description: 'Global platform roles. "super-admin" is the global admin with full control.',
        position: 'sidebar',
      },
      access: {
        // Only super-admins may grant or change global roles.
        create: ({ req }) => isSuperAdmin(req.user),
        update: ({ req }) => isSuperAdmin(req.user),
      },
    },
    {
      name: 'tenants',
      type: 'array',
      label: 'Tenant Memberships',
      admin: {
        description: 'Which tenants this user belongs to and their role within each.',
      },
      fields: [
        {
          name: 'tenant',
          type: 'relationship',
          relationTo: 'tenants',
          required: true,
          index: true,
        },
        {
          name: 'roles',
          type: 'select',
          hasMany: true,
          required: true,
          defaultValue: ['editor'],
          options: toOptions(TENANT_ROLE_LABELS),
        },
      ],
    },
  ],
}

export default Users
