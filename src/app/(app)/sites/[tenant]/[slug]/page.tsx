import config from '@payload-config'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import type { ReactElement } from 'react'

import { getTenantBySlug } from '@/lib/tenant'

type Params = { params: Promise<{ tenant: string; slug: string }> }

export default async function TenantPage({ params }: Params): Promise<ReactElement> {
  const { tenant: tenantSlug, slug } = await params
  const tenant = await getTenantBySlug(tenantSlug)

  if (!tenant) {
    notFound()
  }

  if (tenant.status !== 'active') {
    return (
      <div
        data-testid="tenant-unavailable"
        className="rounded-2xl border border-slate-200 bg-slate-50 px-6 py-12 text-center"
      >
        <h1 className="text-2xl font-bold text-slate-900">Site unavailable</h1>
        <p className="mx-auto mt-3 max-w-md text-slate-600">
          This site is currently {tenant.status === 'suspended' ? 'suspended' : 'unavailable'}.
        </p>
      </div>
    )
  }

  const payload = await getPayload({ config })
  const result = await payload.find({
    collection: 'pages',
    where: {
      and: [
        { tenant: { equals: tenant.id } },
        { slug: { equals: slug } },
        { _status: { equals: 'published' } },
      ],
    },
    limit: 1,
    overrideAccess: true,
  })

  const page = result.docs[0]
  if (!page) {
    notFound()
  }

  return (
    <article data-testid="tenant-page" className="space-y-6">
      <p>
        <Link
          href={`/sites/${tenantSlug}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 underline-offset-4 hover:underline"
        >
          <span aria-hidden>←</span>
          {tenant.name}
        </Link>
      </p>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">{page.title}</h1>
      <p className="text-slate-500">Content for this page is managed in the tenant CMS.</p>
    </article>
  )
}
