// .vitepress/theme/index.ts
// 自定义主题入口文件

import { h, onMounted, onBeforeUnmount, nextTick } from 'vue'
import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import SmartImage from './components/vue/SmartImage.vue'
import ImageLightbox from './components/vue/ImageLightbox.vue'
import ChristmasTree from './components/vue/ChristmasTree.vue'
import FeatureCard from './components/vue/FeatureCard.vue'
import ChangelogFromMd from './components/vue/ChangelogFromMd.vue'
import MapIcon from './components/vue/MapIcon.vue'
import EnchantmentList from './components/vue/EnchantmentList.vue'
import EnchantmentIdTable from './components/vue/EnchantmentIdTable.vue'
import McItem from './components/vue/McItem.vue'
import CraftingTable from './components/vue/CraftingTable.vue'
import DataTable from './components/vue/DataTable.vue'
import Furnace from './components/vue/Furnace.vue'
import FoodStats from './components/vue/FoodStats.vue'
import FoodEntry from './components/vue/FoodEntry.vue'
import TodoList from './components/vue/TodoList.vue'
import CommandPanel from './components/vue/CommandPanel.vue'
import CommandEntry from './components/vue/CommandEntry.vue'
import QQGroupCard from './components/vue/QQGroupCard.vue'
import SkillBrowser from './components/vue/SkillBrowser.vue'
import TreeNode from './components/vue/TreeNode.vue'
import VillagerTradeNav from './components/vue/VillagerTradeNav.vue'
import TradeSearch from './components/vue/TradeSearch.vue'
import LegalHero from './components/vue/LegalHero.vue'
import LegalDocGrid from './components/vue/LegalDocGrid.vue'
import LegalEndnote from './components/vue/LegalEndnote.vue'
import './css/custom.css'

// 导入所有样式文件
import './css/base/colors.css'
// 连续曲率圆角（squircle）：必须早于各组件的 border-radius 规则导入，
// 后续组件的 corner-shape 覆盖以本文件的 OPT-OUT 名单为准
import './css/base/radius.css'
import './css/layout/hero.css'
import GithubRepoActivity from './components/vue/GithubRepoActivity.vue'
import './css/components/animation.css'
import './css/components/button.css'
import './css/components/feature.css'
import './css/components/atmosphere.css'
import './css/components/search.css'
import './css/components/lightbox.css'
import './css/components/mermaid-viewer.css'
import './css/layout/blur.css'
import './css/base/overrides.css'
import './style/dark.css'
import './css/icons.css'
import './css/datapack/datapack-guide.css'
import './css/legal/legal.css'

// 导入第三方库和组件
import { inBrowser, withBase } from "vitepress"
import LayoutComponent from './components/vue/layout.vue'
import Contributors from './components/vue/Contributors.vue'
import EnchantmentCalculator from './components/vue/EnchantmentCalculator.vue'

import { init3DTiltEffect } from './components/js/feature.js'

// 导入导航/侧边栏图标增强
import { initNavIcons } from './components/js/nav-icons.js'

// 导入自定义通知脚本
import { showAestheticNotice, showConsoleLogo } from './components/js/notice.js'

// ESA 边端缓存适配：版本检测自动刷新 + chunk 加载失败兜底
import { initVersionCheck, checkVersionOnRouteChange } from './composables/useVersionCheck'

// 图片查看器全局配置
import { setLightboxConfig, useLightbox } from './composables/useLightbox'
import { initMermaidViewers } from './components/js/mermaid-viewer'

export default {
  extends: DefaultTheme,

  Layout: () => {
    return h(LayoutComponent)
  },

  enhanceApp({ app, router, siteData }) {
    // 注册全局组件
    app.component("LayoutComponent", LayoutComponent)
    app.component('Contributors', Contributors)
    app.component('EnchantmentCalculator', EnchantmentCalculator)
    app.component('SmartImage', SmartImage)
    app.component('ImageLightbox', ImageLightbox)
    app.component('ChristmasTree', ChristmasTree)
    app.component('FeatureCard', FeatureCard)
    app.component('ChangelogFromMd', ChangelogFromMd)
    app.component('MapIcon', MapIcon)
    app.component('EnchantmentList', EnchantmentList)
    app.component('EnchantmentIdTable', EnchantmentIdTable)
    app.component('McItem', McItem)
    app.component('CraftingTable', CraftingTable)
    app.component('DataTable', DataTable)
    app.component('Furnace', Furnace)
    app.component('FoodStats', FoodStats)
    app.component('FoodEntry', FoodEntry)
    app.component('GithubRepoActivity', GithubRepoActivity)
    app.component('TodoList', TodoList)
    app.component('CommandPanel', CommandPanel)
    app.component('CommandEntry', CommandEntry)
    app.component('QQGroupCard', QQGroupCard)
    app.component('SkillBrowser', SkillBrowser)
    app.component('TreeNode', TreeNode)
    app.component('VillagerTradeNav', VillagerTradeNav)
    app.component('TradeSearch', TradeSearch)
    app.component('LegalHero', LegalHero)
    app.component('LegalDocGrid', LegalDocGrid)
    app.component('LegalEndnote', LegalEndnote)

    // 注入图片查看器全局配置（可在子组件中通过 inject('lightboxConfig') 覆盖）
    setLightboxConfig({
      maxZoom: 4,
      dblClickZoom: true,
      wheelZoom: true,
      background: 'rgba(0, 0, 0, 0.92)',
      blur: 16,
      gapThreshold: 100,
    })

    // 仅在浏览器环境下执行
    if (inBrowser) {
      // 搜索框旧位置：路由变化前记录，用于 FLIP 动画
      let lastSearchLeft: number | null = null
      let lastSearchAt = 0
      // 记录超过该时长的旧位置视为陈旧（导航被取消/中断），不再用于 FLIP
      const SEARCH_LEFT_STALE_MS = 3000

      // onBeforeRouteChange：路由变化前触发，此时 DOM 还是旧布局
      // 注意：VitePress 钩子是 onBeforeRouteChange（无 d），不是 onBeforeRouteChanged
      router.onBeforeRouteChange = () => {
        const navSearch = document.querySelector('.VPNavBarSearch') as HTMLElement | null
        if (navSearch) {
          // 上一次 FLIP 的 transform 可能还在生效（320ms 后才清理），
          // 直接量会读到被位移过的坐标，导致连续导航时 dx 算错、搜索框错位。
          navSearch.style.transition = 'none'
          navSearch.style.transform = ''
          void navSearch.offsetWidth
          lastSearchLeft = navSearch.getBoundingClientRect().left
          lastSearchAt = performance.now()
        }
        // 路由切换前关闭图片查看器，避免 Lightbox 卡在新页面上
        const { state, close: closeLightbox } = useLightbox()
        if (state.open) {
          closeLightbox()
        }
      }

      router.onAfterRouteChange = () => {
        // 首屏时此钩子发生在 app.mount() 之前。延后 DOM 改写，避免破坏
        // 服务端 HTML，导致 VitePress 的 lean 页面模块在 hydration 时清空正文。
        window.setTimeout(initNavIcons, 0)
        // 路由切换后检测是否有新部署（延迟 2s，避免与路由过渡冲突）
        checkVersionOnRouteChange();
        // 首页卡片由路由异步渲染，完成后再恢复 3D 倾斜交互。
        nextTick(() => init3DTiltEffect())
        // 搜索框 FLIP 动画：等 DOM 稳定后在 nextTick 中执行
        // 有sidebar→有sidebar：位置不变（|dx|<=1），不触发
        // 有sidebar↔无sidebar：位置变化，FLIP 平滑过渡
        const oldLeft = lastSearchLeft
        const oldAt = lastSearchAt
        lastSearchLeft = null
        lastSearchAt = 0
        if (oldLeft === null) return
        if (performance.now() - oldAt > SEARCH_LEFT_STALE_MS) return
        nextTick(() => {
          const navSearch = document.querySelector('.VPNavBarSearch') as HTMLElement | null
          if (!navSearch) return
          const newLeft = navSearch.getBoundingClientRect().left
          const dx = oldLeft - newLeft
          if (Math.abs(dx) <= 1) return
          // FLIP: 先用 transform 移回旧位置（无过渡），再过渡到 0（新位置）
          navSearch.style.transition = 'none'
          navSearch.style.transform = `translateX(${dx}px)`
          // 强制重排，确保无过渡的初始位移生效
          void navSearch.offsetWidth
          // 下一帧启用过渡并移除 transform，平滑滑到新位置
          // 引用全局动画 token，与路由切换/侧边栏动画缓动一致
          requestAnimationFrame(() => {
            navSearch.style.transition = 'transform var(--duration-slow) var(--ease-out-expo)'
            navSearch.style.transform = ''
          })
          // 过渡结束后清理 inline 样式，避免残留影响后续布局
          setTimeout(() => {
            navSearch.style.transition = ''
            navSearch.style.transform = ''
          }, 320)
        })
      }
    }
  },
  
  setup() {
    let scrollBar = null
    let scrollHandler = null
    let stopMermaidViewers: (() => void) | null = null

    onMounted(() => {
      if (inBrowser) {
        // 在页面挂载后调用通知函数
        showAestheticNotice();

        init3DTiltEffect()

        // 全局增强 Mermaid：路由切换或异步渲染出的图表都会自动接入查看器。
        stopMermaidViewers = initMermaidViewers()

        // 初始化导航/侧边栏图标增强
        initNavIcons();

        // 在控制台输出 F.windEmiko 文字图像
        showConsoleLogo();

        // ESA 适配：启动版本检测（定时 + chunk 失败兜底）
        initVersionCheck();

        // 注册 Service Worker（仅生产环境）——用于外部图片按需水印
        if (import.meta.env.PROD && 'serviceWorker' in navigator) {
          navigator.serviceWorker.register(withBase('/sw.js')).catch((e) => {
            console.warn('[SW] 注册失败:', e)
          })
        }

        // 滚动进度条
        const bar = document.createElement('div')
        bar.className = 'scroll-progress'
        document.body.appendChild(bar)
        scrollBar = bar
        const update = () => {
          const scrollTop = window.scrollY
          const docHeight = document.documentElement.scrollHeight - window.innerHeight
          bar.style.width = docHeight > 0 ? `${(scrollTop / docHeight) * 100}%` : '0%'
        }
        scrollHandler = update
        window.addEventListener('scroll', update, { passive: true })
        update()
      }
    });

    onBeforeUnmount(() => {
      if (inBrowser && scrollHandler) {
        window.removeEventListener('scroll', scrollHandler)
        if (scrollBar && scrollBar.parentNode) {
          scrollBar.parentNode.removeChild(scrollBar)
        }
      }
      stopMermaidViewers?.()
      stopMermaidViewers = null
    });
  }
} as Theme
