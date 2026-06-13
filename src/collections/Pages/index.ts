import type { CollectionConfig } from 'payload'

import {
  tenantContentCreate,
  tenantContentRead,
  tenantContentWrite,
} from '../../access/tenantContent'
import { enforceTenantFeatures } from '../../hooks/enforceTenantFeatures'

/**
 * Pages power both the Landing-page and CMS features. A tenant must have at
 * least one of `landing` or `cms` enabled to manage Pages.
 */
export const Pages: CollectionConfig = {
  slug: 'pages',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', '_status', 'updatedAt'],
    group: 'Content',
  },
  versions: {
    drafts: true,
  },
  access: {
    create: tenantContentCreate,
    read: tenantContentRead,
    update: tenantContentWrite,
    delete: tenantContentWrite,
  },
  hooks: {
    beforeValidate: [enforceTenantFeatures(['landing', 'cms'])],
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    {
      name: 'slug',
      type: 'text',
      required: true,
      index: true,
      admin: { description: 'URL path within the tenant site, e.g. "about".' },
    },
    {
      name: 'isHome',
      type: 'checkbox',
      defaultValue: false,
      admin: { description: 'Mark this page as the tenant home page.', position: 'sidebar' },
    },
    { name: 'content', type: 'richText' },
  ],
}
