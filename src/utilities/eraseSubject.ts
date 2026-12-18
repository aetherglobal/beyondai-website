import mailchimp from '@mailchimp/mailchimp_marketing'
import crypto from 'crypto'
import type { Payload } from 'payload'

const COLLECTIONS = ['contact-submissions', 'volunteers'] as const

type Options = { email: string; dryRun: boolean; log: (line: string) => void }

async function eraseFromMailchimp({ email, dryRun }: Options): Promise<string> {
  const apiKey = process.env.MAILCHIMP_API_KEY
  const serverPrefix = process.env.MAILCHIMP_SERVER_PREFIX
  const audienceId = process.env.MAILCHIMP_AUDIENCE_ID

  if (!apiKey || !serverPrefix || !audienceId) {
    return 'Mailchimp: skipped (not configured)'
  }

  if (dryRun) return `Mailchimp: would permanently delete ${email}`

  mailchimp.setConfig({ apiKey, server: serverPrefix })

  const hash = crypto.createHash('md5').update(email).digest('hex')

  try {
    await mailchimp.lists.deleteListMemberPermanent(audienceId, hash)
    return `Mailchimp: permanently deleted ${email}`
  } catch (error) {
    const status = (error as { status?: number })?.status
    if (status === 404) return 'Mailchimp: no subscriber found'
    throw error
  }
}

export async function eraseSubject(payload: Payload, options: Options): Promise<void> {
  const email = options.email.trim().toLowerCase()
  const { dryRun, log } = options

  if (!/^[^\s@]+@[^\s@]+$/.test(email)) throw new Error('A valid email address is required')

  for (const collection of COLLECTIONS) {
    const { docs } = await payload.find({
      collection,
      where: { email: { like: email } },
      limit: 0,
      pagination: false,
      depth: 0,
    })
    const ids = docs.filter((doc) => doc.email.trim().toLowerCase() === email).map(({ id }) => id)

    if (ids.length === 0) {
      log(`${collection}: no records`)
      continue
    }

    if (dryRun) {
      log(`${collection}: would delete ${ids.length} record(s)`)
      continue
    }

    const { errors } = await payload.delete({ collection, where: { id: { in: ids } } })
    if (errors.length > 0) {
      throw new Error(`${collection}: ${errors.length} of ${ids.length} record(s) were not deleted`)
    }
    log(`${collection}: deleted ${ids.length} record(s)`)
  }

  log(await eraseFromMailchimp({ email, dryRun, log }))
}
