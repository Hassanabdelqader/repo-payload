import 'dotenv/config'

import { getPayload } from 'payload'
import type { Payload } from 'payload'

import config from '../payload.config'
import type { TenantFeature, TenantStatus } from '../constants'

const PASSWORD = 'Test1234!'

type TenantSpec = {
  name: string
  slug: string
  status: TenantStatus
  features: TenantFeature[]
}

const TENANTS: TenantSpec[] = [
  { name: 'Acme Landing', slug: 'acme', status: 'active', features: ['landing'] },
  { name: 'Bright Media', slug: 'bright', status: 'active', features: ['cms'] },
  { name: 'Shoply', slug: 'shoply', status: 'active', features: ['ecommerce'] },
  { name: 'Omni Corp', slug: 'omni', status: 'active', features: ['landing', 'cms', 'ecommerce'] },
  { name: 'Paused Co', slug: 'paused', status: 'suspended', features: ['cms', 'ecommerce'] },
  { name: 'Gone Inc', slug: 'gone', status: 'deactivated', features: ['landing'] },
]

const COLLECTIONS_TO_WIPE = ['pages', 'posts', 'products', 'media', 'users', 'tenants'] as const

const wipe = async (payload: Payload): Promise<void> => {
  for (const collection of COLLECTIONS_TO_WIPE) {
    await payload.delete({
      collection,
      where: { id: { exists: true } },
      overrideAccess: true,
    })
  }
}

const seed = async (): Promise<void> => {
  const payload = await getPayload({ config })

  payload.logger.info('Wiping existing data...')
  await wipe(payload)

  // 1. Global admin
  payload.logger.info('Creating global admin...')
  await payload.create({
    collection: 'users',
    data: {
      email: 'superadmin@platform.test',
      password: PASSWORD,
      roles: ['super-admin'],
    },
    overrideAccess: true,
  })

  // 2. Tenants + their admin/editor users + sample content
  for (const spec of TENANTS) {
    payload.logger.info(`Creating tenant "${spec.name}" (${spec.status})...`)
    const tenant = await payload.create({
      collection: 'tenants',
      data: {
        name: spec.name,
        slug: spec.slug,
        status: spec.status,
        features: spec.features,
      },
      overrideAccess: true,
    })

    // Tenant admin + editor (created for every tenant, including suspended/deactivated,
    // so login-blocking can be tested).
    await payload.create({
      collection: 'users',
      data: {
        email: `${spec.slug}-admin@platform.test`,
        password: PASSWORD,
        roles: [],
        tenants: [{ tenant: tenant.id, roles: ['tenant-admin'] }],
      },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'users',
      data: {
        email: `${spec.slug}-editor@platform.test`,
        password: PASSWORD,
        roles: [],
        tenants: [{ tenant: tenant.id, roles: ['editor'] }],
      },
      overrideAccess: true,
    })

    // Sample content matching enabled features.
    if (spec.features.includes('landing') || spec.features.includes('cms')) {
      await payload.create({
        collection: 'pages',
        data: {
          tenant: tenant.id,
          title: `Welcome to ${spec.name}`,
          slug: 'home',
          isHome: true,
          _status: 'published',
        },
        overrideAccess: true,
      })
    }

    if (spec.features.includes('cms')) {
      await payload.create({
        collection: 'posts',
        data: {
          tenant: tenant.id,
          title: `${spec.name} launches`,
          slug: 'launch',
          excerpt: `Big news from ${spec.name}.`,
          _status: 'published',
        },
        overrideAccess: true,
      })
    }

    if (spec.features.includes('ecommerce')) {
      await payload.create({
        collection: 'products',
        data: {
          tenant: tenant.id,
          title: `${spec.name} Starter Kit`,
          slug: 'starter-kit',
          price: 49,
          currency: 'USD',
          stock: 25,
          _status: 'published',
        },
        overrideAccess: true,
      })
    }
  }

  payload.logger.info('Seed complete.')
  payload.logger.info(`Global admin:  superadmin@platform.test / ${PASSWORD}`)
  payload.logger.info(`Tenant users:  <slug>-admin@platform.test, <slug>-editor@platform.test / ${PASSWORD}`)
  process.exit(0)
}

seed().catch((error: unknown) => {
   
  console.error(error)
  process.exit(1)
})
