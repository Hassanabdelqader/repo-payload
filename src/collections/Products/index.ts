import type { CollectionConfig } from 'payload'

import {
  tenantContentCreate,
  tenantContentRead,
  tenantContentWrite,
} from '../../access/tenantContent'
import { enforceTenantFeatures } from '../../hooks/enforceTenantFeatures'

/** Products — part of the E-commerce feature. Requires the `ecommerce` feature. */
export const Products: CollectionConfig = {
  slug: 'products',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'price', 'stock', '_status', 'updatedAt'],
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
    beforeValidate: [enforceTenantFeatures(['ecommerce'])],
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'slug', type: 'text', required: true, index: true },
    { name: 'description', type: 'richText' },
    {
      type: 'row',
      fields: [
        { name: 'price', type: 'number', required: true, min: 0, admin: { width: '50%' } },
        {
          name: 'currency',
          type: 'select',
          defaultValue: 'USD',
          options: [
            { label: 'USD', value: 'USD' },
            { label: 'EUR', value: 'EUR' },
            { label: 'GBP', value: 'GBP' },
          ],
          admin: { width: '50%' },
        },
      ],
    },
    { name: 'stock', type: 'number', defaultValue: 0, min: 0 },
    { name: 'images', type: 'upload', relationTo: 'media', hasMany: true },
  ],
}
