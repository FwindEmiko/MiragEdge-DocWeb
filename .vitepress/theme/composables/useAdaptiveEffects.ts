// 自适应特效降级：在客户端测量「帧率健康度 / 长任务 / 交互延迟 / 静态低配信号」，
// 由 useEffectsToggle.applyAutoEffects 落地为 effects-disabled（不写 localStorage）。
//
// 目标设备：横屏老旧平板、老旧核显笔记本等「视口宽度 > 767 但渲染能力弱」的设备。
// 这类设备不受移动端竖屏默认关闭策略保护，需要实测渲染表现后自动降级。
//
// 测量设计：
// 1. 先读 sessionStorage 缓存：同一标签页会话内不重复探测（保底 60s 过期）。
// 2. 静态信号（isStaticLowEndDevice）已由 useEffectsToggle 在首帧前处理。
// 3. 水合稳定后（requestIdleCallback / 200ms 兜底），连续采样 rAF 帧间隔 ~0.8s，
//    同时监听 longtask 与 event-timing（交互延迟）。
// 4. 汇总成 verdict：明确「掉帧」或「主线程长任务过多」才判定 slow，避免误伤
//    正常设备（例如首帧抖动、单次 GC）。
//
// 原则：
// - 用户手动设置过开关（localStorage）→ 完全跳过，绝不覆盖用户选择
// - prefers-reduced-motion → 跳过（CSS 已关闭动画，组件也不挂载）
// - 只降级不自动升级：静态低配设备即使探针通过也不自动开启特效，
//   避免「开启后立刻卡顿再关闭」的来回振荡；用户可手动恢复
import { inBrowser } from 'vitepress'
import {
  applyAutoEffects,
  hasStoredEffectsPreference,
  isStaticLowEndDevice,
} from './useEffectsToggle'

const SESSION_KEY = 'miragedge-effects-auto'
const SESSION_TTL_MS = 60_000

/** rAF 采样参数：8 帧热身 + 40 帧有效样本，超时兜底 */
const WARMUP_FRAMES = 8
const SAMPLE_FRAMES = 40
const SAMPLE_TIMEOUT_MS = 1600

/** 交互延迟样本阈值：event-timing 中 duration 超过该值的输入事件记为一笔慢交互 */
const SLOW_INTERACTION_MS = 90

/** 交互期掉帧监测参数：滚动/触摸时短采样，捕捉「空闲时流畅、交互时掉帧」的设备 */
const WATCH_COOLDOWN_MS = 1200
const WATCH_WARMUP_FRAMES = 2
const WATCH_SAMPLE_FRAMES = 20
const WATCH_TIMEOUT_MS = 700

export interface FrameMetrics {
  /** 有效帧间隔样本数 */
  frames: number
  /** 中位帧间隔（ms） */
  medianFrameMs: number
  /** P90 帧间隔（ms） */
  p90FrameMs: number
  /** 掉帧比例：帧间隔 > 1.75 倍中位间隔 的样本占比 */
  droppedRatio: number
}

export interface InteractionMetrics {
  samples: number
  slowCount: number
  p90LatencyMs: number
}

export interface ProbeSignals {
  frame: FrameMetrics | null
  longTasks: number
  longTaskTotalMs: number
  interaction: InteractionMetrics
  staticLowEnd: boolean
  saveData: boolean
  viewportPixels: number
}

export interface ProbeVerdict {
  slow: boolean
  reasons: string[]
}

interface CacheEntry {
  t: number
  slow: boolean
}

/** 纯函数：根据汇总信号判定是否降级（便于单测） */
export function evaluatePerformanceSignals(s: ProbeSignals): ProbeVerdict {
  const reasons: string[] = []

  const frameSlow =
    s.frame !== null &&
    s.frame.frames >= 16 &&
    (s.frame.p90FrameMs >= 40 || s.frame.droppedRatio >= 0.2)

  const frameVerySlow =
    s.frame !== null &&
    s.frame.frames >= 16 &&
    (s.frame.p90FrameMs >= 48 || s.frame.droppedRatio >= 0.35)

  const longTaskHeavy = s.longTasks >= 3 && s.longTaskTotalMs >= 200
  const longTaskExtreme = s.longTasks >= 5 && s.longTaskTotalMs >= 400
  const interactionSlow =
    s.interaction.samples >= 3 && s.interaction.p90LatencyMs >= 150
  const interactionExtreme = s.interaction.slowCount >= 2

  if (frameSlow) {
    reasons.push('帧间隔 P90=' + s.frame!.p90FrameMs.toFixed(1) + 'ms')
  }
  if (longTaskHeavy) {
    reasons.push('长任务 ' + s.longTasks + ' 次/' + s.longTaskTotalMs.toFixed(0) + 'ms')
  }
  if (interactionSlow) {
    reasons.push('交互延迟 P90=' + s.interaction.p90LatencyMs.toFixed(0) + 'ms')
  }

  // 判定：动态信号为主；静态低配仅在同时出现动态掉帧时加权确认
  let slow = false
  if (frameVerySlow) {
    slow = true
  } else if (frameSlow && (longTaskHeavy || interactionSlow || s.staticLowEnd || s.saveData)) {
    slow = true
  } else if (longTaskExtreme || interactionExtreme) {
    slow = true
  } else if (
    frameSlow &&
    Number.isFinite(s.longTaskTotalMs) &&
    s.longTaskTotalMs >= 120 &&
    s.longTasks >= 2
  ) {
    // 掉帧 + 少量长任务的次强组合
    slow = true
  }

  if (slow && reasons.length === 0) {
    reasons.push('渲染性能不达标')
  }

  return { slow, reasons }
}

function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid]
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  )
  return sorted[index]
}

export function computeFrameMetrics(intervals: number[]): FrameMetrics {
  const samples = [...intervals]
  if (samples.length === 0) {
    return { frames: 0, medianFrameMs: 0, p90FrameMs: 0, droppedRatio: 0 }
  }

  const med = median(samples)
  const dropped = med > 0
    ? samples.filter((d) => d > med * 1.75).length / samples.length
    : 0

  return {
    frames: samples.length,
    medianFrameMs: med,
    p90FrameMs: percentile(samples, 90),
    droppedRatio: dropped,
  }
}

export function computeInteractionMetrics(latencies: number[]): InteractionMetrics {
  const samples = [...latencies].filter((v) => Number.isFinite(v))
  return {
    samples: samples.length,
    slowCount: samples.filter((v) => v >= SLOW_INTERACTION_MS).length,
    p90LatencyMs: percentile(samples, 90),
  }
}

/**
 * 纯函数：交互期间（滚动/触摸/滚轮）短采样是否判定为掉帧。
 * 阈值比首屏探针更严：要求样本足够且 P90 帧间隔明显超预算，
 * 避免正常设备在长文档布局重排时的一次性抖动被误伤。
 */
export function isInteractionJank(metrics: FrameMetrics): boolean {
  return (
    metrics.frames >= 12 &&
    (metrics.p90FrameMs >= 44 || metrics.droppedRatio >= 0.35)
  )
}

/** 采样 rAF 帧间隔：先热身若干帧，再收集有效样本，超时兜底 */
function sampleFrames(
  warmup: number,
  maxSamples: number,
  timeoutMs: number,
): Promise<FrameMetrics> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame !== 'function') {
      resolve({ frames: 0, medianFrameMs: 0, p90FrameMs: 0, droppedRatio: 0 })
      return
    }

    const intervals: number[] = []
    let rafId = 0
    let lastTimestamp = 0
    let frameCount = 0
    let timeoutId = 0

    const finish = () => {
      cancelAnimationFrame(rafId)
      clearTimeout(timeoutId)
      resolve(computeFrameMetrics(intervals))
    }

    const tick = (now: number) => {
      frameCount += 1
      if (frameCount === 1) {
        lastTimestamp = now
        rafId = requestAnimationFrame(tick)
        return
      }

      const delta = now - lastTimestamp
      lastTimestamp = now

      if (frameCount > warmup + 1 && delta > 0 && delta < 1000) {
        intervals.push(delta)
        if (intervals.length >= maxSamples) {
          finish()
          return
        }
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    timeoutId = window.setTimeout(finish, timeoutMs)
  })
}

/**
 * 会话缓存：避免 SPA 内多次挂载或同标签页刷新时重复探测。
 *
 * slow 记录**不过期**：已实测掉帧的设备下次打开仍直接降级，
 * 否则 60s 后重新探测会让它先全特效跑 ~2s（idle 400ms + 采样 1.6s）
 * 再被关掉，形成「已知慢设备周期性闪一下重特效」。
 * fast 记录保留 60s TTL：设备表现可能变化，且过期后会重新探测。
 * 铁律③不变：仍然只写 sessionStorage，不写 localStorage。
 */
function readCache(): CacheEntry | null {
  if (!inBrowser) return null
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CacheEntry
    if (typeof parsed?.t !== 'number' || typeof parsed?.slow !== 'boolean') return null
    if (!parsed.slow && Date.now() - parsed.t > SESSION_TTL_MS) {
      sessionStorage.removeItem(SESSION_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

function writeCache(slow: boolean) {
  if (!inBrowser) return
  try {
    const entry: CacheEntry = { t: Date.now(), slow }
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(entry))
  } catch {}
}

function readStaticSignals() {
  if (!inBrowser) {
    return { staticLowEnd: false, saveData: false, viewportPixels: 0 }
  }

  let saveData = false
  try {
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } }
    saveData = nav.connection?.saveData === true
  } catch {}

  const dpr = window.devicePixelRatio || 1
  return {
    staticLowEnd: isStaticLowEndDevice(),
    saveData,
    viewportPixels: window.innerWidth * window.innerHeight * dpr * dpr,
  }
}

/** 启动自适应降级探针。返回 cleanup（layout.vue onUnmounted 调用） */
export function initAdaptiveEffects(): () => void {
  if (!inBrowser) return () => {}

  // 用户已手动选择 → 不干预
  if (hasStoredEffectsPreference()) return () => {}

  // 系统级减少动态偏好 → CSS 已关闭动画，跳过
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}
  } catch {}

  // 会话缓存：命中 slow 则直接落地；命中 fast 则跳过首屏探针，
  // 但仍要启动交互期监测（空闲流畅、滚动掉帧的设备只有交互期才暴露问题）
  const cached = readCache()
  if (cached?.slow) {
    applyAutoEffects(false, '本会话渲染表现不达标（会话缓存）')
    return () => {}
  }
  const skipFirstPaintProbe = !!cached

  let disposed = false
  const longTasks: number[] = []
  const interactions: number[] = []
  let longTaskObserver: PerformanceObserver | null = null
  let eventObserver: PerformanceObserver | null = null
  let idleId = 0
  let stopInteractionWatch: (() => void) | null = null

  const disconnectObservers = () => {
    try {
      longTaskObserver?.disconnect()
      eventObserver?.disconnect()
    } catch {}
  }

  const cleanup = () => {
    disposed = true
    if (typeof cancelIdleCallback === 'function') cancelIdleCallback(idleId)
    disconnectObservers()
    stopInteractionWatch?.()
  }

  const tryObserveLongTasks = () => {
    if (typeof PerformanceObserver === 'undefined') return
    try {
      longTaskObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.duration >= 50) longTasks.push(entry.duration)
        }
      })
      longTaskObserver.observe({ type: 'longtask' })
    } catch {
      longTaskObserver = null
    }
  }

  const tryObserveInteractions = () => {
    if (typeof PerformanceObserver === 'undefined') return
    try {
      eventObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.duration > 0) interactions.push(entry.duration)
        }
      })
      // 不传 durationThreshold：浏览器默认阈值（约 100ms）即可，
      // 我们只关心真正拖慢交互的事件，且能规避 TS 版本对扩展字段的报错。
      // 不传 buffered：缓冲条目包含首屏水合 / chunk 解析期间的长任务与
      // 路由切换这类必然耗时的点击，会让正常设备被误判降级。
      eventObserver.observe({ type: 'event' })
    } catch {
      eventObserver = null
    }
  }

  /**
   * 交互期掉帧监测：首屏探针判定「不慢」后仍保持观察。
   * 华为平板这类设备空闲时可能满帧，但滚动/触摸时静态 blur + backdrop-filter
   * 会瞬间压垮 GPU。此时对交互事件做短采样，发现掉帧立即降级。
   * 触发条件用冷却时间节流，采样本身只读 rAF 时间戳，开销可忽略。
   */
  const startInteractionWatch = () => {
    let watching = true
    let sampling = false
    let lastSampleAt = 0

    const stop = () => {
      watching = false
      window.removeEventListener('scroll', onInteract)
      window.removeEventListener('touchmove', onInteract)
      window.removeEventListener('wheel', onInteract)
      stopInteractionWatch = null
    }

    const runSample = () => {
      if (disposed || !watching || sampling) return
      const now = Date.now()
      if (now - lastSampleAt < WATCH_COOLDOWN_MS) return

      // 用户手动偏好 / 特效已被关闭 → 监测失去意义，直接收工
      if (hasStoredEffectsPreference()) {
        stop()
        return
      }
      if (document.documentElement.classList.contains('effects-disabled')) {
        stop()
        return
      }

      sampling = true
      lastSampleAt = now
      void sampleFrames(WATCH_WARMUP_FRAMES, WATCH_SAMPLE_FRAMES, WATCH_TIMEOUT_MS).then((metrics) => {
        sampling = false
        if (disposed || !watching) return
        if (hasStoredEffectsPreference() ||
            document.documentElement.classList.contains('effects-disabled')) {
          stop()
          return
        }
        if (isInteractionJank(metrics)) {
          writeCache(true)
          applyAutoEffects(false, '滚动/触摸交互期间掉帧')
          stop()
        }
      })
    }

    const onInteract = () => {
      runSample()
    }

    window.addEventListener('scroll', onInteract, { passive: true })
    window.addEventListener('touchmove', onInteract, { passive: true })
    window.addEventListener('wheel', onInteract, { passive: true })
    stopInteractionWatch = stop
  }

  const run = async () => {
    if (disposed) return

    // 命中 fast 缓存：首屏探针已在 60s 内跑过且通过，不再重复采样，
    // 直接进入交互期掉帧监测（否则这 60s 内交互期监测完全不工作）
    if (skipFirstPaintProbe) {
      startInteractionWatch()
      return
    }

    tryObserveLongTasks()
    tryObserveInteractions()

    const frame = await sampleFrames(WARMUP_FRAMES, SAMPLE_FRAMES, SAMPLE_TIMEOUT_MS)
    if (disposed) return

    const staticSignals = readStaticSignals()
    const interactionMetrics = computeInteractionMetrics(interactions)
    const verdict = evaluatePerformanceSignals({
      frame,
      longTasks: longTasks.length,
      longTaskTotalMs: longTasks.reduce((sum, v) => sum + v, 0),
      interaction: interactionMetrics,
      ...staticSignals,
    })

    writeCache(verdict.slow)
    if (verdict.slow) {
      applyAutoEffects(false, verdict.reasons.join('、') || '渲染性能不达标')
      cleanup()
      return
    }

    // 探针通过：停止长任务/交互观察，转入交互期掉帧监测
    disconnectObservers()
    startInteractionWatch()
  }

  if (typeof requestIdleCallback === 'function') {
    idleId = requestIdleCallback(() => { void run() }, { timeout: 400 })
  } else {
    idleId = window.setTimeout(() => { void run() }, 200) as unknown as number
  }

  return cleanup
}
