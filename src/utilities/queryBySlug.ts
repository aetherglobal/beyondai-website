import 'server-only'

import configPromise from '@payload-config'
import { draftMode, headers } from 'next/headers'
import { getPayload, type DataFromCollectionSlug } from 'payload'
import { cache } from 'react'

type RoutedCollection = 'pages' | 'posts' | 'events'

export const queryBySlug = cache(
  async <T extends RoutedCollection>(
    collection: T,
    slug: string,
    depth?: number,
  ): Promise<DataFromCollectionSlug<T> | null> => {
    const { isEnabled } = await draftMode()
    const payload = await getPayload({ config: configPromise })
    const user = isEnabled ? (await payload.auth({ headers: await headers() })).user : null

    const { docs } = await payload.find({
      collection,
      depth,
      draft: Boolean(user),
      limit: 1,
      overrideAccess: false,
      pagination: false,
      user,
      where: { slug: { equals: slug } },
    })

    return (docs[0] as DataFromCollectionSlug<T> | undefined) ?? null
  },
)

export const decodeSlug = (slug: string): string | null => {
  try {
    return decodeURIComponent(slug)
  } catch {
    return null
  }
}
