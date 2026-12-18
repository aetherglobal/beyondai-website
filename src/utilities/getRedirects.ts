import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { unstable_cache } from 'next/cache'

import { CACHE_TTL_SECONDS, LINKABLE_TAGS } from '@/blocks/_data/cached-queries'

export async function getRedirects(depth = 1) {
  const payload = await getPayload({ config: configPromise })

  const { docs: redirects } = await payload.find({
    collection: 'redirects',
    depth,
    limit: 0,
    overrideAccess: false,
    pagination: false,
  })

  return redirects
}

export const getCachedRedirects = () =>
  unstable_cache(async () => getRedirects(), ['redirects'], {
    tags: ['redirects', ...LINKABLE_TAGS],
    revalidate: CACHE_TTL_SECONDS,
  })()
