> Source: https://payloadcms.com/docs/rich-text/overview, /official-features, /converters, /converting-jsx, /converting-html, /converting-markdown, /blocks, /custom-features, /migration (fetched 2026-06-13)

# Payload CMS v3 — Rich Text (Lexical) Reference

Comprehensive reference for the Lexical rich text editor in Payload CMS v3 (Next.js-native): configuration, official features, storage format, converters (JSX / HTML / Markdown / MDX), Blocks inside rich text, custom features, and Slate → Lexical migration.

---

## 1. Overview & Configuration

### Package

```
pnpm install @payloadcms/richtext-lexical
```

Lexical is the **default and recommended** editor. The previous Slate-based editor is **deprecated and will be removed in 4.0** (see §9 Migration).

### Setting Lexical as the default editor (config-level)

Set once in `payload.config.ts` to apply to every `richText` field across the app:

```typescript
import { lexicalEditor } from '@payloadcms/richtext-lexical'

export default buildConfig({
  collections: [...],
  editor: lexicalEditor({}),
})
```

### Per-field override

Any `richText` field can override the global editor. This is where you customize the `features` array per field:

```typescript
{
  name: 'content',
  type: 'richText',
  editor: lexicalEditor({}),
}
```

### `lexicalEditor()` options

| Option | Description |
| --- | --- |
| `features` | An **array** of features, OR a **function** `({ defaultFeatures, rootFeatures }) => Feature[]`. The function form lets you spread defaults and add/remove. |
| `admin` | Admin UI customization (see below). |

`admin` sub-options:

| Property | Description |
| --- | --- |
| `placeholder` | Custom placeholder text. |
| `hideGutter` | Hide the vertical gutter line (boolean). |
| `hideInsertParagraphAtEnd` | Hide the end-of-editor "+" button. |
| `hideDraggableBlockElement` | Hide the hover drag handle. |
| `hideAddBlockButton` | Hide the hover "+" add button. |
| `views` | Path to shared node rendering logic. |

### The `features` function form (most common pattern)

```typescript
lexicalEditor({
  features: ({ defaultFeatures, rootFeatures }) => [
    ...defaultFeatures,
    // add or remove features here
  ],
})
```

> **Gotcha:** Features are the entire editor. *"If you remove all the default features, you're left with a blank editor."* Always spread `...defaultFeatures` unless you intentionally want a minimal editor.

### Storage format (JSON node tree)

Rich text is stored as a **JSON object representing the Lexical editor state** — a hierarchical tree of typed nodes (`root` → `paragraph` → `text`, etc.). It is **not** HTML and not stored as a string.

> **Gotcha:** When a field's content is "deleted", it does **not** become `null`. It becomes a JSON object containing a single empty paragraph.

### TypeScript node typing

```typescript
import type {
  DefaultTypedEditorState,
  TypedEditorState,
  SerializedTextNode,
  SerializedParagraphNode,
  // ...other serialized node types
} from '@payloadcms/richtext-lexical'
```

- `DefaultTypedEditorState` — quick typing when using the default feature set.
- `TypedEditorState<UnionOfNodeTypes>` — type against a custom combination of nodes.

`SerializedEditorState` (the raw shape passed to frontend converters) comes from the re-exported lexical entrypoint:

```typescript
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
```

### Empty-state detection

```typescript
import { hasText } from '@payloadcms/richtext-lexical/shared'

hasText(richtextData) // boolean — true if the editor state contains actual text
```

---

## 2. Official Features

Import all official features from `@payloadcms/richtext-lexical`. Add them via the `features` function. Below, "default" = included automatically in `defaultFeatures`.

### Text formatting (default)

| Feature | Notes / shortcut |
| --- | --- |
| `BoldFeature` | `**bold**` / `__bold__`; Ctrl/Cmd+B |
| `ItalicFeature` | `*italic*` / `_italic_`; Ctrl/Cmd+I |
| `UnderlineFeature` | Ctrl/Cmd+U |
| `StrikethroughFeature` | `~~strikethrough~~` |
| `SubscriptFeature` | — |
| `SuperscriptFeature` | — |
| `InlineCodeFeature` | `` `code` `` |

### Structural / block (default)

| Feature | Notes |
| --- | --- |
| `ParagraphFeature` | Explicit paragraph via slash menu / toolbar. |
| `HeadingFeature` | H1–H6, configurable (see below). |
| `AlignFeature` | Left/center/right/justify; Ctrl/Cmd+Shift+L/E/R/J |
| `IndentFeature` | Tab / Shift+Tab; `disabledNodes`, `disableTabNode` |
| `UnorderedListFeature` | `-`, `*`, `+` markdown |
| `OrderedListFeature` | `1.` markdown |
| `ChecklistFeature` | `- [ ]` / `- [x]` |
| `BlockquoteFeature` | `> quote` |
| `HorizontalRuleFeature` | `---` → `<hr>` |

`HeadingFeature` props:

```typescript
type HeadingFeatureProps = {
  enabledHeadingSizes?: HeadingTagType[] // ['h1','h2','h3','h4','h5','h6']
}
```

### Content / relationship (default)

**`LinkFeature`** — `[anchor](url)` markdown. Configurable fields, depth, collection scoping:

```typescript
type LinkFeatureServerProps = {
  disableAutoLinks?: 'creationOnly' | true
  fields?:
    | ((args: { config: SanitizedConfig; defaultFields: FieldAffectingData[] }) => (Field | FieldAffectingData)[])
    | Field[]
  maxDepth?: number
} & ExclusiveLinkCollectionsProps
```

**`RelationshipFeature`** — block-level relationship to documents:

```typescript
type RelationshipFeatureProps = {
  maxDepth?: number
} & ExclusiveRelationshipFeatureProps
```

**`UploadFeature`** — embed uploads (all file types); per-collection extra fields:

```typescript
type UploadFeatureProps = {
  collections?: {
    [collection: UploadCollectionSlug]: { fields: Field[] }
  }
  maxDepth?: number
} & ExclusiveUploadFeatureProps
```

Collection-scoping uses an exclusive union (enable **or** disable, not both):

```typescript
type ExclusiveLinkCollectionsProps =
  | { disabledCollections?: CollectionSlug[]; enabledCollections?: never }
  | { disabledCollections?: never; enabledCollections?: CollectionSlug[] }
```

### Toolbars

| Feature | Default? | Notes |
| --- | --- | --- |
| `InlineToolbarFeature` | Yes | Floating toolbar on text selection. |
| `FixedToolbarFeature` | No | Persistent toolbar at top. |

```typescript
type FixedToolbarFeatureProps = {
  applyToFocusedEditor?: boolean
  customGroups?: CustomGroups
  disableIfParentHasFixedToolbar?: boolean
}
```

### Advanced (NOT default — opt in)

| Feature | Notes |
| --- | --- |
| `BlocksFeature` | Embed Payload Blocks; supports block-level **and** inline blocks (see §7). |
| `TreeViewFeature` | Debug panel: internal state, DOM tree, time-travel. |
| `EXPERIMENTAL_TableFeature` | May break even within a stable lexical release. |
| `TextStateFeature` | Key-value attributes with inline styles. |

`TextStateFeature`:

```typescript
type TextStateFeatureProps = {
  state: { [stateKey: string]: StateValues }
}
```

> **Gotcha (TextStateFeature):** state is serialized under the `"$"` key on text nodes. Custom frontend converters must read `"$"` and map values to CSS to render correctly.

---

## 3. Converters — Overview & Editor Config Factory

Richtext is JSON; convert it to **JSX, HTML, Plaintext, Markdown, or MDX**, and parse those formats back into Lexical JSON.

Many converters require the sanitized Lexical editor config. Obtain it with `editorConfigFactory`.

```typescript
import type { SanitizedConfig } from 'payload'
import { editorConfigFactory } from '@payloadcms/richtext-lexical'
```

**Option 1 — default config:**
```typescript
const defaultEditorConfig = await editorConfigFactory.default({ config })
```

**Option 2 — extract from an existing field:**
```typescript
const fieldEditorConfig = editorConfigFactory.fromField({
  field: config.collections[0].fields[1],
})
```

**Option 3 — build from a feature set:**
```typescript
import { FixedToolbarFeature } from '@payloadcms/richtext-lexical'

const customEditorConfig = await editorConfigFactory.fromFeatures({
  config,
  features: ({ defaultFeatures }) => [...defaultFeatures, FixedToolbarFeature()],
})
```

**Option 4 — from an instantiated editor:**
```typescript
const editor = lexicalEditor({
  features: ({ defaultFeatures }) => [...defaultFeatures, FixedToolbarFeature()],
})

const instantiatedEditorConfig = await editorConfigFactory.fromEditor({
  config,
  editor,
})
```

> **Gotcha:** For efficiency prefer `fromFeatures` over `fromEditor` — extract the `features` into a shared variable and reuse it, rather than instantiating a whole editor just to read its config.

---

## 4. Converting to JSX (recommended frontend rendering)

The **recommended way to render rich text on a React/Next.js frontend** is the `RichText` component from `@payloadcms/richtext-lexical/react`.

```tsx
import { RichText } from '@payloadcms/richtext-lexical/react'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'

export const MyComponent = ({ data }: { data: SerializedEditorState }) => {
  return <RichText data={data} />
}
```

> **Gotcha:** When fetching, set `depth` high enough so Lexical nodes (uploads, relationships, links) are fully populated, or referenced docs will be just IDs.

### Customizing converters

Pass a `converters` prop typed with `JSXConvertersFunction`. Spread `defaultConverters` and override by node type:

```tsx
import { type JSXConvertersFunction, RichText } from '@payloadcms/richtext-lexical/react'
import type { DefaultNodeTypes } from '@payloadcms/richtext-lexical'

const jsxConverters: JSXConvertersFunction<DefaultNodeTypes> = ({ defaultConverters }) => ({
  ...defaultConverters,
  // custom converters here
})
```

### Internal links (`LinkJSXConverter`)

Resolve internal document links to hrefs:

```tsx
import { LinkJSXConverter } from '@payloadcms/richtext-lexical/react'
import type { SerializedLinkNode } from '@payloadcms/richtext-lexical'

const internalDocToHref = ({ linkNode }: { linkNode: SerializedLinkNode }) => {
  const { relationTo, value } = linkNode.fields.doc!
  // map relationTo + slug to a URL path
}

const jsxConverters: JSXConvertersFunction<DefaultNodeTypes> = ({ defaultConverters }) => ({
  ...defaultConverters,
  ...LinkJSXConverter({ internalDocToHref }),
})
```

### Rendering Blocks & inline blocks in JSX

Provide a converter per block `slug` under `blocks` / `inlineBlocks`:

```tsx
const jsxConverters: JSXConvertersFunction<NodeTypes> = ({ defaultConverters }) => ({
  ...defaultConverters,
  blocks: {
    myNumberBlock: ({ node }) => <div>{node.fields.number}</div>,
    myTextBlock: ({ node }) => <div>{node.fields.text}</div>,
  },
  inlineBlocks: {
    myInlineBlock: ({ node }) => <span>{node.fields.text}</span>,
  },
})
```

### Overriding a default node (e.g. upload → next/image)

```tsx
const jsxConverters: JSXConvertersFunction<NodeTypes> = ({ defaultConverters }) => ({
  ...defaultConverters,
  upload: ({ node }) => <CustomUploadComponent node={node} />,
})
```

Then pass the converters to the component: `<RichText data={data} converters={jsxConverters} />`.

---

## 5. Converting to / from HTML

### On-demand Lexical → HTML (recommended, sync)

`convertLexicalToHTML` from `@payloadcms/richtext-lexical/html`:

```tsx
'use client'

import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import { convertLexicalToHTML } from '@payloadcms/richtext-lexical/html'
import React from 'react'

export const MyComponent = ({ data }: { data: SerializedEditorState }) => {
  const html = convertLexicalToHTML({ data })
  return <div dangerouslySetInnerHTML={{ __html: html }} />
}
```

### Async HTML with dynamic population

For unpopulated uploads/links, use `convertLexicalToHTMLAsync` from `@payloadcms/richtext-lexical/html-async` plus a populate function.

**REST-based populate** (one request per node — slower):
```typescript
import { getRestPopulateFn } from '@payloadcms/richtext-lexical/client'
import { convertLexicalToHTMLAsync } from '@payloadcms/richtext-lexical/html-async'

const html = await convertLexicalToHTMLAsync({
  data,
  populate: getRestPopulateFn({ apiURL: `http://localhost:3000/api` }),
})
```

**Server-side populate** (better performance):
```typescript
import { getPayloadPopulateFn } from '@payloadcms/richtext-lexical'
import { convertLexicalToHTMLAsync } from '@payloadcms/richtext-lexical/html-async'

const html = await convertLexicalToHTMLAsync({
  data,
  populate: await getPayloadPopulateFn({ currentDepth: 0, depth: 1, payload }),
})
```

### `lexicalHTMLField()` helper (generally NOT recommended)

Adds a sibling field that auto-converts JSON → HTML on `afterRead`:

```typescript
import { lexicalHTMLField } from '@payloadcms/richtext-lexical'

lexicalHTMLField({
  htmlFieldName: 'nameOfYourRichTextField_html',
  lexicalFieldName: 'nameOfYourRichTextField',
})
```

> **Gotcha:** This duplicates content into another column/format. Prefer on-demand conversion.

### Blocks → HTML (`HTMLConvertersFunction`)

```typescript
type NodeTypes =
  | DefaultNodeTypes
  | SerializedBlockNode<MyTextBlock>
  | SerializedInlineBlockNode<MyInlineBlock>

const htmlConverters: HTMLConvertersFunction<NodeTypes> = ({ defaultConverters }) => ({
  ...defaultConverters,
  blocks: {
    myTextBlock: ({ node, providedCSSString }) =>
      `<div style="background-color: red;${providedCSSString}">${node.fields.text}</div>`,
  },
  inlineBlocks: {
    myInlineBlock: ({ node, providedStyleTag }) =>
      `<span${providedStyleTag}>${node.fields.text}</span>`,
  },
})

const html = convertLexicalToHTML({ converters: htmlConverters, data })
```

### HTML → Lexical (`convertHTMLToLexical`)

Requires an editor config and a `JSDOM` implementation:

```typescript
import { convertHTMLToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import { JSDOM } from 'jsdom'

const lexicalJSON = convertHTMLToLexical({
  editorConfig: await editorConfigFactory.default({ config }),
  html: '<p>text</p>',
  JSDOM,
})
```

> **Critical gotcha:** `<img>` tags are **NOT** auto-uploaded during HTML → Lexical conversion.

**Handling images — pre-upload + data attributes (recommended):**
```typescript
const uploadedMedia = await payload.create({
  collection: 'media',
  data: { alt: 'My image description' },
  filePath: '/path/to/local/image.jpg',
})

const htmlWithImage = `
<img
  src="${uploadedMedia.url}"
  data-lexical-upload-id="${uploadedMedia.id}"
  data-lexical-upload-relation-to="media"
  alt="My image description"
/>
`

const lexicalJSON = convertHTMLToLexical({
  editorConfig: await editorConfigFactory.default({ config }),
  html: htmlWithImage,
  JSDOM,
})
```
Required attrs: `data-lexical-upload-id`, `data-lexical-upload-relation-to`.

**Type-safe manual construction (`buildEditorState`):**
```typescript
import { buildEditorState } from '@payloadcms/richtext-lexical'
import { v4 as uuid } from 'uuid'

const lexicalJSON = buildEditorState({
  text: 'Some text content',
  nodes: [
    {
      type: 'upload',
      format: '',
      version: 3,
      relationTo: 'media',
      value: 'your-upload-id-here',
      fields: {},
      id: uuid(),
    },
  ],
})
```

> **Gotchas:** REST populate is slow for large content (use `getPayloadPopulateFn` server-side); missing image data attributes or invalid upload IDs cause images to disappear silently.

---

## 6. Converting to / from Markdown & MDX

### Lexical → Markdown

```typescript
import { convertLexicalToMarkdown, editorConfigFactory } from '@payloadcms/richtext-lexical'

const markdown = convertLexicalToMarkdown({
  data,
  editorConfig: await editorConfigFactory.default({ config }),
})
```

### Markdown → Lexical

```typescript
import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'

const lexicalJSON = convertMarkdownToLexical({
  editorConfig: await editorConfigFactory.default({ config }),
  markdown: '# Hello world\n\nThis is a **test**.',
})
```

> **Gotcha:** Both converters **require** an editor config; omitting it fails.

### Uploads in Markdown

Standard `![alt](url)` does **not** become an Upload node. Use the placeholder format `![<collectionSlug>:<id>]()`:

```
![media:6507f7b9a4d3c2e1f0ab1234]()
```

`media` = upload collection slug, then the doc ID. Converting **back** to Markdown emits this placeholder unless the doc is populated (then standard syntax is used).

> **Migration gotcha:** When importing external Markdown, pre-process it — upload each image, capture its ID, and rewrite `![alt](url)` to the placeholder form.

### MDX / custom blocks — the `jsx` property on Block definitions

MDX serialization for blocks lives on the **block definition's `jsx` property** (distinct from feature-level Markdown transformers):

```typescript
const BannerBlock: Block = {
  slug: 'Banner',
  fields: [/* ... */],
  jsx: {
    // Lexical -> MDX
    export: ({ fields, lexicalToMarkdown }) => ({
      children: lexicalToMarkdown({ editorState: fields.content }),
      props: { type: fields.type },
    }),
    // MDX -> Lexical
    import: ({ children, markdownToLexical, props }) => ({
      type: props?.type,
      content: markdownToLexical({ markdown: children }),
    }),
  },
}
```

### Auto-generated Markdown field (afterRead hook)

```typescript
{
  name: 'markdown',
  type: 'textarea',
  admin: { hidden: true },
  hooks: {
    afterRead: [({ siblingData, siblingFields }) => {
      const data = siblingData['nameOfYourRichTextField']
      if (!data) return ''
      return convertLexicalToMarkdown({
        data,
        editorConfig: editorConfigFactory.fromField({
          field: siblingFields.find(
            (field) => 'name' in field && field.name === 'nameOfYourRichTextField',
          ) as RichTextField,
        }),
      })
    }],
    beforeChange: [({ siblingData }) => {
      delete siblingData['markdown'] // don't persist the derived field
      return null
    }],
  },
}
```

---

## 7. Blocks inside Rich Text

`BlocksFeature` embeds Payload's Blocks Field into the editor. Blocks support the **same** capabilities as standard Payload blocks: all field types, hooks, validation, access control, conditional logic.

```typescript
import { lexicalEditor, BlocksFeature } from '@payloadcms/richtext-lexical'
```

```typescript
{
  name: 'content',
  type: 'richText',
  editor: lexicalEditor({
    features: ({ defaultFeatures }) => [
      ...defaultFeatures,
      BlocksFeature({ blocks: [/* block configs */] }),
    ],
  }),
}
```

### Block-level vs inline blocks

- **`blocks`** — block-level; occupy full lines. Use for CTAs, galleries, code snippets, embeds.
- **`inlineBlocks`** — flow inline within a paragraph alongside text. Use for mentions (`@user`), badges/tags, inline icons, variable placeholders.

```typescript
BlocksFeature({
  blocks: [
    { slug: 'callout', fields: [{ name: 'content', type: 'textarea' }] },
  ],
  inlineBlocks: [
    {
      slug: 'mention',
      fields: [
        { name: 'user', type: 'relationship', relationTo: 'users', required: true },
      ],
    },
  ],
})
```

### Stored data shape

Blocks are stored as nodes with `type: "block"` or `type: "inlineBlock"`:

```typescript
{
  "type": "block",
  "version": 2,
  "fields": {
    "id": "65298b13db4ef8c744a7faaa",
    "blockType": "banner",
    "blockName": "Important Notice",
    "style": "warning",
    "content": "This is the block content..."
  }
}
```

Serialized node types for converters: `SerializedBlockNode<T>`, `SerializedInlineBlockNode<T>`.

### Custom admin components

Block-level custom component via `admin.components.Block`:

```typescript
{
  slug: 'myCustomBlock',
  admin: {
    components: { Block: '/path/to/MyBlockComponent#MyBlockComponent' },
  },
  fields: [/* fields */],
}
```

```tsx
'use client'
import type { LexicalBlockClientProps } from '@payloadcms/richtext-lexical'
import {
  BlockCollapsible,
  BlockEditButton,
  BlockRemoveButton,
} from '@payloadcms/richtext-lexical/client'
import { useFormFields } from '@payloadcms/ui'

export const MyBlockComponent: React.FC<LexicalBlockClientProps> = () => {
  const style = useFormFields(([fields]) => fields.style)
  return (
    <BlockCollapsible removeButton={false}>
      <div>Style: {(style?.value as string) ?? 'none'}</div>
    </BlockCollapsible>
  )
}
```

Inline block custom component:

```tsx
'use client'
import type { LexicalInlineBlockClientProps } from '@payloadcms/richtext-lexical'
import {
  InlineBlockContainer,
  InlineBlockEditButton,
  InlineBlockLabel,
  InlineBlockRemoveButton,
} from '@payloadcms/richtext-lexical/client'

export const MyInlineBlockComponent: React.FC<LexicalInlineBlockClientProps> = () => {
  return (
    <InlineBlockContainer>
      <span style={{ backgroundColor: 'lightgreen', color: 'black' }}>1</span>
      <InlineBlockLabel />
      <InlineBlockEditButton />
      <InlineBlockRemoveButton />
    </InlineBlockContainer>
  )
}
```

Custom Label via `admin.components.Label`:

```tsx
'use client'
import type { LexicalBlockLabelClientProps } from '@payloadcms/richtext-lexical'
import { useFormFields } from '@payloadcms/ui'

export const MyBlockLabel: React.FC<LexicalBlockLabelClientProps> = () => {
  const title = useFormFields(([fields]) => fields.title)
  return <div>Custom Label. Value: {title?.value as string}</div>
}
```

Component prop types:

```typescript
import type {
  LexicalBlockClientProps,
  LexicalBlockServerProps,
  LexicalBlockLabelClientProps,
  LexicalBlockLabelServerProps,
  LexicalInlineBlockClientProps,
  LexicalInlineBlockServerProps,
  LexicalInlineBlockLabelClientProps,
  LexicalInlineBlockLabelServerProps,
} from '@payloadcms/richtext-lexical'
```

### Built-in `CodeBlock`

```typescript
import { BlocksFeature, CodeBlock } from '@payloadcms/richtext-lexical'

BlocksFeature({
  blocks: [
    CodeBlock({
      defaultLanguage: 'ts',
      languages: {
        plaintext: 'Plain Text',
        js: 'JavaScript',
        ts: 'TypeScript',
        tsx: 'TSX',
        jsx: 'JSX',
      },
    }),
  ],
})
```

With TypeScript IntelliSense support:

```typescript
CodeBlock({
  slug: 'PayloadCode',
  languages: { ts: 'TypeScript' },
  typescript: {
    fetchTypes: [
      {
        url: 'https://unpkg.com/payload@latest/dist/index.bundled.d.ts',
        filePath: 'file:///node_modules/payload/index.d.ts',
      },
    ],
    paths: {
      payload: ['file:///node_modules/payload/index.d.ts'],
      react: ['file:///node_modules/@types/react/index.d.ts'],
    },
    typeRoots: ['node_modules/@types', 'node_modules/payload'],
    enableSemanticValidation: true,
  },
})
```

> **Frontend gotcha:** Blocks render as nothing on the frontend unless you supply a converter per block slug (see §4 JSX `blocks`/`inlineBlocks`, §5 HTML).

---

## 8. Custom Features

A custom feature has a **server** part (`createServerFeature`) and an optional **client** part (`createClientFeature`, in a separate `'use client'` file).

```typescript
import { createServerFeature } from '@payloadcms/richtext-lexical'

export const MyFeature = createServerFeature({
  feature: {},
  key: 'myFeature',
})
```

```typescript
'use client'
import { createClientFeature } from '@payloadcms/richtext-lexical/client'

export const MyClientFeature = createClientFeature({})
```

Wire the client feature to the server feature by **import path** (not direct import — it crosses the network boundary):

```typescript
export const MyFeature = createServerFeature({
  feature: {
    ClientFeature: './path/to/feature.client#MyClientFeature',
  },
  key: 'myFeature',
})
```

### Nodes

Server-side node registration (handles HTML conversion / validation):

```typescript
createNode({
  converters: {
    html: {
      converter: () => `<hr/>`,
      nodeTypes: [MyNode.getType()],
    },
  },
  node: MyNode,
})
```

Client-side `DecoratorNode` with React rendering:

```tsx
export class MyNode extends DecoratorNode<React.ReactElement> {
  static getType(): string {
    return 'myNode'
  }
  decorate(): React.ReactElement {
    return <MyNodeComponent nodeKey={this.__key} />
  }
}
```

### Plugins (commands, transforms, listeners)

```tsx
export const MyNodePlugin: PluginComponent = () => {
  const [editor] = useLexicalComposerContext()
  useEffect(() => {
    return editor.registerCommand(
      INSERT_MYNODE_COMMAND,
      (type) => {
        /* logic */
      },
      COMMAND_PRIORITY_EDITOR,
    )
  }, [editor])
  return null
}
```

Register via `plugins: [MyNodePlugin]` in the client feature.

### Toolbar items

```typescript
toolbarFixed: {
  groups: [
    toolbarAddDropdownGroupWithItems([
      {
        ChildComponent: IconComponent,
        isActive: ({ selection }) => $isNodeSelection(selection),
        key: 'myNode',
        label: ({ i18n }) => i18n.t('lexical:myFeature:label'),
        onSelect: ({ editor }) => {
          editor.dispatchCommand(INSERT_MYNODE_COMMAND, undefined)
        },
      },
    ]),
  ],
}
```

### Slash menu

```typescript
slashMenu: {
  groups: [
    slashMenuBasicGroupWithItems([
      {
        Icon: IconComponent,
        key: 'myNode',
        keywords: ['myNode', 'myFeature'],
        label: ({ i18n }) => i18n.t('lexical:myFeature:label'),
        onSelect: ({ editor }) => {
          editor.dispatchCommand(INSERT_MYNODE_COMMAND, undefined)
        },
      },
    ]),
  ],
}
```

### Markdown transformers

```typescript
const MyMarkdownTransformer: ElementTransformer = {
  type: 'element',
  dependencies: [MyNode],
  export: (node, exportChildren) => {
    if (!$isMyNode(node)) return null
    return '+++'
  },
  regExp: /^+++\s*$/,
  replace: (parentNode) => {
    parentNode.replace($createMyNode())
  },
}
```

Add to both server and client features.

### i18n

```typescript
feature: {
  i18n: {
    en: { label: 'My Feature' },
    de: { label: 'Mein Feature' },
  },
}
```

Access via `i18n.t('lexical:myFeature:label')`.

### Props sanitization & dependencies

```typescript
createServerFeature<UnSanitizedProps, SanitizedProps, UnSanitizedClientProps>({
  feature: async ({ props }) => {
    const sanitized = sanitizeProps(props)
    return {
      sanitizedServerFeatureProps: sanitized,
      clientFeatureProps: { test: 'value' },
    }
  },
})
```

Control load order with `dependenciesPriority`:

```typescript
createServerFeature({
  feature: ({ featureProviderMap }) => ({
    nodes: featureProviderMap.has('otherFeature') ? [] : [createNode(/* ... */)],
  }),
  key: 'myFeature',
  dependenciesPriority: ['requiredFeature'],
})
```

### Gotchas

- **Never import directly from core `lexical` packages.** Use the Payload re-exports:
  - Server / type imports → `@payloadcms/richtext-lexical`
  - Client imports → `@payloadcms/richtext-lexical/client`
  - Lexical utilities → `@payloadcms/richtext-lexical/lexical/utils`
- **No `'use client'` in node class files** — nodes run server-side too; only feature files need the directive.
- **Client feature props must serialize** — no functions or `Map`s (they cross the network).

---

## 9. Migrating from Slate to Lexical

Slate and Lexical use different JSON shapes. Migration is two-phase.

### Phase 1 — preview on-the-fly (`SlateToLexicalFeature`)

Converts Slate data → Lexical via `afterRead` **without** writing to the DB, so you can preview/test in the admin panel and via REST/GraphQL/Local API.

```typescript
import type { CollectionConfig } from 'payload'
import { SlateToLexicalFeature } from '@payloadcms/richtext-lexical/migrate'
import { lexicalEditor } from '@payloadcms/richtext-lexical'

const Pages: CollectionConfig = {
  slug: 'pages',
  fields: [
    {
      name: 'content',
      type: 'richText',
      editor: lexicalEditor({
        features: ({ defaultFeatures }) => [
          ...defaultFeatures,
          SlateToLexicalFeature({}),
        ],
      }),
    },
  ],
}
```

> **Critical gotcha:** Saving a document while in preview mode **overwrites the original Slate data** with the converted Lexical data.

### Phase 2 — permanent migration script

```typescript
import { getPayload } from 'payload'
import config from '@payload-config'
import { migrateSlateToLexical } from '@payloadcms/richtext-lexical/migrate'

const payload = await getPayload({ config })
await migrateSlateToLexical({ payload })
```

Handles collections, globals, all locales, published/drafts, and nested fields (arrays, blocks, tabs, groups). Before running, disable the on-the-fly hook:

```typescript
SlateToLexicalFeature({ disableHooks: true })
```

### Custom Slate node converters

```typescript
import type { SlateNodeConverter } from '@payloadcms/richtext-lexical'

export const SlateUploadConverter: SlateNodeConverter = {
  converter({ slateNode }) {
    return {
      type: 'upload',
      fields: { ...slateNode.fields },
      format: '',
      relationTo: slateNode.relationTo,
      value: { id: slateNode.value?.id || '' },
      version: 1,
    }
  },
  nodeTypes: ['upload'],
}
```

Recursively convert children:

```typescript
import { convertSlateNodesToLexical } from '@payloadcms/richtext-lexical/migrate'

export const SlateLinkConverter: SlateNodeConverter = {
  converter({ converters, slateNode }) {
    return {
      type: 'link',
      children: convertSlateNodesToLexical({
        canContainParagraphs: false,
        converters,
        parentNodeType: 'link',
        slateNodes: slateNode.children || [],
      }),
      // ...other properties
    }
  },
  nodeTypes: ['link'],
}
```

Register custom converters alongside defaults:

```typescript
import {
  SlateToLexicalFeature,
  defaultSlateConverters,
} from '@payloadcms/richtext-lexical/migrate'
import { MyCustomConverter } from './converters/MyCustomConverter'

SlateToLexicalFeature({
  converters: [...defaultSlateConverters, MyCustomConverter],
})
```

### Pre-migration checklist

1. **Back up the database** — migration permanently overwrites data.
2. Switch all richText fields to `lexicalEditor()`.
3. Add `SlateToLexicalFeature` to every richText field.
4. Test thoroughly in the admin panel.
5. Build converters for any custom Slate nodes.
6. Set `disableHooks: true`, then run `migrateSlateToLexical`.

### Edge cases & related migrations

- **Unknown Slate nodes:** logged as warnings, wrapped in `unknownConverted` nodes (original data preserved), migration continues without failing.
- **Lexical version upgrades:** re-save all docs and apply automatic conversions:
  ```typescript
  import { upgradeLexicalData } from '@payloadcms/richtext-lexical'
  await upgradeLexicalData({ payload })
  ```
- **From the legacy `payload-plugin-lexical`:** use `LexicalPluginToLexicalFeature` and `convertLexicalPluginToLexical` (instead of the Slate equivalents).

---

## Import Cheat Sheet

| Import | From |
| --- | --- |
| `lexicalEditor`, all `*Feature`, `BlocksFeature`, `CodeBlock` | `@payloadcms/richtext-lexical` |
| `editorConfigFactory`, `getPayloadPopulateFn`, `buildEditorState` | `@payloadcms/richtext-lexical` |
| `convertHTMLToLexical`, `convertLexicalToMarkdown`, `convertMarkdownToLexical`, `lexicalHTMLField`, `upgradeLexicalData` | `@payloadcms/richtext-lexical` |
| `createServerFeature`, serialized node + component prop types | `@payloadcms/richtext-lexical` |
| `RichText`, `JSXConvertersFunction`, `LinkJSXConverter` | `@payloadcms/richtext-lexical/react` |
| `convertLexicalToHTML` | `@payloadcms/richtext-lexical/html` |
| `convertLexicalToHTMLAsync` | `@payloadcms/richtext-lexical/html-async` |
| `createClientFeature`, `getRestPopulateFn`, `BlockCollapsible`, `InlineBlockContainer`, etc. | `@payloadcms/richtext-lexical/client` |
| `SerializedEditorState` | `@payloadcms/richtext-lexical/lexical` |
| lexical utilities | `@payloadcms/richtext-lexical/lexical/utils` |
| `hasText` | `@payloadcms/richtext-lexical/shared` |
| `SlateToLexicalFeature`, `migrateSlateToLexical`, `defaultSlateConverters`, `convertSlateNodesToLexical` | `@payloadcms/richtext-lexical/migrate` |
