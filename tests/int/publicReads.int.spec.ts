import { beforeEach, describe, expect, it, vi } from 'vitest'

const { auth, find, findGlobal, draft, cacheTags } = vi.hoisted(() => ({
  auth: vi.fn(),
  find: vi.fn(),
  findGlobal: vi.fn(),
  draft: { isEnabled: false },
  cacheTags: [] as string[][],
}))

vi.mock('server-only', () => ({}))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({ getPayload: async () => ({ auth, find, findGlobal }) }))
vi.mock('next/headers', () => ({
  draftMode: async () => draft,
  headers: async () => new Headers({ cookie: 'payload-token=x' }),
}))
vi.mock('next/cache', () => ({
  unstable_cache: (fn: () => unknown, _key: string[], { tags }: { tags: string[] }) => {
    cacheTags.push(tags)
    return fn
  },
}))

import { getGalleryImages } from '@/blocks/_data/cached-queries'
import { getCachedGlobal } from '@/utilities/getGlobals'
import { getCachedRedirects } from '@/utilities/getRedirects'
import { queryBySlug } from '@/utilities/queryBySlug'

beforeEach(() => {
  auth.mockReset().mockResolvedValue({ user: null })
  find.mockReset().mockResolvedValue({ docs: [] })
  findGlobal.mockReset().mockResolvedValue({})
  draft.isEnabled = false
  cacheTags.length = 0
})

describe('queryBySlug', () => {
  it('reads published content anonymously outside draft mode', async () => {
    await queryBySlug('posts', 'public')

    expect(auth).not.toHaveBeenCalled()
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({ draft: false, overrideAccess: false, user: null }),
    )
  })

  it('ignores a draft cookie that is not backed by a signed-in user', async () => {
    draft.isEnabled = true
    await queryBySlug('posts', 'stale-cookie')

    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({ draft: false, overrideAccess: false, user: null }),
    )
  })

  it('serves drafts to a signed-in user with their own access', async () => {
    const user = { id: 1 }
    draft.isEnabled = true
    auth.mockResolvedValue({ user })
    await queryBySlug('posts', 'preview')

    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({ draft: true, overrideAccess: false, user }),
    )
  })
})

describe('cached public reads', () => {
  it('applies access control to globals and refreshes when linked content changes', async () => {
    await getCachedGlobal('header', 1)

    expect(findGlobal).toHaveBeenCalledWith(expect.objectContaining({ overrideAccess: false }))
    expect(cacheTags).toEqual([['global_header', 'pages', 'posts', 'events']])
  })

  it('applies access control to redirects and refreshes when linked content changes', async () => {
    await getCachedRedirects()

    expect(find).toHaveBeenCalledWith(expect.objectContaining({ overrideAccess: false }))
    expect(cacheTags).toEqual([['redirects', 'pages', 'posts', 'events']])
  })

  it('applies access control to the gallery and refreshes when events change', async () => {
    await getGalleryImages()

    expect(find).toHaveBeenCalledWith(expect.objectContaining({ overrideAccess: false }))
    expect(cacheTags).toEqual([['gallery-images', 'events']])
  })
})
