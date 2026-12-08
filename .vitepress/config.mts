import { defineConfig } from 'vitepress'
import { MermaidPlugin, MermaidMarkdown } from "vitepress-plugin-mermaid";
import addContributorsPlugin from './theme/addContributors';
import { legacyRedirectsPlugin } from './legacy-redirects';
import { LEGAL_DOCS } from './theme/data/legal';
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function normalizeBasePath(value: string | undefined): string {
  const path = value?.trim()
  if (!path || path === '/') return '/'
  return `/${path.replace(/^\/+|\/+$/g, '')}/`
}

const BASE_PATH = normalizeBasePath(process.env.VITEPRESS_BASE)
const withBasePath = (path: string): string => `${BASE_PATH}${path.replace(/^\/+/, '')}`

// 站点常量：用于 OG / canonical / JSON-LD 等绝对地址
const SITE_HOST = 'https://miragedge.top'
const SITE_TITLE = 'MiragEdge 文档中心'
const SITE_DESCRIPTION = '锐界幻境 Minecraft 互通生存服务器官方文档中心，提供玩家入服指南、玩法教程、插件使用说明与开发技术文档。'
const SITE_OG_IMAGE = `${SITE_HOST}/title_img/xingjiu.png`

// https://vitepress.dev/reference/site-config
export default defineConfig({
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,

  // 基础路径，如果部署在子路径下需要设置
  base: BASE_PATH,

  // 输出目录
  outDir: '.vitepress/dist',

  // 语言配置
  locales: {
    root: {
      label: '中文',
      lang: 'zh-CN',
      description: SITE_DESCRIPTION,
    }
  },

  // 头部配置
  head: [
    ['link', { rel: 'icon', href: withBasePath('/title_img/favicon-32x32.png'), sizes: '32x32' }],
    ['link', { rel: 'icon', href: withBasePath('/title_img/favicon-16x16.png'), sizes: '16x16' }],
    ['link', { rel: 'apple-touch-icon', href: withBasePath('/title_img/apple-touch-icon.png'), sizes: '180x180' }],
    ['link', { rel: 'manifest', href: withBasePath('/site.webmanifest') }],
    // 预连接关键第三方域名，加速 OG 图片与字体加载
    ['link', { rel: 'preconnect', href: 'https://oss.miragedge.top' }],
    ['meta', { name: 'theme-color', content: '#3c8772' }],
    // 构建版本标识：注入到每个 HTML 的 <head>，供前端版本检测对比 /version.json
    // 值与 vite define 中的 __BUILD_ID__ / __BUILD_SHA__ 保持一致（构建时求值）
    // 用于 ESA 边缘缓存场景下检测旧 HTML 并触发自动刷新
    ['meta', { name: 'x-build-id', content: process.env.GITHUB_RUN_NUMBER || 'dev' }],
    ['meta', { name: 'x-build-sha', content: process.env.GITHUB_SHA ? process.env.GITHUB_SHA.substring(0, 7) : '' }],
    // 移除 maximum-scale/user-scalable=no（违反 WCAG 1.4.4，阻止视力不佳用户缩放）
    // 启用 viewport-fit=cover 让安全区 env(safe-area-inset-*) 生效（iPhone 刘海/Home Indicator）
    ['meta', { name: 'viewport', content: 'width=device-width, initial-scale=1.0, viewport-fit=cover' }],
    // 全局关键词：覆盖品牌词、品类词、玩法词、技术词，提升长尾检索命中率
    ['meta', { name: 'keywords', content: 'MiragEdge, 锐界幻境, Minecraft, 我的世界, 我的世界服务器, 生存服务器, 互通服务器, Java版, 基岩版, 1.21, 文档, 玩家手册, 入服教程, 附魔, 更多附魔, 钓鱼, 季节系统, 食物, 经济系统, 领地, PVP, 插件, 狐风轩汐, FwindEmi, F.windEmiko, Aiyatsbus, EvenMoreFish, CustomCrops' }],
    ['meta', { name: 'author', content: 'F.windEmiko (狐风轩汐)' }],
    ['meta', { name: 'robots', content: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1' }],
    ['meta', { name: 'language', content: 'zh-CN' }],
    ['meta', { name: 'referrer', content: 'strict-origin-when-cross-origin' }],
    // Open Graph：使用绝对地址，确保社交平台/搜索引擎正确抓取卡片
    ['meta', { property: 'og:site_name', content: SITE_TITLE }],
    ['meta', { property: 'og:title', content: SITE_TITLE }],
    ['meta', { property: 'og:description', content: SITE_DESCRIPTION }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:image', content: SITE_OG_IMAGE }],
    ['meta', { property: 'og:image:alt', content: '锐界幻境 MiragEdge 文档中心' }],
    ['meta', { property: 'og:image:width', content: '1200' }],
    ['meta', { property: 'og:image:height', content: '630' }],
    ['meta', { property: 'og:url', content: SITE_HOST }],
    ['meta', { property: 'og:locale', content: 'zh_CN' }],
    // Twitter Card
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { name: 'twitter:image', content: SITE_OG_IMAGE }],
    ['meta', { name: 'twitter:image:alt', content: '锐界幻境 MiragEdge 文档中心' }],
    ['meta', { name: 'twitter:creator', content: '@MiragEdge' }],
    ['meta', { name: 'twitter:site', content: '@MiragEdge' }],
    // JSON-LD 结构化数据：WebSite schema，帮助搜索引擎理解站点结构并启用站内搜索框 (Sitelinks Search Box)
    ['script', { type: 'application/ld+json' }, JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      'name': SITE_TITLE,
      'alternateName': '锐界幻境文档',
      'url': SITE_HOST,
      'description': SITE_DESCRIPTION,
      'inLanguage': 'zh-CN',
      'potentialAction': {
        '@type': 'SearchAction',
        'target': `${SITE_HOST}/?q={search_term_string}`,
        'query-input': 'required name=search_term_string'
      }
    })],
    // 页面特效开关：在 Vue 水合前同步读取 localStorage 并设置 effects-disabled 类
    // 避免刷新后开关显示与实际状态不一致的问题。
    // 同时内置静态低配检测（<=2GB 内存 / <=2 逻辑核心 / 流量节省），与
    // useEffectsToggle.isStaticLowEndDevice 保持一致；老旧横屏平板/核显笔记本
    // 的动态掉帧检测由 useAdaptiveEffects 在挂载后完成。
    ['script', {}, `(
      function() {
        // 每一项读取都单独兜底：任何一项抛异常都按「未命中低配信号」继续计算。
        // 必须与 useEffectsToggle.initEffectsToggleState() 的失败语义一致 ——
        // 若整段包在同一个 try 里，存储抛异常（无痕模式 / ITP / 禁用存储）时
        // 会直接跳过、不加 class，而水合后 composable 会按默认值补上 class，
        // 首帧脚本与开关状态就会不一致。
        var stored = null;
        try { stored = localStorage.getItem('miragedge-effects-enabled'); } catch (e) {}
        var isMobile = false;
        try { isMobile = window.innerWidth <= 767; } catch (e) {}
        var lowEnd = false;
        try {
          var nav = navigator;
          if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) lowEnd = true;
          if (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 2) lowEnd = true;
          if (nav.connection && nav.connection.saveData === true) lowEnd = true;
        } catch (e) {}
        // 横屏触摸平板（如华为 MatePad 等弱 GPU 平板）：默认关闭特效，
        // 与 useEffectsToggle.isSuspectTablet 保持一致
        var coarseTablet = false;
        try {
          coarseTablet = window.matchMedia('(hover: none) and (pointer: coarse)').matches && window.innerWidth > 767;
        } catch (e) {}
        var enabled = stored === null ? (!isMobile && !lowEnd && !coarseTablet) : stored === 'true';
        if (!enabled) document.documentElement.classList.add('effects-disabled');
      }
    )()`],
    // 百度站点验证（如果需要）
    // ['meta', { name: 'baidu-site-verification', content: 'code-xxxxxxxx' }],
    // 360站点验证（如果需要）
    // ['meta', { name: '360-site-verification', content: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' }],
  ],

  // 自动注入每页 SEO：canonical / og:url / og:title / og:description / description / article meta
  // 通过 transformHead 钩子基于 pageData 动态生成，避免在每个 md frontmatter 重复配置
  transformHead(context) {
    const page = context.pageData
    // 规范化相对路径：去掉 .md / index 结尾，得到干净的 URL 路径
    // pageData.relativePath 在 VitePress 1.x 中始终可用
    const rawRel = (page.relativePath || '').replace(/\\/g, '/')
    let relPath = rawRel
      .replace(/\.md$/, '')
      .replace(/(^|\/)index$/, '$1')
    const canonicalUrl = relPath ? `${SITE_HOST}/${relPath}` : `${SITE_HOST}/`

    // 页面标题：优先用 frontmatter title，其次 frontmatter 中无则用页内第一个 H1
    const pageTitle = page.frontmatter.title
      ? `${page.frontmatter.title} | ${SITE_TITLE}`
      : page.title
        ? `${page.title} | ${SITE_TITLE}`
        : SITE_TITLE

    // 页面描述：优先 frontmatter.description，否则留空（由 transformPageData 自动补全）
    const pageDescription = page.frontmatter.description || page.description || SITE_DESCRIPTION

    // 文章类型页面使用 article OG，列表/首页使用 website
    const isArticle = !page.frontmatter.layout
      && rawRel !== 'index.md'
      && rawRel !== ''

    const tags: any[] = [
      // canonical：避免重复内容惩罚，统一权重到规范 URL
      ['link', { rel: 'canonical', href: canonicalUrl }],
      // 每页覆盖 og 标签，确保社交分享卡片准确
      ['meta', { property: 'og:url', content: canonicalUrl }],
      ['meta', { property: 'og:title', content: pageTitle }],
      ['meta', { property: 'og:description', content: pageDescription }],
      ['meta', { name: 'twitter:title', content: pageTitle }],
      ['meta', { name: 'twitter:description', content: pageDescription }],
    ]

    if (isArticle) {
      tags.push(['meta', { property: 'og:type', content: 'article' }])
      tags.push(['meta', { property: 'article:author', content: 'F.windEmiko (狐风轩汐)' }])
      tags.push(['meta', { property: 'article:section', content: '锐界幻境文档' }])
      if (page.frontmatter.lastUpdated) {
        tags.push(['meta', { property: 'article:modified_time', content: new Date(page.frontmatter.lastUpdated).toISOString() }])
      }
    } else {
      tags.push(['meta', { property: 'og:type', content: 'website' }])
    }

    // 面包屑 JSON-LD：为非首页注入 BreadcrumbList，提升搜索结果展示层级
    if (relPath) {
      const segments = relPath.split('/').filter(Boolean)
      const itemList: any[] = [{
        '@type': 'ListItem',
        position: 1,
        name: '首页',
        item: SITE_HOST
      }]
      let acc = ''
      segments.forEach((seg, idx) => {
        acc += '/' + seg
        const name = page.frontmatter.title || decodeURIComponent(seg)
        itemList.push({
          '@type': 'ListItem',
          position: idx + 2,
          name,
          item: `${SITE_HOST}${acc}`
        })
      })
      tags.push(['script', { type: 'application/ld+json' }, JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: itemList
      })])
    }

    return tags
  },

  // 自动补全页面描述：当 md 未声明 description 时，从源文件正文首段提取摘要作为 meta description
  // 提取规则：跳过 frontmatter / 代码块 / Vue 组件标签 / 引用块，取第一段纯文本，截断到约 150 字
  transformPageData(pageData, ctx) {
    if (pageData.frontmatter.description) {
      // 已显式声明，保留原值并同步到 description 字段（VitePress 会读取该字段生成 meta）
      pageData.description = pageData.frontmatter.description
      return
    }
    // pageData 没有 content 字段，需从磁盘读取源 markdown 文件
    const rel = (pageData.relativePath || '').replace(/\\/g, '/')
    if (!rel) return
    const srcDir = ctx?.siteConfig?.srcDir || process.cwd()
    const fullPath = path.resolve(srcDir, rel)
    let raw = ''
    try {
      raw = fs.readFileSync(fullPath, 'utf-8')
    } catch {
      return
    }
    // 去掉 YAML frontmatter（--- 包裹块）
    raw = raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '')
    const lines = raw.split(/\r?\n/)
    let desc = ''
    let inCodeFence = false
    for (const line of lines) {
      const trimmed = line.trim()
      if (trimmed.startsWith('```')) { inCodeFence = !inCodeFence; continue }
      if (inCodeFence) continue
      // 跳过标题、引用、Vue 组件、HTML 标签、列表符号、容器提示
      if (!trimmed) continue
      if (trimmed.startsWith('#')) continue
      if (trimmed.startsWith('>')) continue
      if (trimmed.startsWith('<')) continue
      if (trimmed.startsWith(':::')) continue
      if (/^[-*+\d]/.test(trimmed)) continue
      // 去除行内 Markdown 语法，保留纯文本
      const text = trimmed
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
        .trim()
      if (text.length >= 8) {
        desc = text
        break
      }
    }
    if (desc) {
      // 截断到 150 字符，避免搜索结果摘要过长被截断
      pageData.description = desc.length > 150 ? desc.slice(0, 150) + '…' : desc
      pageData.frontmatter.description = pageData.description
    }
  },

  // Markdown 配置
  markdown: {
    theme: {
      light: 'vitesse-light',
      dark: 'vitesse-dark'
    },
    lineNumbers: true, // 显示代码行号
    config(md) {
      md.use(MermaidMarkdown);
      // 给所有 markdown 图片自动加 loading="lazy",减少非首屏图片并发请求
      const defaultImage = md.renderer.rules.image
       md.renderer.rules.image = (tokens, idx, options, env, self) => {
         const token = tokens[idx]
         if (token.attrIndex('loading') < 0) token.attrPush(['loading', 'lazy'])
         return defaultImage(tokens, idx, options, env, self)
       }
       // 仅外部链接（http/https）新开标签，避免读者跳离站点；
      // 站内链接（以 / 开头）交回 VitePress 客户端路由走 SPA 导航。
      // 原实现对所有非锚点链接加 target="_blank"，导致无扩展名的站内链接
      // （如 /start/main-city）在新窗口打开时服务器 fallback 到 .md 源文件触发下载。
      const defaultLinkOpen = md.renderer.rules.link_open ?? ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options))
      md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
        const token = tokens[idx]
        const href = token.attrGet('href') ?? ''
        if (href && /^https?:\/\//i.test(href)) {
          token.attrSet('target', '_blank')
          token.attrSet('rel', 'noopener noreferrer')
        }
        return defaultLinkOpen(tokens, idx, options, env, self)
      }
      // mcfunction / fluxon 不是 Shiki 内置语言：mcfunction 映射到 bash（注释/命令风格接近），
      // fluxon 语法与 JavaScript 最接近，映射到 js 以获得基础高亮；渲染后恢复原始语言标签
      const fence = md.renderer.rules.fence!
      md.renderer.rules.fence = (...args) => {
        const [tokens, idx] = args
        const token = tokens[idx]
        const info = token.info.trim()
        const mappings: Record<string, string> = { mcfunction: 'bash', fluxon: 'js', hocon: 'json' }
        for (const from of Object.keys(mappings)) {
          if (!info.startsWith(from)) continue
          const to = mappings[from]
          token.info = info.replace(from, to)
          let html = fence(...args)
          token.info = info
          html = html.replace(new RegExp('class="language-' + to + '"', 'g'), 'class="language-' + from + '"')
          html = html.replace(new RegExp('>' + to + '<', 'g'), '>' + from + '<')
          return html
        }
        return fence(...args)
      }
    },
  },

  // Vite 配置
  vite: {
    define: {
      __BUILD_ID__: JSON.stringify(process.env.GITHUB_RUN_NUMBER || 'dev'),
      __BUILD_SHA__: JSON.stringify(process.env.GITHUB_SHA ? process.env.GITHUB_SHA.substring(0, 7) : ''),
    },
    plugins: [
      MermaidPlugin() as any,
      addContributorsPlugin() as any,
      legacyRedirectsPlugin(),
    ],
    resolve: {
      alias: [
        {
          find: /^.*\/VPNavBarExtra\.vue$/,
          replacement: path.resolve(__dirname, './theme/components/vue/CustomNavBarExtra.vue')
        }
      ]
    },
    optimizeDeps: {
      include: ['mermaid', 'vue']
    },
    ssr: {
      noExternal: ['mermaid', /^vitepress/]
    },
    // 构建优化
    build: {
      chunkSizeWarningLimit: 2000, // 提高 chunk 大小警告限制
      sourcemap: false, // 生产环境关闭 sourcemap
      minify: 'esbuild',
      rollupOptions: {
        output: {
          manualChunks: {
            // mermaid 及其生态依赖单独分包，利用 Rollup 自动解析依赖关系避免循环 chunk
            'vendor-mermaid': ['mermaid'],
          }
        }
      }
    },
    server: {
      fs: {
        allow: ['..', '.'] // 允许访问父目录和当前目录
      },
      hmr: {
        overlay: true // 显示错误覆盖层
      }
    }
  },
  
  // 主题配置
  themeConfig: {
    // 搜索配置
    search: {
      provider: 'local',// algolia
      options: {
        locales: {
          root: {
            translations: {
              button: {
                buttonText: '搜索文档',
                buttonAriaLabel: '搜索文档'
              },
              modal: {
                noResultsText: '无法找到相关结果',
                resetButtonTitle: '清除查询条件',
                footer: {
                  selectText: '选择',
                  navigateText: '切换',
                  closeText: '关闭',
                }
              }
            }
          }
        },
        detailedView: true,
        miniSearch: {
          searchOptions: {
            // 模糊匹配 + 前缀匹配，兼顾拼写容错与关键词前缀命中
            fuzzy: 0.2,
            prefix: true,
            combineWith: 'AND',
            // 权重分配：标题命中权重最高（优先展示标题匹配的页面），
            // 内容命中作为补充，提升关键词检索的精准度与排序质量
            boost: { title: 6, content: 1, heading: 3 }
          }
        }
      }
    },
    
    // 玩家导航：只放玩家入口，开发者入口改由页脚固定链接提供（见下方 footer）
    nav: [
      { text: '🏠 首页', link: '/' },
      { text: '🧭 开始游戏', link: '/start/', activeMatch: '^/start/' },
      { text: '⚒️ 玩法', link: '/play/', activeMatch: '^/play/' },
      { text: '✨ 功能', link: '/features/', activeMatch: '^/features/' },
      { text: '💬 社区', link: '/community/', activeMatch: '^/community/' },
      {
        text: '更多',
        items: [
          { text: '历史活动记录', link: '/archive/' },
          { text: '开发者与服主入口', link: '/developer/', rel: 'nofollow' },
          { text: '网站源码仓库', link: 'https://github.com/fwindemiko/MiragEdge-DocWeb', target: '_blank', rel: 'noopener noreferrer' },
        ]
      },
    ],

    // 只给一级分区加 emoji；二级及页面名称保持纯文字，便于扫描和搜索。
    sidebar: {
      '/': [
        { text: '👻 星玖的灵魂文档', link: '/soul' },
        {
          text: '📜 条款',
          collapsed: false,
          items: LEGAL_DOCS.map(doc => ({ text: doc.key === 'hub' ? '条款总览' : doc.short, link: doc.href })),
        },
      ],

      '/start/': [
        { text: '🧭 开始游戏', link: '/start/' },
        {
          text: '🚪 第一次入服',
          collapsed: false,
          items: [
            { text: '新玩家须知', link: '/start/welcome' },
            { text: '客户端安装', link: '/start/install' },
            { text: '连接服务器', link: '/start/join' },
            { text: '账号绑定', link: '/start/account' },
            { text: '登录与注册', link: '/start/login' },
            { text: '主城共建', link: '/start/main-city' },
            { text: '新服规则与区域', link: '/start/new-server' },
          ]
        },
        {
          text: '🎮 客户端与规则',
          collapsed: false,
          items: [
            { text: '基岩版兼容', link: '/start/bedrock' },
            { text: '皮肤更换', link: '/start/skin' },
            { text: '客户端扩展', link: '/start/compatibility' },
            { text: '玩家守则', link: '/start/rules' },
          ]
        },
        {
          text: '🏘️ 长期游玩',
          collapsed: false,
          items: [
            { text: '玩家工会', link: '/play/systems/guild' },
            { text: '生电与特性', link: '/play/systems/redstone' },
            { text: '世界观设定', link: '/start/worldview' },
          ]
        },
      ],

      '/play/': [
        { text: '⚒️ 生存玩法', link: '/play/' },
        {
          text: '🏠 安居与协作',
          collapsed: false,
          items: [
            { text: '基础系统总览', link: '/play/systems/' },
            { text: '经济系统', link: '/play/systems/economy' },
            { text: '幻域领地', link: '/play/systems/dom' },
          ]
        },
        {
          text: '🧭 探索与成长',
          collapsed: false,
          items: [
            { text: '冒险总览', link: '/play/adventure/' },
            { text: '战利品与探索区域', link: '/play/adventure/loot' },
            {
              text: '世界与结构',
              link: '/play/adventure/worlds/',
              collapsed: false,
              items: [
                { text: '野外结构图鉴', link: '/play/adventure/worlds/structures' },
                { text: '世界生成与地形', link: '/play/adventure/worlds/worldgen' },
                { text: '趣味彩蛋', link: '/play/adventure/worlds/fun-packs' },
                {
                  text: '烬域',
                  collapsed: true,
                  items: [
                    { text: '群系与结构', link: '/play/adventure/worlds/incendium/biomes' },
                    { text: '生物与 Boss', link: '/play/adventure/worlds/incendium/mobs' },
                    { text: '物品与装备', link: '/play/adventure/worlds/incendium/items' },
                    { text: '探索指南', link: '/play/adventure/worlds/incendium/guide' },
                  ]
                },
                {
                  text: '繁星',
                  collapsed: true,
                  items: [
                    { text: '群系与结构', link: '/play/adventure/worlds/stellarity/biomes' },
                    { text: '生物与 Boss', link: '/play/adventure/worlds/stellarity/mobs' },
                    {
                      text: '末地村庄交易大全',
                      collapsed: true,
                      link: '/play/adventure/worlds/stellarity/trades/',
                      items: [
                        { text: '盔甲匠', link: '/play/adventure/worlds/stellarity/trades/armorer' },
                        { text: '屠夫', link: '/play/adventure/worlds/stellarity/trades/butcher' },
                        { text: '制图师', link: '/play/adventure/worlds/stellarity/trades/cartographer' },
                        { text: '神职人员', link: '/play/adventure/worlds/stellarity/trades/cleric' },
                        { text: '农民', link: '/play/adventure/worlds/stellarity/trades/farmer' },
                        { text: '渔夫', link: '/play/adventure/worlds/stellarity/trades/fisherman' },
                        { text: '制箭师', link: '/play/adventure/worlds/stellarity/trades/fletcher' },
                        { text: '皮匠', link: '/play/adventure/worlds/stellarity/trades/leatherworker' },
                        { text: '图书管理员', link: '/play/adventure/worlds/stellarity/trades/librarian' },
                        { text: '石匠', link: '/play/adventure/worlds/stellarity/trades/mason' },
                        { text: '牧羊人', link: '/play/adventure/worlds/stellarity/trades/shepherd' },
                        { text: '工具匠', link: '/play/adventure/worlds/stellarity/trades/toolsmith' },
                        { text: '武器匠', link: '/play/adventure/worlds/stellarity/trades/weaponsmith' },
                      ]
                    },
                    { text: '诅咒祭坛与合成', link: '/play/adventure/worlds/stellarity/altar' },
                    { text: '圣弓与光灵之怒', link: '/play/adventure/worlds/stellarity/sharanga' },
                    { text: '龙息炼药锅', link: '/play/adventure/worlds/stellarity/cauldron' },
                    { text: '特殊装备与材料', link: '/play/adventure/worlds/stellarity/equipment' },
                    { text: '高级附魔', link: '/play/adventure/worlds/stellarity/enchantments' },
                    { text: '探索指南', link: '/play/adventure/worlds/stellarity/guide' },
                  ]
                },
                { text: '终焉 Boss', link: '/play/adventure/worlds/true-ending/boss' },
              ]
            },
            {
              text: '装备与附魔',
              collapsed: false,
              items: [
                {
                  text: '附魔系统',
                  collapsed: false,
                  items: [
                    { text: '附魔总览', link: '/play/adventure/enchantments/' },
                    { text: '品质等级', link: '/play/adventure/enchantments/rarity' },
                    { text: '分类搭配', link: '/play/adventure/enchantments/group' },
                    { text: '祛魔系统', link: '/play/adventure/enchantments/separator' },
                    { text: '附魔管理', link: '/play/adventure/enchantments/system' },
                  ]
                },
              ]
            },
          ]
        },
        {
          text: '🌿 建造与生活',
          collapsed: false,
          items: [
            { text: '田园生活总览', link: '/play/life/' },
            {
              text: '钓鱼系统',
              collapsed: false,
              items: [
                { text: '入门说明', link: '/play/life/fishing/' },
                { text: '鱼竿与鱼饵', link: '/play/life/fishing/guide' },
                { text: '鱼类图鉴', link: '/play/life/fishing/fish' },
                { text: '钓鱼比赛', link: '/play/life/fishing/competitions' },
                { text: '隐藏道具 · 浮木', link: '/play/life/fishing/driftwood' },
              ]
            },
            {
              text: '食物系统',
              collapsed: false,
              items: [
                { text: '入门说明', link: '/play/life/food/' },
                { text: '食物速查表', link: '/play/life/food/reference' },
                { text: '早餐简餐', link: '/play/life/food/breakfast' },
                { text: '主菜肉食', link: '/play/life/food/mains' },
                { text: '沙拉凉菜', link: '/play/life/food/salads' },
                { text: '烘焙与甜品', link: '/play/life/food/desserts-and-bakes' },
                { text: '煎蛋与特色食物', link: '/play/life/food/eggs-and-specialties' },
                { text: '饮品', link: '/play/life/food/drinks' },
                { text: '糖果零食', link: '/play/life/food/snacks' },
              ]
            },
            {
              text: '季节系统',
              collapsed: true,
              items: [
                { text: '季节总览', link: '/play/life/seasons/' },
                { text: '温度机制', link: '/play/life/seasons/mechanisms' },
                { text: '春季与夏季', link: '/play/life/seasons/spring-summer' },
                { text: '秋季与冬季', link: '/play/life/seasons/autumn-winter' },
              ]
            },
          ]
        },
      ],

      '/features/': [
        { text: '✨ 服务器功能', link: '/features/' },
        {
          text: '🧰 移动与日常',
          collapsed: false,
          items: [
            { text: '星辉锚点', link: '/features/anchor' },
            { text: '死亡回程', link: '/features/death-return' },
            { text: '日常便利', link: '/features/daily-tools' },
            { text: '幻空翼', link: '/features/sky-elytra' },
          ]
        },
        {
          text: '🏗️ 建造与装备',
          collapsed: false,
          items: [
            { text: '建筑大师', link: '/features/building-tools' },
            { text: '史莱姆靴', link: '/features/slime-boots' },
            { text: '锻造升级', link: '/features/forge' },
            { text: '契约之翼', link: '/features/elytra-bind' },
            { text: '体型装备', link: '/features/body-size' },
          ]
        },
        {
          text: '💬 交易与互动',
          collapsed: false,
          items: [
            { text: '箱子商店', link: '/features/chest-shop' },
            { text: '全服市场', link: '/features/global-market' },
            { text: '方块银行', link: '/features/block-bank' },
            { text: '知识问答', link: '/features/quiz' },
            { text: '赏金猎人', link: '/features/bounty-hunter' },
            { text: '生物捕捉', link: '/features/mob-capture' },
            { text: '称号与入服消息', link: '/features/title' },
            { text: '月卡与通行权益', link: '/features/monthly-pass' },
          ]
        },
        {
          text: '⚔️ 竞技与对战',
          collapsed: false,
          items: [
            { text: '竞技系统总览', link: '/features/pvp/' },
            { text: '饥饿游戏', link: '/features/pvp/hunger-games' },
            { text: '押注决斗', link: '/features/pvp/betting' },
            { text: '段位与排行榜', link: '/features/pvp/ranking' },
          ]
        },
        {
          text: '🛡️ 自动规则',
          collapsed: false,
          items: [
            { text: '飞行武器限制', link: '/features/flight-guard' },
            { text: '免幻翼', link: '/features/nophantom' },
            { text: '缚灵钢符', link: '/features/piglin-talisman' },
          ]
        },
      ],

      '/developer/': [
        { text: '🛠️ 开发者文档', link: '/developer/' },
        {
          text: '🔧 开发工作流',
          collapsed: false,
          items: [
            {
              text: '数据包工作流',
              link: '/developer/workflows/datapack/',
              collapsed: true,
              items: [
                { text: '前置与环境', link: '/developer/workflows/datapack/prerequisites' },
                { text: '函数 Functions', link: '/developer/workflows/datapack/modules/functions' },
                { text: '战利品表 Loot Tables', link: '/developer/workflows/datapack/modules/loot-tables' },
                { text: '配方 Recipes', link: '/developer/workflows/datapack/modules/recipes' },
                { text: '生物掉落 Mob Drops', link: '/developer/workflows/datapack/modules/mob-drops' },
                { text: 'CE 自定义物品', link: '/developer/workflows/datapack/modules/ce-items' },
                { text: '结构 Structures', link: '/developer/workflows/datapack/modules/structures' },
                { text: 'CraftEngine 集成', link: '/developer/workflows/datapack/ce-integration' },
                { text: 'AI 使用指南', link: '/developer/workflows/datapack/ai-guide' },
                { text: '参考规则', link: '/developer/workflows/datapack/reference' },
                { text: '排错与适配', link: '/developer/workflows/datapack/troubleshooting' },
              ]
            },
            {
              text: 'CE材质引擎工作流',
              link: '/developer/workflows/craftengine/',
              collapsed: true,
              items: [
                { text: '配置参考', link: '/developer/workflows/craftengine/reference' },
                { text: '自定义盔甲模型', link: '/developer/workflows/craftengine/armor' },
              ]
            },
            {
              text: '基岩材质转换工作流',
              link: '/developer/workflows/geyser/',
              collapsed: true,
              items: [
                { text: '资源包结构', link: '/developer/workflows/geyser/bedrock-pack' },
                { text: '物品映射', link: '/developer/workflows/geyser/item-mapping' },
                { text: '方块映射', link: '/developer/workflows/geyser/block-mapping' },
                { text: 'Extension API 开发', link: '/developer/workflows/geyser/extension-dev' },
                { text: '转换与发布', link: '/developer/workflows/geyser/conversion/' },
                { text: '冻结与输入锁定', link: '/developer/workflows/geyser/conversion/input-lock' },
                { text: 'Rainbow 采集与映射审查', link: '/developer/workflows/geyser/conversion/rainbow' },
                { text: '受控部署与回滚', link: '/developer/workflows/geyser/conversion/deploy' },
                { text: 'CE 资源来源', link: '/developer/workflows/geyser/craftengine/resource-sources' },
                { text: 'Stellarity 5.5.3 末地批次', link: '/developer/workflows/geyser/stellarity' },
                { text: 'CraftEngine 与合并资源包', link: '/developer/workflows/geyser/craftengine' },
                { text: '复杂数据包实体与展示', link: '/developer/workflows/geyser/entities' },
                { text: '验收与排错', link: '/developer/workflows/geyser/validation' },
                { text: '协议与产物参考', link: '/developer/workflows/geyser/reference' },
                { text: 'AI 交付规范（共享）', link: '/developer/workflows/_shared/ai-delivery' },
              ]
            },
            {
              text: '附魔配置工作流',
              link: '/developer/workflows/enchanting/',
              collapsed: true,
              items: [
                { text: '前置与环境', link: '/developer/workflows/enchanting/prerequisites' },
                { text: '模块实现', link: '/developer/workflows/enchanting/modules' },
                {
                  text: '开发方式',
                  link: '/developer/workflows/enchanting/development-methods',
                  collapsed: true,
                  items: [
                    { text: '纯代码附魔', link: '/developer/workflows/enchanting/code-defined' },
                    { text: 'YAML 附魔', link: '/developer/workflows/enchanting/config-defined' },
                    { text: '附魔字段速查', link: '/developer/workflows/enchanting/enchantment-fields' },
                  ]
                },
                {
                  text: '触发器参考',
                  collapsed: true,
                  items: [
                    { text: '机制总览', link: '/developer/workflows/enchanting/mechanisms' },
                    { text: 'Listener 触发器', link: '/developer/workflows/enchanting/listener-trigger' },
                    { text: 'Ticker 触发器', link: '/developer/workflows/enchanting/ticker-trigger' },
                    { text: 'Skill 触发器', link: '/developer/workflows/enchanting/skill-trigger' },
                    { text: 'Builtin 触发器', link: '/developer/workflows/enchanting/builtin-trigger' },
                    { text: 'Artifact 触发器', link: '/developer/workflows/enchanting/artifact-trigger' },
                    { text: '事件函数索引', link: '/developer/workflows/enchanting/event-functions' },
                  ]
                },
                {
                  text: 'Fluxon 参考',
                  collapsed: true,
                  items: [
                    { text: 'Fluxon 语言参考', link: '/developer/workflows/enchanting/fluxon-language' },
                    { text: '内置函数与扩展', link: '/developer/workflows/enchanting/fluxon-stdlib' },
                    { text: 'JVM 互操作', link: '/developer/workflows/enchanting/fluxon-jvm-interop' },
                    { text: 'Bukkit/Java 语义', link: '/developer/workflows/enchanting/fluxon-bukkit-java-semantics' },
                    { text: 'Import 模块参考', link: '/developer/workflows/enchanting/fluxon-modules' },
                    { text: '平台函数', link: '/developer/workflows/enchanting/fluxon-platform-functions' },
                    { text: '运行时容器', link: '/developer/workflows/enchanting/fluxon-containers' },
                    { text: '宿主函数总览', link: '/developer/workflows/enchanting/host-functions/' },
                { text: '世界与实体函数', link: '/developer/workflows/enchanting/host-functions/world-entity' },
                { text: '变量与常用组合', link: '/developer/workflows/enchanting/host-functions/variables-combos' },
                  ]
                },
                { text: 'Fluxon 避坑与旧写法', link: '/developer/workflows/enchanting/fluxon-pitfalls' },
                { text: '官方技能包文件浏览', link: '/developer/workflows/enchanting/skill-files' },
                { text: '数据包边界', link: '/developer/workflows/enchanting/datapack-boundaries' },
                { text: '验证与验收', link: '/developer/workflows/enchanting/validation' },
                { text: '排错', link: '/developer/workflows/enchanting/troubleshooting' },
              ]
            },
            { text: '特殊作物工作流', link: '/developer/workflows/custom-crops' },
            {
              text: '钓鱼系统工作流',
              link: '/developer/workflows/fishing/',
              collapsed: true,
              items: [
                { text: '前置与环境', link: '/developer/workflows/fishing/prerequisites' },
                { text: '模块实现', link: '/developer/workflows/fishing/modules' },
                { text: '排错与适配', link: '/developer/workflows/fishing/troubleshooting' },
              ]
            },
          ]
        },
        {
          text: '📚 配置与实现参考',
          collapsed: false,
          items: [
            { text: '服务器模块职责', link: '/developer/reference/server-modules' },
            { text: 'Leaf 性能与生电调优', link: '/developer/reference/leaf-tuning' },
            { text: '附魔 ID 对照表', link: '/developer/reference/enchantment_ids' },
            { text: '内部隐藏技术附魔', link: '/developer/reference/stellarity-technical-enchantments' },
            { text: '祛魔成本计算器', link: '/developer/reference/enchantment-calculator' },
            { text: '经济基准参考', link: '/developer/reference/economy' },
            { text: '经济审查流程', link: '/developer/reference/economy-audit/' },
            { text: '审查检查清单', link: '/developer/reference/economy-audit/checklist' },
            { text: '定价方法论', link: '/developer/reference/economy-audit/pricing-methods' },
            { text: '审查报告模板', link: '/developer/reference/economy-audit/report-template' },
            { text: '全插件经济速查', link: '/developer/reference/economy-audit/plugin-economy-matrix' },
            { text: '高级商店系统', link: '/developer/reference/ultimateshop/' },
          ]
        },
        {
          text: '🌐 站点与协作',
          collapsed: false,
          items: [
            { text: '贡献者介绍', link: '/developer/team' },
            { text: '插件开发规范', link: '/developer/process/plugin-lifecycle' },
            { text: '文档站内容维护工作流', link: '/developer/website/content-workflow' },
            { text: '图片自动化模块', link: '/developer/website/autoimage' },
            { text: '配方可视化组件', link: '/developer/website/mcrecipe' },
            { text: '已注册物品与材质', link: '/developer/website/mc-textures' },
            { text: '统一图标系统', link: '/developer/website/vectoricons' },
            { text: 'AI Skills 系统', link: '/developer/ai-skills' },
          ]
        },
        {
          text: '📋 运维资料',
          collapsed: false,
          items: [
            { text: '更新日志', link: '/developer/ops/changelog' },
            { text: '待办事项', link: '/developer/ops/todo' },
          ]
        },
        {
          text: '🗃️ 历史与待核对',
          collapsed: true,
          items: [
            { text: '宣传推广记录', link: '/developer/archive/promotion' },
            { text: '种植系统设计占位', link: '/developer/archive/design/farming' },
            { text: '赛季设计记录', link: '/developer/archive/design/liveops_260107' },
            {
              text: '弃案设计',
              collapsed: true,
              items: [
                { text: '等级怪物系统', link: '/developer/archive/design/levelledmobs' },
                { text: '装备升级', link: '/developer/archive/design/equipment-upgrade' },
              ]
            },
            {
              text: '插件开发归档',
              link: '/developer/archive/plugins/',
              collapsed: true,
              items: [
                { text: 'FE_Fly', link: '/developer/archive/plugins/fe-fly' },
                { text: '物品功能核心', link: '/developer/archive/plugins/items-core' },
                { text: '任务系统', link: '/developer/archive/plugins/quests' },
                { text: '幻空翼历史草稿', link: '/developer/archive/plugins/sky-elytra' },
              ]
            },
          ]
        },
      ],

      '/community/': [
        { text: '💬 社区与支持', link: '/community/' },
        {
          text: '📢 参与社区',
          collapsed: false,
          items: [
            { text: '玩家交流群组', link: '/community/groups' },
            { text: '官方语音频道', link: '/community/voice' },
            { text: '群服互通机器人', link: '/community/qqbot' },
            { text: '常见问题', link: '/community/faq' },
            { text: '宣传支持', link: '/community/promotion' },
          ]
        },
      ],

      '/plugin-guides/': [
        { text: '🧩 原创插件文档', link: '/plugin-guides/' },
        {
          text: '📦 已发布插件',
          collapsed: false,
          items: [
            {
              text: 'BugEnchantRemover',
              link: '/plugin-guides/bug-enchant-remover/',
              collapsed: false,
              items: [
                { text: '使用场景', link: '/plugin-guides/bug-enchant-remover/scenarios' },
                { text: '处理命令', link: '/plugin-guides/bug-enchant-remover/commands' },
                { text: '配置说明', link: '/plugin-guides/bug-enchant-remover/config' },
                { text: 'UberEnchant 兼容', link: '/plugin-guides/bug-enchant-remover/uber_enchant' },
              ]
            },
            { text: 'BountyHunter 赏金猎人', link: '/plugin-guides/bounty-hunter/' },
            { text: 'DragonMiao', link: '/plugin-guides/dragonmiao/' },
            {
              text: 'HFcatLogin 登录插件',
              link: '/plugin-guides/hfcatlogin/',
              collapsed: false,
              items: [
                { text: '命令参考', link: '/plugin-guides/hfcatlogin/commands' },
                { text: '权限节点', link: '/plugin-guides/hfcatlogin/permissions' },
                { text: '配置参考', link: '/plugin-guides/hfcatlogin/config' },
              ]
            },
            {
              text: 'FE_PVP 竞技系统',
              link: '/plugin-guides/fepvp/',
              collapsed: false,
              items: [
                { text: '竞技场管理', link: '/plugin-guides/fepvp/arena' },
                { text: '装备组合管理', link: '/plugin-guides/fepvp/kit' },
                { text: '饥饿游戏模式', link: '/plugin-guides/fepvp/hunger-games' },
                { text: '押注局', link: '/plugin-guides/fepvp/betting' },
                { text: '命令参考', link: '/plugin-guides/fepvp/commands' },
                { text: '配置参考', link: '/plugin-guides/fepvp/config' },
                { text: '权限节点', link: '/plugin-guides/fepvp/permissions' },
                { text: '数据存储', link: '/plugin-guides/fepvp/storage' },
              ]
            },
            {
              text: 'FE_Back 死亡回程',
              link: '/plugin-guides/fe-back/',
              collapsed: false,
              items: [
                { text: '命令参考', link: '/plugin-guides/fe-back/commands' },
                { text: '配置参考', link: '/plugin-guides/fe-back/config' },
                { text: '权限节点', link: '/plugin-guides/fe-back/permissions' },
                { text: '数据存储', link: '/plugin-guides/fe-back/storage' },
              ]
            },
          ]
        },
      ],

      '/archive/': [
        { text: '🗃️ 历史归档', link: '/archive/' },
        {
          text: '📅 历史事件',
          collapsed: false,
          items: [
            { text: '新服开放：梦始之空全面重启', link: '/archive/events/20260801' },
            { text: '2026 元旦合照纪念活动', link: '/archive/events/20260101' },
            { text: '新服数据丢失事件', link: '/archive/events/20251225' },
            { text: '存档数据重置', link: '/archive/events/20251017' },
          ]
        },
      ],
    },
    // 大纲配置
    outline: {
      level: [1, 4],
      label: '本页目录'
    },
    returnToTopLabel: '返回顶部',
    
    // 社交链接
    // socialLinks: [
    //   { 
    //     icon: 'bilibili', 
    //     link: 'https://space.bilibili.com/359174372',
    //     ariaLabel: '📺 哔哩哔哩 - 狐风轩汐'
    //   },
    //   { 
    //     icon: 'github', 
    //     link: 'https://github.com/fwindemiko/MiragEdge-DocWeb',
    //     ariaLabel: '📦 GitHub - 锐界幻境文档'
    //   },
    // ],
    
    // 最后更新时间
    lastUpdated: {
      text: "最后更新",
      formatOptions: {
        dateStyle: "short",
        timeStyle: "short",
      },
    },

    // 编辑链接 - 动态跳转到当前页的GitHub编辑页
    editLink: {
      pattern: 'https://github.com/fwindemiko/MiragEdge-DocWeb/edit/main/:path',
      text: '在 GitHub 上编辑此页'
    },
    
    // 深色模式切换
    darkModeSwitchLabel: '外观',
    
    // 侧边栏菜单文本
    sidebarMenuLabel: '菜单',
    
    // 文档页脚配置
    docFooter: {
      prev: '上一篇',
      next: '下一篇'
    },
    
    // 返回顶部按钮（VitePress 默认启用）
    
    // 外部链接图标
    externalLinkIcon: true,
  },
  
  // 排除 docs/ 目录（方案书与工作文件，不向玩家公开）
  // 排除 public/**/*.md（LLMs.txt 标准生成的清洗版 Markdown，是静态产物不应作为页面构建）
  srcExclude: ['docs/**/*.md', 'public/**/*.md', 'enchant/**/*.md', '.dsh/**/*.md', '.workbuddy/**/*.md'],

  // 缓存配置
  cacheDir: './.vitepress/cache',
  
  
  // 清理死链警告
  ignoreDeadLinks: [
    // 预留页面：文件尚未创建但在 nav/sidebar 中引用时在此忽略
  ],
  
  // 自定义 Sitemap(搜索映射表) 生成
  sitemap: {
    hostname: 'https://miragedge.top'
  }
})
