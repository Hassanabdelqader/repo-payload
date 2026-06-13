> Source: https://payloadcms.com/docs/upload/overview and https://payloadcms.com/docs/upload/storage-adapters (Payload CMS v3, Next.js-native). Fetched 2026-06-13.

# Payload CMS v3 — Uploads & Cloud Storage Adapters

## 1. Enabling Uploads on a Collection

Uploads are enabled by setting the `upload` property on a collection to `true` (defaults) or to an object of options. Enabling uploads turns a collection into a "media" / file collection.

```typescript
import type { CollectionConfig } from 'payload'

export const Media: CollectionConfig = {
  slug: 'media',
  upload: {
    staticDir: 'media',
    imageSizes: [
      {
        name: 'thumbnail',
        width: 400,
        height: 300,
        position: 'centre',
      },
    ],
    adminThumbnail: 'thumbnail',
    mimeTypes: ['image/*'],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
    },
  ],
}
```

### What Payload does automatically when `upload` is enabled

1. Adds `filename`, `mimeType`, and `filesize` fields to the schema.
2. Optionally adds a `sizes` array field (only if `imageSizes` is configured) to store resized variants.
3. Modifies the Admin **list view** to display thumbnails.
4. Modifies the Admin **edit view** with an upload UI (drag/drop, crop, focal point, etc.).
5. Adapts the `create`, `update`, and `delete` operations to handle file storage/removal alongside document data.

> GOTCHA: File uploads are supported only via the **REST and Local APIs**, NOT GraphQL. GraphQL can read upload documents but cannot accept file binaries.

---

## 2. Collection `upload` Config Options

| Option | Description |
|--------|-------------|
| `staticDir` | Folder directory to store media. Absolute or relative path. Defaults to the collection slug. |
| `imageSizes` | Array of image-resize configurations (`name`, `width`, `height`, `position`, etc.). Generates additional sizes via Sharp. |
| `adminThumbnail` | String (name of an `imageSizes` entry) OR a function returning a thumbnail URL. |
| `mimeTypes` | Array restricting allowed file types, e.g. `['image/*', 'application/pdf']`. |
| `filesRequiredOnCreate` | Mandate a file on creation. Default `true`. |
| `crop` | Enable the crop tool in admin. Default `true`; set `false` to disable. Crop happens **before** resizing. |
| `focalPoint` | Enable the focal-point selector. Only available when `imageSizes` or `resizeOptions` is set. Set `false` to disable. |
| `displayPreview` | Show a file preview within relationship/upload fields. |
| `disableLocalStorage` | Disable local disk storage (use with external storage plugins). |
| `bulkUpload` | Allow bulk uploads from the list view. Default `true`. |
| `cacheTags` | Set `false` to disable cache tags on admin thumbnails. |
| `withMetadata` | Append metadata to output images. Boolean or function. |
| `trimOptions` | Sharp options for trimming uploads. |
| `formatOptions` | Sharp options for formatting output, e.g. `{ format: 'webp' }`. |
| `resizeOptions` | Sharp resize options applied to the main uploaded image. |
| `constructorOptions` | Sharp constructor options applied to uploads. |
| `externalFileHeaderFilter` | Filter headers for external file requests (e.g. remove sensitive cookies). |
| `filenameCompoundIndex` | Array of field slugs used for a compound index instead of filename. |
| `handlers` | Array of request handlers used when fetching files. |
| `pasteURL` | Control remote-URL fetching. Default enabled; set `false` to disable, or an object with an `allowList`. |
| `skipSafeFetch` | Skip the safe-fetch check for specific URLs. |
| `allowRestrictedFileTypes` | Allow restricted file types. Default `false`. |
| `hideFileInputOnCreate` | Hide the file input during document creation. |
| `hideRemoveFile` | Prevent file removal while editing. |
| `modifyResponseHeaders` | Manipulate response headers for served media files. |

---

## 3. Image Sizes Configuration

Each entry in `imageSizes` produces a resized variant stored in the `sizes` array.

```typescript
{
  name: 'thumbnail',
  width: 400,
  height: 300,
  position: 'centre',
  withoutEnlargement: true, // return original if smaller than target
  admin: {
    disableGroupBy: true,
    disableListColumn: true,
    disableListFilter: true,
  },
  generateImageName: ({ height, sizeName, extension, width }) => {
    return `custom-${sizeName}-${height}-${width}.${extension}`
  },
}
```

- **Height handling:** Leave `height` `undefined` to retain the original aspect ratio.
- **Enlargement:** Default (`withoutEnlargement: undefined`) returns `null` for images smaller than the target; `false` enlarges the image; `true` returns the original.
- `generateImageName` lets you customize the output filename for each size.

---

## 4. Admin Thumbnails

As a string (references an `imageSizes` entry name):

```typescript
adminThumbnail: 'small'
```

As a function (returns a custom URL — required when using `disableLocalStorage`):

```typescript
adminThumbnail: ({ doc }) =>
  `https://example.com/files/${doc.filename}`
```

---

## 5. Crop & Focal Point

- **Crop:** Enabled by default; disable with `crop: false`. Cropping is applied **before** resizing.
- **Focal Point:** Only available when `imageSizes` or `resizeOptions` is configured. Disable with `focalPoint: false`. The focal point informs Sharp how to position crops/resizes.

---

## 6. Payload-wide Upload Options (root config)

Configured at the root `buildConfig` level via the `upload` property (passes through to Busboy / express-fileupload).

```typescript
import { buildConfig } from 'payload'

export default buildConfig({
  collections: [/* ... */],
  upload: {
    limits: {
      fileSize: 5000000, // 5MB in bytes
    },
    abortOnLimit: true,
    useTempFiles: true,
    tempFileDir: 'tmp',
    safeFileNames: true,
    preserveExtension: true,
    uploadTimeout: 60000,
    parseNested: false,
  },
})
```

---

## 7. Custom Filename via Hooks

```typescript
beforeOperation: [
  ({ req, operation }) => {
    if ((operation === 'create' || operation === 'update') && req.file) {
      req.file.name = 'test.jpg'
    }
  },
]
```

`req.file` carries the mimeType, extension, and full file data.

---

## 8. Uploading Files

**Client-side via FormData** (note the `_payload` JSON blob carrying document fields):

```typescript
const fileInput = document.querySelector('#your-file-input')
const formData = new FormData()

formData.append('file', fileInput.files[0])
formData.append(
  '_payload',
  JSON.stringify({
    title: 'Example Title',
    description: 'Optional description',
  }),
)

fetch('api/:upload-slug', {
  method: 'POST',
  body: formData,
})
```

**Server-side via Local API** (pass `filePath`):

```typescript
const localFilePath = path.resolve(__dirname, filename)

await payload.create({
  collection: 'media',
  data: { alt },
  filePath: localFilePath,
})
```

---

## 9. Remote URL Uploads (`pasteURL`)

Default behavior (unset): client-side fetching from public URLs is allowed.

To restrict to an allowlist (server-side fetching):

```typescript
upload: {
  pasteURL: {
    allowList: [
      {
        hostname: 'payloadcms.com',
        protocol: 'https',
      },
      {
        hostname: 'example.com',
        pathname: '/images/*',
      },
    ],
  },
}
```

Disable entirely with `pasteURL: false`.

---

## 10. Restricted File Types & Access Control

- Automatically blocked extensions include `.exe`, `.dll`, `.bat`, `.js`, `.html`, `.php`, `.vbs`, `.jar`, `.dmg`, and others. This check is **skipped** if `mimeTypes` is defined or `allowRestrictedFileTypes: true`.
- Files inherit the collection's `read` access control — Payload enforces access control **even on statically served files**.

---

## 11. Modifying Response Headers

Mutate existing headers:

```typescript
modifyResponseHeaders: ({ headers }) => {
  headers.set('X-Frame-Options', 'DENY')
}
```

Return entirely new headers:

```typescript
modifyResponseHeaders: ({ headers }) => {
  const newHeaders = new Headers(headers)
  newHeaders.set('X-Frame-Options', 'DENY')
  return newHeaders
}
```

---

## 12. Disabling Local Storage

```typescript
upload: {
  disableLocalStorage: true,
}
```

Requires an external storage adapter (plugin) or custom hooks. Admin thumbnails will fail unless you supply an `adminThumbnail` function returning a usable URL. Storage adapter plugins set `disableLocalStorage: true` automatically.

---

## 13. Customizing the Upload UI

Reference custom components by file path. **Do not** use a bare `<input type="file" />`; it won't integrate with Payload's form system and uploads will fail.

```typescript
admin: {
  components: {
    edit: {
      Upload: '/components/CustomUpload#CustomUploadServer',
    },
  },
}
```

Server Component:

```typescript
import { CustomUploadClient } from './CustomUpload.client'

export const CustomUploadServer = (props) => (
  <div>
    <h2>Custom Upload Interface</h2>
    <CustomUploadClient {...props} />
  </div>
)
```

Client Component:

```typescript
'use client'
import { Upload, useDocumentInfo } from '@payloadcms/ui'

export const CustomUploadClient = () => {
  const { collectionSlug, docConfig, initialState } = useDocumentInfo()
  return (
    <Upload
      collectionSlug={collectionSlug}
      initialState={initialState}
      uploadConfig={'upload' in docConfig ? docConfig.upload : undefined}
    />
  )
}
```

---

## 14. The Upload Field (relationship to upload collections)

Other collections reference upload-enabled collections via the `upload` field type (a specialized relationship). Setting `displayPreview: true` on the upload collection shows a thumbnail preview inside these fields. Example consuming field:

```typescript
{
  name: 'image',
  type: 'upload',
  relationTo: 'media',
  required: true,
}
```

---

# Cloud Storage Adapters

Payload provides official storage adapter plugins. **All of them automatically set `disableLocalStorage: true`** for the enabled collections.

| Service | Package |
|---------|---------|
| Vercel Blob | `@payloadcms/storage-vercel-blob` |
| AWS S3 | `@payloadcms/storage-s3` |
| Azure Blob | `@payloadcms/storage-azure` |
| Google Cloud Storage | `@payloadcms/storage-gcs` |
| Uploadthing | `@payloadcms/storage-uploadthing` |
| Cloudflare R2 (Workers) | `@payloadcms/storage-r2` (beta) |

---

## 15. Vercel Blob Storage

```bash
pnpm add @payloadcms/storage-vercel-blob
```

```typescript
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'
import { Media } from './collections/Media'
import { MediaWithPrefix } from './collections/MediaWithPrefix'

export default buildConfig({
  collections: [Media, MediaWithPrefix],
  plugins: [
    vercelBlobStorage({
      enabled: true,
      collections: {
        media: true,
        'media-with-prefix': {
          prefix: 'my-prefix',
        },
      },
      token: process.env.BLOB_READ_WRITE_TOKEN,
    }),
  ],
})
```

| Option | Description | Default |
|--------|-------------|---------|
| `enabled` | Enable/disable plugin | `true` |
| `collections` | Target collections for adapter | — |
| `addRandomSuffix` | Append random suffix to filenames | `false` |
| `cacheControlMaxAge` | Cache-Control max-age (seconds) | `31536000` (1 yr) |
| `token` | Blob read/write token | `''` |
| `clientUploads` | Client-side uploads (bypass Vercel's 4.5MB server limit) | — |
| `useCompositePrefixes` | Combine collection + document prefixes | `false` |

- Requires `BLOB_READ_WRITE_TOKEN` (auto-set by Vercel).
- GOTCHA: When deploying to Vercel, enable `clientUploads: true` because serverless functions cap request bodies at ~4.5MB.

---

## 16. AWS S3 Storage

```bash
pnpm add @payloadcms/storage-s3
```

```typescript
import { s3Storage } from '@payloadcms/storage-s3'
import { Media } from './collections/Media'
import { MediaWithPrefix } from './collections/MediaWithPrefix'

export default buildConfig({
  collections: [Media, MediaWithPrefix],
  plugins: [
    s3Storage({
      collections: {
        media: true,
        'media-with-prefix': {
          prefix,
        },
        'media-with-presigned-downloads': {
          signedDownloads: {
            shouldUseSignedURL: ({ collection, filename, req }) => {
              return filename.endsWith('.mp4')
            },
          },
        },
      },
      bucket: process.env.S3_BUCKET,
      config: {
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY_ID,
          secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
        },
        region: process.env.S3_REGION,
      },
    }),
  ],
})
```

| Option | Description | Default |
|--------|-------------|---------|
| `enabled` | Enable/disable plugin | `true` |
| `collections` | Target collections | — |
| `bucket` | S3 bucket name | — |
| `config` | `S3ClientConfig` object (AWS SDK v3) | — |
| `acl` | Access control list, e.g. `'public-read'` | `undefined` |
| `clientUploads` | Client-side uploads | — |
| `signedDownloads` | Use presigned URLs for downloads (optionally per-file via `shouldUseSignedURL`) | — |
| `useCompositePrefixes` | Combine prefixes | `false` |

---

## 17. Cloudflare R2 via the S3 Adapter

For Node.js environments (Vercel, Netlify), use the S3 adapter against R2's S3-compatible API:

```typescript
import { s3Storage } from '@payloadcms/storage-s3'

export default buildConfig({
  collections: [Media],
  plugins: [
    s3Storage({
      enabled: Boolean(process.env.R2_BUCKET),
      collections: {
        media: {
          disablePayloadAccessControl: true,
          generateFileURL: ({ filename, prefix }) => {
            const key = prefix ? `${prefix}/${filename}` : filename
            return `${process.env.R2_PUBLIC_URL}/${key}`
          },
        },
      },
      bucket: process.env.R2_BUCKET,
      config: {
        credentials: {
          accessKeyId: process.env.R2_ACCESS_KEY_ID,
          secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
        },
        region: 'auto',
        endpoint: process.env.R2_ENDPOINT,
        forcePathStyle: true,
      },
    }),
  ],
})
```

Environment variables:

```
R2_BUCKET=my-bucket
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_ENDPOINT=https://<accountId>.r2.cloudflarestorage.com
R2_PUBLIC_URL=https://media.yourdomain.com
```

GOTCHAS:
- R2 buckets are **private by default**; the S3 endpoint is for upload/management, not public serving.
- `region: 'auto'` is mandatory for R2 (AWS region values don't work).
- `forcePathStyle: true` is required.
- Public serving requires an R2.dev subdomain or a custom domain.
- Set `disablePayloadAccessControl: true` to bypass Payload's file proxy and point directly at the public URL.

(There is also a separate native `@payloadcms/storage-r2` adapter, see §21, for Cloudflare Workers runtimes.)

---

## 18. Azure Blob Storage

```bash
pnpm add @payloadcms/storage-azure
```

```typescript
import { azureStorage } from '@payloadcms/storage-azure'
import { Media } from './collections/Media'
import { MediaWithPrefix } from './collections/MediaWithPrefix'

export default buildConfig({
  collections: [Media, MediaWithPrefix],
  plugins: [
    azureStorage({
      collections: {
        media: true,
        'media-with-prefix': {
          prefix,
        },
      },
      allowContainerCreate:
        process.env.AZURE_STORAGE_ALLOW_CONTAINER_CREATE === 'true',
      baseURL: process.env.AZURE_STORAGE_ACCOUNT_BASEURL,
      connectionString: process.env.AZURE_STORAGE_CONNECTION_STRING,
      containerName: process.env.AZURE_STORAGE_CONTAINER_NAME,
    }),
  ],
})
```

| Option | Description | Default |
|--------|-------------|---------|
| `enabled` | Enable/disable plugin | `true` |
| `collections` | Target collections | — |
| `allowContainerCreate` | Auto-create container if missing | `false` |
| `baseURL` | Azure storage account base URL | — |
| `connectionString` | Azure connection string | — |
| `containerName` | Container name | — |
| `clientUploads` | Client-side uploads | — |
| `useCompositePrefixes` | Combine prefixes | `false` |

---

## 19. Google Cloud Storage

```bash
pnpm add @payloadcms/storage-gcs
```

```typescript
import { gcsStorage } from '@payloadcms/storage-gcs'
import { Media } from './collections/Media'
import { MediaWithPrefix } from './collections/MediaWithPrefix'

export default buildConfig({
  collections: [Media, MediaWithPrefix],
  plugins: [
    gcsStorage({
      collections: {
        media: true,
        'media-with-prefix': {
          prefix,
        },
      },
      bucket: process.env.GCS_BUCKET,
      options: {
        apiEndpoint: process.env.GCS_ENDPOINT,
        projectId: process.env.GCS_PROJECT_ID,
      },
    }),
  ],
})
```

| Option | Description | Default |
|--------|-------------|---------|
| `enabled` | Enable/disable plugin | `true` |
| `collections` | Target collections | — |
| `bucket` | GCS bucket name | — |
| `options` | GCS client configuration (`@google-cloud/storage`) | — |
| `acl` | Access control list | `Private` |
| `clientUploads` | Client-side uploads | — |
| `useCompositePrefixes` | Combine prefixes | `false` |

---

## 20. Uploadthing Storage

```bash
pnpm add @payloadcms/storage-uploadthing
```

```typescript
export default buildConfig({
  collections: [Media],
  plugins: [
    uploadthingStorage({
      collections: {
        media: true,
      },
      options: {
        token: process.env.UPLOADTHING_TOKEN,
        acl: 'public-read',
      },
    }),
  ],
})
```

| Option | Description | Default |
|--------|-------------|---------|
| `token` | Uploadthing API token (required) | — |
| `acl` | Access control list | `public-read` |
| `logLevel` | Log verbosity | `info` |
| `fetch` | Custom fetch function | native `fetch` |
| `defaultKeyType` | File operation key type | `fileKey` |
| `clientUploads` | Client-side uploads | — |

---

## 21. R2 Storage (Cloudflare Workers) — beta

```bash
pnpm add @payloadcms/storage-r2
```

> The R2 Storage Adapter is in **beta**; aspects may change on minor releases.

```typescript
export default buildConfig({
  collections: [Media],
  plugins: [
    r2Storage({
      collections: {
        media: true,
      },
      bucket: cloudflare.env.R2,
    }),
  ],
})
```

This adapter is specifically for Cloudflare Workers runtimes where R2 is exposed as a native bucket binding. For Node.js runtimes, prefer the S3 adapter (§17).

---

## 22. Custom Storage Adapters

```bash
pnpm add @payloadcms/plugin-cloud-storage
```

Adapter interface:

```typescript
export interface GeneratedAdapter {
  fields?: Field[]
  generateURL?: GenerateURL
  handleDelete: HandleDelete
  handleUpload: HandleUpload
  name: string
  onInit?: () => void
  staticHandler: StaticHandler
}
```

Usage:

```typescript
import { buildConfig } from 'payload'
import { cloudStoragePlugin } from '@payloadcms/plugin-cloud-storage'

export default buildConfig({
  plugins: [
    cloudStoragePlugin({
      collections: {
        'my-collection-slug': {
          adapter: theAdapterToUse,
        },
      },
    }),
  ],
})
```

Plugin-level options:

| Option | Type | Description |
|--------|------|-------------|
| `alwaysInsertFields` | `boolean` | Always insert fields into schema regardless of enablement. Default `false`. |
| `collections` (required) | `Record<string, CollectionOptions>` | Map of collection slugs to adapter options. |
| `enabled` | `boolean` | Conditionally enable/disable the plugin. Default `true`. |

Collection-level options:

| Option | Type | Description |
|--------|------|-------------|
| `adapter` (required) | Adapter | The storage adapter instance. |
| `disableLocalStorage` | `boolean` | Disable local fallback storage. Default `true`. |
| `disablePayloadAccessControl` | `boolean` | Bypass Payload's access control proxy. |
| `generateFileURL` | Function | Custom URL generation logic. |
| `prefix` | `string` | Base folder path, e.g. `'media/images'`. |

---

## 23. Prefix Composition

- **Collection prefix** — set at the adapter config level (per-collection `prefix`).
- **Document prefix** — set per document via the `prefix` field.

Default: the document prefix **overrides** the collection prefix entirely. With `useCompositePrefixes: true`, they combine:

```
Collection prefix: media-folder
Document prefix:   user-123
Result:            media-folder/user-123/image.jpg
```

```typescript
s3Storage({
  collections: {
    media: { prefix: 'uploads' },
  },
  useCompositePrefixes: true,
  bucket: process.env.S3_BUCKET,
})
```

---

## 24. Payload Access Control on Cloud Files

By default, file URLs point at `/collectionSlug/staticURL/filename` and Payload "passes through" the third-party files while still running access control. To serve directly from the cloud (skipping the proxy) for public collections, set `disablePayloadAccessControl: true`.

---

## 25. Key Gotchas Summary

1. **Vercel deployment:** server uploads capped at 4.5MB — enable `clientUploads: true`.
2. **S3/Azure/GCS/Vercel Blob:** auto-disable local storage when enabled.
3. **R2 via S3:** requires `region: 'auto'`, `forcePathStyle: true`, and a separate public URL.
4. **Access Control** is preserved by default; only disable it (`disablePayloadAccessControl: true`) for genuinely public collections.
5. **Client uploads** require proper CORS PUT configuration on the storage service.
6. **GraphQL cannot upload files** — use REST or Local API.
