import type { CollectionConfig } from 'payload'

import { isSuperAdmin } from '../../access/isSuperAdmin'
import { getUserTenantIDs } from '../../utilities/getUserTenantIDs'
import {
  FEATURE_LABELS,
  STATUS_LABELS,
  toOptions,
} from '../../constants'

/**
 * Tenants are the core of the platform. Only the global admin (super-admin) can
 * create tenants or change their status/features. Tenant members can read the
 * tenant(s) they belong to (so the admin UI can show their context) but cannot
 * modify the tenant record itself.
 */
export const Tenants: CollectionConfig = {
  slug: 'tenants',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug', 'status', 'features', 'updatedAt'],
    group: 'Platform',
    description: 'Every customer space on the platform. Manage status and enabled features here.',
  },
  access: {
    create: ({ req }) => isSuperAdmin(req.user),
    delete: ({ req }) => isSuperAdmin(req.user),
    update: ({ req }) => isSuperAdmin(req.user),
    read: ({ req }) => {
      if (isSuperAdmin(req.user)) {
        return true
      }
      const ids = getUserTenantIDs(req.user)
      if (ids.length === 0) {
        return false
      }
      return { id: { in: ids } }
    },
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: {
        description: 'Used in the public URL: /sites/<slug>',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: toOptions(STATUS_LABELS),
      admin: {
        position: 'sidebar',
        description:
          'active = full access · suspended = temporary block · deactivated = permanent disable. Suspended/deactivated tenants cannot log in or serve their public site.',
      },
    },
    {
      name: 'features',
      type: 'select',
      hasMany: true,
      required: true,
      defaultValue: ['landing'],
      options: toOptions(FEATURE_LABELS),
      admin: {
        position: 'sidebar',
        description: 'What this tenant can do: landing page, CMS, e-commerce, or any combination.',
      },
    },
    {
      name: 'domain',
      type: 'text',
      admin: {
        description: 'Optional custom domain for this tenant (not required for slug-based routing).',
      },
    },
  ],
}
