import type { ReactElement, ReactNode } from 'react'

import './globals.css'

export const metadata = {
  title: 'Multi-Tenant Platform',
  description: 'A multi-tenant platform for landing pages, CMS, and e-commerce.',
}

export default function AppLayout({ children }: { children: ReactNode }): ReactElement {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white font-sans text-base leading-relaxed text-slate-900 antialiased">
        <main className="mx-auto w-full max-w-3xl px-5 py-10 sm:py-12">{children}</main>
      </body>
    </html>
  )
}
