import type { CollectionConfig } from 'payload'

import {
  tenantContentCreate,
  tenantContentRead,
  tenantContentWrite,
} from '../../access/tenantContent'
import { enforceTenantFeatures } from '../../hooks/enforceTenantFeatures'

/** Blog posts — part of the CMS feature. Requires the `cms` feature. */
export const Posts: CollectionConfig = {
  slug: 'posts',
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
    beforeValidate: [enforceTenantFeatures(['cms'])],
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'slug', type: 'text', required: true, index: true },
    { name: 'excerpt', type: 'textarea' },
    { name: 'content', type: 'richText' },
  ],
}
