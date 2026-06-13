import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactElement } from 'react'

import {
  getTenantBySlug,
  getTenantPages,
  getTenantPosts,
  tenantSupports,
} from '@/lib/tenant'
import { FEATURE_LABELS } from '@/constants'
import type { TenantFeature } from '@/constants'

type Params = { params: Promise<{ tenant: string }> }

export default async function TenantHome({ params }: Params): Promise<ReactElement> {
  const { tenant: slug } = await params
  const tenant = await getTenantBySlug(slug)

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
          This site is currently{' '}
          {tenant.status === 'suspended' ? 'suspended' : 'no longer available'}. Please check back
          later.
        </p>
      </div>
    )
  }

  const features = (tenant.features ?? []) as TenantFeature[]
  const showPages = tenantSupports(tenant, 'landing') || tenantSupports(tenant, 'cms')
  const pages = showPages ? await getTenantPages(tenant.id) : []
  const posts = tenantSupports(tenant, 'cms') ? await getTenantPosts(tenant.id) : []

  return (
    <div data-testid="tenant-home" className="space-y-10">
      <header className="border-b border-slate-200 pb-6">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">{tenant.name}</h1>
        {features.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {features.map((f) => (
              <li
                key={f}
                className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700"
              >
                {FEATURE_LABELS[f]}
              </li>
            ))}
          </ul>
        )}
      </header>

      {showPages && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-slate-900">Pages</h2>
          {pages.length === 0 ? (
            <p className="text-slate-500">No published pages yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {pages.map((page) => (
                <li key={page.id}>
                  <Link
                    href={`/sites/${slug}/${page.slug}`}
                    className="flex items-center justify-between px-4 py-3 text-slate-700 transition hover:bg-slate-50 hover:text-indigo-600"
                  >
                    <span className="font-medium">{page.title}</span>
                    <span aria-hidden className="text-slate-400">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tenantSupports(tenant, 'cms') && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-slate-900">Blog</h2>
          {posts.length === 0 ? (
            <p className="text-slate-500">No posts yet.</p>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {posts.map((post) => (
                <li
                  key={post.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
                >
                  <h3 className="font-semibold text-slate-900">{post.title}</h3>
                  {post.excerpt ? (
                    <p className="mt-2 text-sm text-slate-600">{post.excerpt}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {tenantSupports(tenant, 'ecommerce') && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-slate-900">Shop</h2>
          <Link
            href={`/sites/${slug}/shop`}
            data-testid="shop-link"
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            Browse products
            <span aria-hidden>→</span>
          </Link>
        </section>
      )}
    </div>
  )
}
