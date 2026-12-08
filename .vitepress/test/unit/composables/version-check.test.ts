import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'

// 版本检测的防重入语义：只按目标版本号防重会在边缘缓存未刷新时永久拦住，
// 用户卡在旧 HTML 直至关标签页。改为按 (from → to) 组合记录 + 冷却后有限次重试。
const { shouldReload } = await import('../../../theme/composables/useVersionCheck')

const KEY = 'miragedge-version-reloaded'
const RETRY_DELAY = 10 * 60 * 1000

describe('useVersionCheck: shouldReload 冷却与次数上限', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('无记录时放行', () => {
    expect(shouldReload('old', 'new')).toBe(true)
  })

  it('同一 (from → to) 组合在冷却期内拦截', () => {
    sessionStorage.setItem(
      KEY,
      JSON.stringify({ from: 'old', to: 'new', attempts: 1, t: Date.now() })
    )
    expect(shouldReload('old', 'new')).toBe(false)
  })

  it('同一组合冷却后允许重试，达到上限后永久拦截', () => {
    vi.useFakeTimers()
    const base = new Date('2026-12-08T00:00:00Z').getTime()
    vi.setSystemTime(base)
    sessionStorage.setItem(
      KEY,
      JSON.stringify({ from: 'old', to: 'new', attempts: 1, t: base })
    )

    // 冷却未满：仍拦截
    vi.setSystemTime(base + RETRY_DELAY - 1000)
    expect(shouldReload('old', 'new')).toBe(false)

    // 冷却已满且未达上限：放行
    vi.setSystemTime(base + RETRY_DELAY)
    expect(shouldReload('old', 'new')).toBe(true)

    // 达到上限：永久拦截，不再重试
    sessionStorage.setItem(
      KEY,
      JSON.stringify({ from: 'old', to: 'new', attempts: 2, t: base })
    )
    vi.setSystemTime(base + RETRY_DELAY * 100)
    expect(shouldReload('old', 'new')).toBe(false)
  })

  it('组合变化后放行（升级到了更新的版本）', () => {
    sessionStorage.setItem(
      KEY,
      JSON.stringify({ from: 'old', to: 'new', attempts: 2, t: Date.now() })
    )
    expect(shouldReload('old', 'newer')).toBe(true)
    expect(shouldReload('new', 'newer')).toBe(true)
  })

  it('记录损坏时按无记录处理，不抛错', () => {
    sessionStorage.setItem(KEY, 'not-json')
    expect(shouldReload('old', 'new')).toBe(true)
    sessionStorage.setItem(KEY, JSON.stringify({ from: 'old' }))
    expect(shouldReload('old', 'new')).toBe(true)
  })
})
