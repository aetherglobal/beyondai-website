import { afterEach, describe, expect, it, vi } from 'vitest'

const CDN = 'https://cdn.example.com'

const loadAdminThumbnail = async () => {
  vi.resetModules()
  vi.stubEnv('S3_PUBLIC_URL', CDN)
  const { Media } = await import('@/collections/Media')
  const upload = Media.upload
  if (typeof upload !== 'object' || typeof upload.adminThumbnail !== 'function') {
    throw new Error('adminThumbnail is not a function')
  }
  return upload.adminThumbnail
}

describe('media adminThumbnail', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('includes the object key folder of newer uploads', async () => {
    const adminThumbnail = await loadAdminThumbnail()
    const doc = {
      _objectKey: 'key-1',
      filename: 'a.jpg',
      sizes: { thumbnail: { filename: 'a-300x200.jpg' } },
    }

    expect(adminThumbnail({ doc })).toBe(`${CDN}/key-1/a-300x200.jpg`)
    expect(adminThumbnail({ doc: { ...doc, prefix: 'p' } })).toBe(`${CDN}/p/key-1/a-300x200.jpg`)
  })

  it('keeps the flat path of older uploads and falls back to the original', async () => {
    const adminThumbnail = await loadAdminThumbnail()

    expect(adminThumbnail({ doc: { _objectKey: null, filename: 'a.jpg', sizes: {} } })).toBe(
      `${CDN}/a.jpg`,
    )
    expect(adminThumbnail({ doc: {} })).toBeNull()
  })

  it('always loads the object key so list views can build the URL', async () => {
    vi.resetModules()
    const { Media } = await import('@/collections/Media')

    expect(Media.forceSelect).toMatchObject({ _objectKey: true })
  })
})
