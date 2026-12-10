import { describe, it, expect, beforeEach } from 'vitest'

// 分组注册表是模块级单例：同组内出现多张 src 相同的图片时，
// 旧实现按 src 去重会让它们互相覆盖 originEl、互相误删，
// 这里锁定「同 src 各自成条、卸载互不影响」的行为。
const { registerToGroup, unregisterFromGroup, useLightbox } = await import(
  '../../../theme/composables/useLightbox'
)

describe('useLightbox: 同组同 src 图片', () => {
  const group = 'unit-test-group'
  const src = '/images/same.webp'

  beforeEach(() => {
    unregisterFromGroup(group, src, 'a')
    unregisterFromGroup(group, src, 'b')
  })

  it('同组两张同 src 图片各自成条', () => {
    const elA = {} as HTMLElement
    const elB = {} as HTMLElement

    const idxA = registerToGroup(group, { src, alt: 'A', caption: 'A', originEl: elA, key: 'a' })
    const idxB = registerToGroup(group, { src, alt: 'B', caption: 'B', originEl: elB, key: 'b' })

    expect(idxA).toBe(0)
    expect(idxB).toBe(1)

    // open 时应能按 key 定位到被点击的那一张，而不是恒为第一张
    const { state, open } = useLightbox()
    open({ src, alt: 'B', caption: 'B', originEl: elB, key: 'b' }, group)
    expect(state.items).toHaveLength(2)
    expect(state.index).toBe(1)
    expect(state.items[1].alt).toBe('B')
    expect(state.originEl).toBe(elB)
    open({ src, alt: 'A', caption: 'A', originEl: elA, key: 'a' }, group)
    expect(state.index).toBe(0)
    expect(state.originEl).toBe(elA)
    open({ src, alt: 'A', caption: 'A', originEl: elA, key: 'a' }, undefined)
  })

  it('卸载其中一张不影响另一张', () => {
    const elA = {} as HTMLElement
    const elB = {} as HTMLElement

    registerToGroup(group, { src, alt: 'A', caption: 'A', originEl: elA, key: 'a' })
    registerToGroup(group, { src, alt: 'B', caption: 'B', originEl: elB, key: 'b' })

    unregisterFromGroup(group, src, 'a')

    const { state, open } = useLightbox()
    open({ src, alt: 'B', caption: 'B', originEl: elB, key: 'b' }, group)
    expect(state.items).toHaveLength(1)
    expect(state.items[0].alt).toBe('B')
    expect(state.index).toBe(0)
    open({ src, alt: 'B', caption: 'B', originEl: elB, key: 'b' }, undefined)
  })

  it('未提供 key 时回退到按 src 去重（兼容旧调用方）', () => {
    const elA = {} as HTMLElement
    const elB = {} as HTMLElement

    const first = registerToGroup(group, { src, alt: 'A', caption: 'A', originEl: elA })
    const second = registerToGroup(group, { src, alt: 'B', caption: 'B', originEl: elB })

    // 无 key 时按 src 归并为同一条，后者覆盖前者
    expect(first).toBe(second)

    const { state, open } = useLightbox()
    open({ src, alt: 'B', caption: 'B', originEl: elB }, group)
    expect(state.items).toHaveLength(1)
    expect(state.items[0].alt).toBe('B')
    expect(state.index).toBe(0)

    // 按 src 注销即清空该组
    unregisterFromGroup(group, src)
    open({ src, alt: 'B', caption: 'B', originEl: elB }, group)
    // 组已空时 open 回退为单条（既有设计）
    expect(state.items).toHaveLength(1)
    expect(state.items[0].alt).toBe('B')
  })
})
