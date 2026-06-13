import config from '@payload-config'
import { getPayload } from 'payload'

import type { Page, Post, Product, Tenant } from '@payload-types'

/** Fetch a tenant by slug regardless of status (server-side, access bypassed). */
export const getTenantBySlug = async (slug: string): Promise<Tenant | null> => {
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'tenants',
    where: { slug: { equals: slug } },
    limit: 1,
    overrideAccess: true,
  })
  return result.docs[0] ?? null
}

/** Fetch a tenant only if it is active. Suspended/deactivated tenants return null. */
export const getActiveTenantBySlug = async (slug: string): Promise<Tenant | null> => {
  const tenant = await getTenantBySlug(slug)
  if (!tenant || tenant.status !== 'active') {
    return null
  }
  return tenant
}

const tenantHasFeature = (tenant: Tenant, feature: 'landing' | 'cms' | 'ecommerce'): boolean =>
  (tenant.features ?? []).includes(feature)

export const tenantSupports = tenantHasFeature

/** Published pages for an active tenant. */
export const getTenantPages = async (tenantID: number | string): Promise<Page[]> => {
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'pages',
    where: { and: [{ tenant: { equals: tenantID } }, { _status: { equals: 'published' } }] },
    limit: 50,
    overrideAccess: true,
  })
  return result.docs
}

/** Published posts for an active tenant. */
export const getTenantPosts = async (tenantID: number | string): Promise<Post[]> => {
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'posts',
    where: { and: [{ tenant: { equals: tenantID } }, { _status: { equals: 'published' } }] },
    limit: 50,
    overrideAccess: true,
  })
  return result.docs
}

/** Published products for an active tenant. */
export const getTenantProducts = async (tenantID: number | string): Promise<Product[]> => {
  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'products',
    where: { and: [{ tenant: { equals: tenantID } }, { _status: { equals: 'published' } }] },
    limit: 50,
    overrideAccess: true,
  })
  return result.docs
}
