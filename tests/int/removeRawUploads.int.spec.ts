import type { Config } from 'payload'

import { describe, expect, it, vi } from 'vitest'

import { removeRawUploads } from '@/plugins/removeRawUploads'

const mockDelete = () => vi.fn<(key: string) => Promise<unknown>>().mockResolvedValue(undefined)

const run = async ({
  context = {},
  deleteObject = mockDelete(),
  doc,
  file,
}: {
  context?: Record<string, unknown>
  deleteObject?: ReturnType<typeof mockDelete>
  doc: Record<string, unknown>
  file?: Record<string, unknown>
}) => {
  const config = (await removeRawUploads({ collection: 'media', deleteObject })({
    collections: [{ slug: 'media', fields: [] }],
  } as unknown as Config)) as Config
  const hooks = config.collections?.[0].hooks
  const error = vi.fn()
  const req = { context, file, payload: { logger: { error } } }

  await hooks?.beforeOperation?.[0]({ args: {}, req } as never)
  req.file = undefined
  const result = await hooks?.afterChange?.[0]({ doc, req } as never)

  return { deleteObject, error, result }
}

const clientFile = (name: string, prefix?: string) => ({
  clientUploadContext: { _objectKey: 'key-1', prefix },
  name,
})

describe('removeRawUploads', () => {
  it('deletes the raw upload when the saved file has another name', async () => {
    const { deleteObject } = await run({
      doc: { filename: 'a.jpg', sizes: { small: { filename: 'a-600x400.jpg' } } },
      file: clientFile('a.jpeg'),
    })
    expect(deleteObject.mock.calls).toEqual([['key-1/a.jpeg']])
  })

  it('includes the prefix in the deleted key', async () => {
    const { deleteObject } = await run({
      doc: { filename: 'a.jpg' },
      file: clientFile('a.jpeg', 'p'),
    })
    expect(deleteObject).toHaveBeenCalledWith('p/key-1/a.jpeg')
  })

  it('never deletes a file the document or its sizes use', async () => {
    const original = await run({ doc: { filename: 'a.jpg' }, file: clientFile('a.jpg') })
    const size = await run({
      doc: { filename: 'b.jpg', sizes: { small: { filename: 'a.jpg' }, large: null } },
      file: clientFile('a.jpg'),
    })
    expect(original.deleteObject).not.toHaveBeenCalled()
    expect(size.deleteObject).not.toHaveBeenCalled()
  })

  it('ignores server uploads, edits without a file and internal updates', async () => {
    const doc = { filename: 'a.jpg' }
    const server = await run({ doc, file: { name: 'a.jpeg' } })
    const edit = await run({ doc })
    const internal = await run({
      context: { skipCloudStorage: true },
      doc,
      file: clientFile('a.jpeg'),
    })
    for (const { deleteObject } of [server, edit, internal]) {
      expect(deleteObject).not.toHaveBeenCalled()
    }
  })

  it('logs a failed delete without failing the upload', async () => {
    const doc = { filename: 'a.jpg' }
    const { error, result } = await run({
      deleteObject: mockDelete().mockRejectedValue(new Error('denied')),
      doc,
      file: clientFile('a.jpeg'),
    })
    expect(result).toBe(doc)
    expect(error).toHaveBeenCalledWith(expect.objectContaining({ key: 'key-1/a.jpeg' }))
  })
})
