import { afterEach, describe, expect, it, vi } from 'vitest'

import { notifySubmission } from '@/utilities/notifySubmission'
import { describeError } from '@/utilities/submissionGuard'

afterEach(() => vi.unstubAllEnvs())

describe('submission logging', () => {
  it('describes a database error without its query parameters', () => {
    const error = new Error('Failed query: insert … params: Ada,ada@example.com', {
      cause: Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' }),
    })

    expect(describeError(error)).toBe('Error (ETIMEDOUT)')
    expect(describeError('Ada')).toBe('Unknown error')
  })

  it.each(['', 'smtp.example.com'])('keeps the submitter out of the logs (SMTP_HOST=%j)', async (host) => {
    vi.stubEnv('SMTP_HOST', host)
    const logger = { warn: vi.fn(), error: vi.fn() }
    const sendEmail = vi.fn().mockRejectedValue(new Error('connection refused'))

    await notifySubmission({ logger, sendEmail } as never, {
      subject: 'New contact message from Ada',
      lines: ['Name: Ada'],
    })

    const logged = [...logger.warn.mock.calls, ...logger.error.mock.calls]
    expect(logged).toHaveLength(1)
    expect(JSON.stringify(logged)).not.toContain('Ada')
  })
})
