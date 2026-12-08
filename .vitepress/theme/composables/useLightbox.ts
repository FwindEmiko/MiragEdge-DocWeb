// .vitepress/theme/composables/useLightbox.ts
// 图片查看器（Lightbox）全局状态管理
// 单例模式：整个应用共享同一份响应式状态，避免多实例内存泄漏

import { reactive, markRaw } from 'vue'

export interface LightboxItem {
  /** 大图地址（通常为原图或 zoomSrc） */
  src: string
  /** 替代文本 */
  alt: string
  /** 标题（展示在底部） */
  caption: string
  /** 触发元素的原始 DOM 节点（用于 FLIP 入场动画） */
  originEl?: HTMLElement | null
  /**
   * 分组内唯一标识。同一 group 下出现多张 src 相同的图片时，
   * 仅靠 src 去重会让它们互相覆盖、互相误删；注册方提供稳定 key 后
   * 每个实例独立成条。缺省时回退到 src（兼容未传 key 的调用方）。
   */
  key?: string
}

/** 分组条目匹配键：优先用注册方提供的 key，否则回退到 src */
function itemKey(item: LightboxItem): string {
  return item.key || item.src
}

export interface LightboxConfig {
  /** 最大缩放倍数 */
  maxZoom: number
  /** 是否启用双击缩放 */
  dblClickZoom: boolean
  /** 是否启用滚轮缩放 */
  wheelZoom: boolean
  /** 背景色 */
  background: string
  /** 背景模糊度（px） */
  blur: number
  /** 移动端下拉关闭阈值（px） */
  gapThreshold: number
}

/** 默认全局配置 */
const defaultConfig: LightboxConfig = {
  maxZoom: 4,
  dblClickZoom: true,
  wheelZoom: true,
  background: 'rgba(0, 0, 0, 0.92)',
  blur: 16,
  gapThreshold: 100,
}

/** 全局单例状态（模块级，整个应用共享） */
const state = reactive({
  /** 是否打开 */
  open: false,
  /** 打开信号：每次 open() 递增，用于可靠触发 watch（即使 state.open 已为 true） */
  openId: 0,
  /** 当前组图片列表 */
  items: [] as LightboxItem[],
  /** 当前索引 */
  index: 0,
  /** 当前打开的分组名（用于切换时回查注册表拿最新 originEl） */
  group: null as string | null,
  /** 触发元素（markRaw 避免 Vue 跟踪 DOM 节点） */
  originEl: null as HTMLElement | null,
  /** 配置 */
  config: { ...defaultConfig } as LightboxConfig,
})

/** 分组注册表：key 为组名，value 为该组的图片列表（顺序加入） */
const groupRegistry = new Map<string, LightboxItem[]>()

/**
 * 注册某个图片到分组（用于同组切换）
 * @returns 该图片在分组中的索引
 */
export function registerToGroup(group: string, item: LightboxItem): number {
  if (!group) return -1
  let list = groupRegistry.get(group)
  if (!list) {
    list = []
    groupRegistry.set(group, list)
  }
  // 按 key 去重，避免同一实例重复注册；同 src 的不同实例各自成条
  const existing = list.findIndex((it) => itemKey(it) === itemKey(item))
  if (existing >= 0) {
    // 更新已有项（originEl 等 DOM 引用可能变化）
    list[existing] = { ...list[existing], ...item }
    return existing
  }
  list.push(item)
  return list.length - 1
}

/**
 * 从分组中移除某个图片（组件卸载时调用）
 * @param key 注册时使用的 key；缺省时回退到按 src 匹配
 */
export function unregisterFromGroup(group: string, src: string, key?: string): void {
  if (!group) return
  const list = groupRegistry.get(group)
  if (!list) return
  const target = key || src
  const idx = list.findIndex((it) => itemKey(it) === target)
  if (idx >= 0) list.splice(idx, 1)
  if (list.length === 0) groupRegistry.delete(group)
}

/**
 * 更新全局配置（与默认配置合并）
 */
export function setLightboxConfig(partial: Partial<LightboxConfig>): void {
  Object.assign(state.config, partial)
}

/**
 * 打开查看器
 * @param item 当前图片信息
 * @param group 可选分组名（若提供则使用注册表中的同组列表）
 */
function open(item: LightboxItem, group?: string): void {
  // 取消任何待执行的 close 清空操作
  // 否则旧 close 的 setTimeout 会清空新打开的 items，导致 currentSrc 变空 → 加载失败
  if (closeTimer !== null) {
    clearTimeout(closeTimer)
    closeTimer = null
  }

  let items: LightboxItem[] = [item]
  let index = 0

  if (group) {
    const list = groupRegistry.get(group)
    if (list && list.length > 0) {
      items = list.map((it) => ({ ...it }))
      const idx = list.findIndex((it) => itemKey(it) === itemKey(item))
      index = idx >= 0 ? idx : 0
    }
  }

  state.items = items
  state.index = index
  state.group = group || null
  // markRaw 避免 Vue 把 DOM 节点变成响应式代理（会导致性能问题）；
  // markRaw(null) 会抛 TypeError（Object.hasOwn(null)），故必须先判空
  state.originEl = item.originEl ? (markRaw(item.originEl) as HTMLElement) : null
  state.open = true
  state.openId++ // 递增打开信号，触发 ImageLightbox 的 watch
}

/** close 延迟清空的 timer（用于 open 时取消，避免竞态） */
let closeTimer: number | null = null

/** 关闭查看器 */
function close(): void {
  state.open = false
  if (closeTimer !== null) clearTimeout(closeTimer)
  closeTimer = window.setTimeout(() => {
    // 双重保险：如果在退场动画期间被重新打开，不要清空数据
    if (state.open) {
      closeTimer = null
      return
    }
    state.items = []
    state.index = 0
    state.originEl = null
    state.group = null
    closeTimer = null
  }, 340)
}

/**
 * 同步当前项的 originEl：优先回查注册表拿最新 DOM 引用。
 * open() 时 items 是注册表的浅拷贝，同页内图片重新注册后拷贝里的
 * originEl 会过期，用它做 FLIP 会指向已离树的节点。
 */
function syncOriginEl(): void {
  const item = state.items[state.index]
  if (!item) {
    state.originEl = null
    return
  }
  let originEl = item.originEl || null
  if (state.group) {
    const fresh = groupRegistry.get(state.group)?.find((it) => itemKey(it) === itemKey(item))
    if (fresh?.originEl) originEl = fresh.originEl
  }
  state.originEl = originEl ? (markRaw(originEl) as HTMLElement) : null
}

/** 下一张 */
function next(): void {
  if (state.items.length === 0) return
  state.index = (state.index + 1) % state.items.length
  syncOriginEl()
}

/** 上一张 */
function prev(): void {
  if (state.items.length === 0) return
  state.index = (state.index - 1 + state.items.length) % state.items.length
  syncOriginEl()
}

/** 跳转到指定索引 */
function goto(idx: number): void {
  if (idx < 0 || idx >= state.items.length) return
  state.index = idx
  syncOriginEl()
}

export function useLightbox() {
  return {
    state,
    config: state.config,
    open,
    close,
    next,
    prev,
    goto,
  }
}
