import { afterEach, describe, expect, it, vi } from 'vitest'
import { markNewsSeen, newsUnseen } from '@/lib/whatsNew'

afterEach(() => vi.unstubAllGlobals())

function stubStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) })
}

describe('release notes', () => {
  it('show once per device', () => {
    stubStorage()
    expect(newsUnseen()).toBe(true)
    markNewsSeen()
    expect(newsUnseen()).toBe(false)
  })

  it('show again for a later release', () => {
    stubStorage({ 'belaude:whats-new': '1' })
    expect(newsUnseen()).toBe(true)
  })

  it('stay hidden when storage is blocked, instead of returning on every visit', () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
    expect(newsUnseen()).toBe(false)
    expect(markNewsSeen).not.toThrow()
  })
})
