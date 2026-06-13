import type { CollectionConfig } from 'payload'

import { tenantContentCreate, tenantContentWrite } from '../../access/tenantContent'

/**
 * Tenant-scoped uploads (images, etc.). Files are publicly readable so they can
 * render on public tenant sites; create/update/delete remain tenant-scoped.
 */
export const Media: CollectionConfig = {
  slug: 'media',
  upload: true,
  admin: {
    group: 'Content',
  },
  access: {
    read: () => true,
    create: tenantContentCreate,
    update: tenantContentWrite,
    delete: tenantContentWrite,
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
    },
  ],
}
