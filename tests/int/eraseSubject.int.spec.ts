import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { find, remove, deleteMember } = vi.hoisted(() => ({
  find: vi.fn(),
  remove: vi.fn(),
  deleteMember: vi.fn(),
}))

vi.mock('../../src/payload.config', () => ({ default: {} }))
vi.mock('payload', () => ({ getPayload: async () => ({ find, delete: remove }) }))
vi.mock('@mailchimp/mailchimp_marketing', () => ({
  default: { setConfig: vi.fn(), lists: { deleteListMemberPermanent: deleteMember } },
}))

const argv = process.argv

const runScript = async (email?: string) => {
  process.argv = ['node', 'payload', ...(email ? [email] : [])]
  vi.resetModules()
  await import('../../scripts/erase-subject')
}

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.stubEnv('MAILCHIMP_API_KEY', 'key-us1')
  vi.stubEnv('MAILCHIMP_SERVER_PREFIX', 'us1')
  vi.stubEnv('MAILCHIMP_AUDIENCE_ID', 'audience')
  find.mockReset().mockResolvedValue({
    docs: [
      { id: 1, email: 'Ada_L@Example.com' },
      { id: 2, email: 'adaxl@example.com' },
    ],
  })
  remove.mockReset().mockResolvedValue({ docs: [], errors: [] })
  deleteMember.mockReset().mockResolvedValue({})
})

afterEach(() => {
  process.argv = argv
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('scripts/erase-subject.ts', () => {
  it('erases exact matches regardless of letter case when the file is run', async () => {
    vi.stubEnv('CONFIRM', '1')
    await runScript('ada_l@example.COM')

    expect(remove.mock.calls.map(([args]) => args)).toEqual([
      { collection: 'contact-submissions', where: { id: { in: [1] } } },
      { collection: 'volunteers', where: { id: { in: [1] } } },
    ])
    expect(deleteMember).toHaveBeenCalledOnce()
  })

  it('deletes nothing without CONFIRM=1', async () => {
    vi.stubEnv('CONFIRM', '')
    await runScript('ada_l@example.com')

    expect(find).toHaveBeenCalledTimes(2)
    expect(remove).not.toHaveBeenCalled()
    expect(deleteMember).not.toHaveBeenCalled()
  })

  it('fails when a record could not be deleted', async () => {
    vi.stubEnv('CONFIRM', '1')
    remove.mockResolvedValueOnce({ docs: [], errors: [{ id: 1, message: 'nope' }] })

    await expect(runScript('ada_l@example.com')).rejects.toThrow('were not deleted')
  })

  it('fails without a valid email address', async () => {
    await expect(runScript()).rejects.toThrow('Usage')
    await expect(runScript('ada')).rejects.toThrow('valid email')
    expect(find).not.toHaveBeenCalled()
  })
})
