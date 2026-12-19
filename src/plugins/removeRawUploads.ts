import type {
  CollectionAfterChangeHook,
  CollectionBeforeOperationHook,
  CollectionSlug,
  Plugin,
} from 'payload'

const CONTEXT_KEY = 'rawClientUpload'

type RawUpload = { filename: string; key: string }
type ClientUploadContext = { _objectKey?: string; prefix?: string }

const rememberRawUpload: CollectionBeforeOperationHook = ({ args, req }) => {
  const file = req.file as { clientUploadContext?: ClientUploadContext; name: string } | undefined
  const upload = file?.clientUploadContext

  if (file && upload?._objectKey) {
    req.context[CONTEXT_KEY] = {
      filename: file.name,
      key: [upload.prefix, upload._objectKey, file.name].filter(Boolean).join('/'),
    } satisfies RawUpload
  }

  return args
}

const removeRawUpload =
  (deleteObject: (key: string) => Promise<unknown>): CollectionAfterChangeHook =>
  async ({ doc, req }) => {
    const raw = req.context[CONTEXT_KEY] as RawUpload | undefined
    if (!raw || req.context.skipCloudStorage) return doc

    delete req.context[CONTEXT_KEY]

    const sizes = Object.values(doc.sizes ?? {}) as ({ filename?: string | null } | null)[]
    const savedFilenames = [doc.filename, ...sizes.map((size) => size?.filename)]
    if (savedFilenames.includes(raw.filename)) return doc

    try {
      await deleteObject(raw.key)
    } catch (err) {
      req.payload.logger.error({ err, key: raw.key, msg: 'Failed to delete raw upload' })
    }

    return doc
  }

export const removeRawUploads =
  ({
    collection,
    deleteObject,
  }: {
    collection: CollectionSlug
    deleteObject: (key: string) => Promise<unknown>
  }): Plugin =>
  (config) => ({
    ...config,
    collections: config.collections?.map((existing) =>
      existing.slug === collection
        ? {
            ...existing,
            hooks: {
              ...existing.hooks,
              afterChange: [...(existing.hooks?.afterChange ?? []), removeRawUpload(deleteObject)],
              beforeOperation: [...(existing.hooks?.beforeOperation ?? []), rememberRawUpload],
            },
          }
        : existing,
    ),
  })
