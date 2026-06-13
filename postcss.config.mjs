/**
 * PostCSS config for the public site's Tailwind CSS pipeline.
 *
 * The `@tailwindcss/postcss` plugin only transforms stylesheets that opt in via
 * `@import "tailwindcss";` (currently only `src/app/(app)/globals.css`). All other
 * CSS — including the Payload admin's `@payloadcms/next/css` and `(payload)/custom.scss`
 * — is passed through untouched, so the admin panel is unaffected.
 */
const config = {
  plugins: {
    '@tailwindcss/postcss': {},
  },
}

export default config
