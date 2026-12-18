import type { Config } from 'src/payload-types'

import configPromise from '@payload-config'
import { type DataFromGlobalSlug, getPayload } from 'payload'
import { unstable_cache } from 'next/cache'

import { CACHE_TTL_SECONDS, LINKABLE_TAGS } from '@/blocks/_data/cached-queries'

type Global = keyof Config['globals']

async function getGlobal<T extends Global>(slug: T, depth = 0): Promise<DataFromGlobalSlug<T>> {
  const payload = await getPayload({ config: configPromise })

  const global = await payload.findGlobal({
    slug,
    depth,
    overrideAccess: false,
  })

  return global
}

export const getCachedGlobal = <T extends Global>(slug: T, depth = 0): Promise<DataFromGlobalSlug<T>> =>
  unstable_cache(async () => getGlobal<T>(slug, depth), [slug, String(depth)], {
    tags: [`global_${slug}`, ...LINKABLE_TAGS],
    revalidate: CACHE_TTL_SECONDS,
  })()
