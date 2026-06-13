import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactElement } from 'react'

import { getTenantBySlug, getTenantProducts, tenantSupports } from '@/lib/tenant'

type Params = { params: Promise<{ tenant: string }> }

export default async function TenantShop({ params }: Params): Promise<ReactElement> {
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
          This store is currently {tenant.status === 'suspended' ? 'suspended' : 'unavailable'}.
        </p>
      </div>
    )
  }

  if (!tenantSupports(tenant, 'ecommerce')) {
    notFound()
  }

  const products = await getTenantProducts(tenant.id)

  return (
    <div data-testid="tenant-shop" className="space-y-8">
      <div className="space-y-4 border-b border-slate-200 pb-6">
        <p>
          <Link
            href={`/sites/${slug}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 underline-offset-4 hover:underline"
          >
            <span aria-hidden>←</span>
            {tenant.name}
          </Link>
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Shop</h1>
      </div>
      {products.length === 0 ? (
        <p className="text-slate-500">No products available.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {products.map((product) => (
            <li
              key={product.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
            >
              <h2 className="font-semibold text-slate-900">{product.title}</h2>
              <div className="mt-4 flex items-end justify-between">
                <span className="text-lg font-semibold text-slate-900">
                  {product.price} {product.currency ?? ''}
                </span>
                {typeof product.stock === 'number' ? (
                  <span className="text-xs font-medium text-slate-500">
                    {product.stock} in stock
                  </span>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
