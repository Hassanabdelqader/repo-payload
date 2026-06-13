import Link from 'next/link'
import type { ReactElement } from 'react'

export default function PlatformHome(): ReactElement {
  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b border-slate-200 pb-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-indigo-600">Platform</p>
        <h1 className="text-4xl font-bold tracking-tight text-slate-900">Multi-Tenant Platform</h1>
        <p className="text-lg text-slate-600">
          This platform hosts isolated tenant spaces — each can be a landing page, a CMS, an
          e-commerce store, or any combination.
        </p>
      </header>

      <ul className="space-y-3">
        <li className="flex gap-3 text-slate-700">
          <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
          <span>
            Global admins manage every tenant from the{' '}
            <Link href="/admin" className="font-medium text-indigo-600 underline-offset-4 hover:underline">
              admin dashboard
            </Link>
            .
          </span>
        </li>
        <li className="flex gap-3 text-slate-700">
          <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
          <span>
            Each tenant&apos;s public site lives at{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-sm text-slate-800">
              /sites/&lt;tenant-slug&gt;
            </code>
            .
          </span>
        </li>
      </ul>

      <p>
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500"
        >
          Go to the admin panel
          <span aria-hidden>→</span>
        </Link>
      </p>
    </div>
  )
}
