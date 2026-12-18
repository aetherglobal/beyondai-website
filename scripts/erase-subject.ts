import { getPayload } from 'payload'

import config from '../src/payload.config'
import { eraseSubject } from '../src/utilities/eraseSubject'

const email = process.argv[2]

if (!email) {
  throw new Error('Usage: [CONFIRM=1] bun payload run scripts/erase-subject.ts <email>')
}

const dryRun = process.env.CONFIRM !== '1'

console.log(
  dryRun
    ? `DRY RUN for ${email} — nothing will be deleted. Re-run with CONFIRM=1 to erase.`
    : `Erasing ${email}`,
)

await eraseSubject(await getPayload({ config }), { email, dryRun, log: console.log })
