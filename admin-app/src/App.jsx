
import { useState, useEffect } from 'react'
import { parseDocument, stringify } from 'yaml'
import {
  LayoutDashboard, FileText, Image, UserRound, Link,
  Settings, LogOut, Search, Bell, Plus, ArrowUpRight,
  Eye, Clock3, Menu, X, ChevronRight, ExternalLink
} from 'lucide-react'
import './App.css'

const initialPosts = [
  { title: '我的第一篇博客', category: '大学生活', date: '2026-12-03', status: '已发布' },
  { title: '开始学习 Python', category: '技术探索', date: '2026-12-02', status: '已发布' },
  { title: '关于我的大学生活', category: '日常思考', date: '2026-11-28', status: '草稿' },
]

const navigation = [
  { name: '仪表盘', icon: LayoutDashboard },
  { name: '文章管理', icon: FileText },
  { name: '图片管理', icon: Image },
  { name: '个人资料', icon: UserRound },
  { name: '外链管理', icon: Link },
  { name: '网站设置', icon: Settings },
]

// 获取北京时间，格式：YYYY-MM-DD HH:mm:ss
function getBeijingTime() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).format(new Date()).replace(' ', ' ')
}

// 解析已有 Markdown 文章
function parseArticle(content) {
  const match = content.match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/)

  let metadata = {}
  let body = content

  if (match) {
    const doc = parseDocument(match[1])
    metadata = doc.toJS() || {}
    body = content.slice(match[0].length)
  }

  const headingMatch = body.match(/^# (.+)$/m)
  const heading = headingMatch ? headingMatch[1].trim() : ''

  const articleBody = headingMatch
    ? body.slice(headingMatch.index + headingMatch[0].length).trim()
    : body.trim()

  const categories = metadata.categories || metadata.category || []
  const category = Array.isArray(categories)
    ? categories.join(' / ')
    : String(categories || '未分类')

  const tags = metadata.tags || []
  const tagText = Array.isArray(tags)
    ? tags.join(', ')
    : String(tags || '')

  return {
    title: String(metadata.title || ''),
    date: metadata.date instanceof Date
      ? formatArticleDate(metadata.date)
      : String(metadata.date || ''),
    category,
    tags: tagText,
    heading,
    body: articleBody
  }
}

// 将日期统一格式化为北京时间
function formatArticleDate(date) {
  const value = date instanceof Date ? date : new Date(date)

  if (Number.isNaN(value.getTime())) return ''

  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).format(value)
}

// 生成 Markdown 文章
function generateArticleMarkdown(article) {
  const categories = article.category
    .split('/')
    .map(item => item.trim())
    .filter(Boolean)

  const tags = article.tags
    .split(',')
    .map(item => item.trim())
    .filter(Boolean)

  const frontMatter = {
    title: article.title,
    date: article.date,
    categories: categories.length ? categories : ['未分类'],
    tags
  }

  return `---
${stringify(frontMatter)}---

# ${article.heading || article.title}

${article.body}
`
}

function App() {
  const [active, setActive] = useState('仪表盘')
  const [mobileOpen, setMobileOpen] = useState(false)
    // 文章管理
  const [posts, setPosts] = useState([])
  const [postsLoading, setPostsLoading] = useState(false)
  const [postsMessage, setPostsMessage] = useState('')
  const [editingPost, setEditingPost] = useState(null)
  const [postSaving, setPostSaving] = useState(false)
  const [postDeleting, setPostDeleting] = useState(null)
  const [postTitle, setPostTitle] = useState('')
  const [postContent, setPostContent] = useState('')
  const [postFilename, setPostFilename] = useState('')
  const [postSha, setPostSha] = useState('')
  const [previewMode, setPreviewMode] = useState(false)
  // 文章结构化编辑字段
  const [articleTitle, setArticleTitle] = useState('')
  const [articleDate, setArticleDate] = useState('')
  const [articleCategory, setArticleCategory] = useState('未分类')
  const [articleTags, setArticleTags] = useState('')
  const [articleHeading, setArticleHeading] = useState('')
  const [articleBody, setArticleBody] = useState('')
  const [sessionToken, setSessionToken] = useState(
    sessionStorage.getItem('funbyo_admin_token')
  )
  const [loginError, setLoginError] = useState('')
  const [siteConfig, setSiteConfig] = useState('')
  const [configSha, setConfigSha] = useState('')
  const [configLoading, setConfigLoading] = useState(false)
  const [configSaving, setConfigSaving] = useState(false)
  const [configMessage, setConfigMessage] = useState('')
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  // 个人资料管理
  const [profile, setProfile] = useState({
    title: '',
    author: '',
    subtitle: '',
    description: '',
    avatar: '',
    bio: ''
  })

  const [profileSiteYaml, setProfileSiteYaml] = useState('')
  const [profileThemeYaml, setProfileThemeYaml] = useState('')
  const [profileSiteSha, setProfileSiteSha] = useState('')
  const [profileThemeSha, setProfileThemeSha] = useState('')
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileMessage, setProfileMessage] = useState('')


  // 读取 GitHub 中的真实文章
  const loadPosts = async () => {
    if (!sessionToken) return

    setPostsLoading(true)
    setPostsMessage('')

    try {
      const baseUrl = 'https://funbyo-admin-auth.dfj1116.workers.dev'

      // 第一步：获取文章文件列表
      const listResponse = await fetch(`${baseUrl}/repo/posts`, {
        headers: {
          Authorization: `Bearer ${sessionToken}`
        }
      })

      const listData = await listResponse.json()

      if (!listResponse.ok || !listData.success) {
        throw new Error(listData.error || '获取文章列表失败')
      }

      // 第二步：逐篇读取 Markdown 正文
      const loadedPosts = await Promise.all(
        listData.posts.map(async item => {
          const response = await fetch(
            `${baseUrl}/repo/post?filename=${encodeURIComponent(item.filename)}`,
            {
              headers: {
                Authorization: `Bearer ${sessionToken}`
              }
            }
          )

          const data = await response.json()

          if (!response.ok || !data.success) {
            throw new Error(`读取 ${item.filename} 失败`)
          }

          // 提取 Markdown Front Matter
          const match = data.content.match(
            /^---\s*\r?\n([\s\S]*?)\r?\n---/
          )

          let metadata = {}

          if (match) {
            const doc = parseDocument(match[1])
            metadata = doc.toJS() || {}
          }

          // 解析文章分类
          const categories = metadata.categories || metadata.category || []
          const category = Array.isArray(categories)
            ? categories.join(' / ')
            : String(categories || '未分类')

          // 解析文章日期
          const rawDate = metadata.date
          const date = rawDate instanceof Date
            ? rawDate.toISOString().slice(0, 10)
            : String(rawDate || '').slice(0, 10)

          return {
            filename: item.filename,
            sha: data.sha,
            title: metadata.title || item.filename.replace(/\.md$/, ''),
            category,
            date,
            status: metadata.draft === true ? '草稿' : '已发布',
            size: item.size
          }
        })
      )

      // 按日期倒序排列
      loadedPosts.sort((a, b) => b.date.localeCompare(a.date))

      setPosts(loadedPosts)
      setPostsMessage(`成功读取 ${loadedPosts.length} 篇文章。`)

    } catch (error) {
      setPostsMessage(`读取文章失败：${error.message}`)
    } finally {
      setPostsLoading(false)
    }
  }

  // 新建文章

  const openNewPost = () => {
    setEditingPost('new')
    setPostTitle('')
    setPostFilename('')
    setPostSha('')

    setArticleTitle('')
    setArticleDate(getBeijingTime())
    setArticleCategory('未分类')
    setArticleTags('')
    setArticleHeading('新文章')
    setArticleBody('')

    setPostsMessage('')
  }  

  // 读取已有文章
  
  const openEditPost = async (post) => {
    if (!sessionToken) return

    setPostSaving(true)
    setPostsMessage('')

    try {
      const response = await fetch(
        `https://funbyo-admin-auth.dfj1116.workers.dev/repo/post?filename=${encodeURIComponent(post.filename)}`,
        {
          headers: {
            Authorization: `Bearer ${sessionToken}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || '读取文章失败')
      }

      const article = parseArticle(data.content)

      setEditingPost('edit')
      setPostTitle(article.title)
      setPostFilename(post.filename)
      setPostSha(data.sha)

      setArticleTitle(article.title)
      setArticleDate(article.date)
      setArticleCategory(article.category)
      setArticleTags(article.tags)
      setArticleHeading(article.heading)
      setArticleBody(article.body)

      setPostsMessage('')
    } catch (error) {
      setPostsMessage(`打开文章失败：${error.message}`)
    } finally {
      setPostSaving(false)
    }
  }


  // 删除文章
  const deletePost = async (post) => {
    if (!sessionToken || postDeleting) return

    const confirmed = window.confirm(
      `确定要删除文章「${post.title}」吗？\n\n删除后，这篇文章的 Markdown 源文件将从 GitHub 仓库中移除。`
    )

    if (!confirmed) return

    setPostDeleting(post.filename)
    setPostsMessage('')

    try {
      const response = await fetch(
        'https://funbyo-admin-auth.dfj1116.workers.dev/repo/post',
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${sessionToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            filename: post.filename,
            sha: post.sha
          })
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || '删除文章失败')
      }

      setPostsMessage(`文章「${post.title}」已删除。`)
      await loadPosts()
    } catch (error) {
      setPostsMessage(`删除文章失败：${error.message}`)
    } finally {
      setPostDeleting(null)
    }
  }

  // 保存文章到 GitHub
  const savePost = async () => {
    if (!sessionToken) return

    if (!postFilename.trim()) {
      setPostsMessage('请填写文章文件名。')
      return
    }

    if (!postFilename.trim().endsWith('.md')) {
      setPostsMessage('文章文件名必须以 .md 结尾。')
      return
    }

    if (!articleTitle.trim()) {
      setPostsMessage('请填写文章标题。')
      return
    }

    if (!articleDate.trim()) {
      setPostsMessage('请填写文章日期。')
      return
    }

    if (!articleHeading.trim()) {
      setPostsMessage('请填写正文标题。')
      return
    }

    const markdownContent = generateArticleMarkdown({
      title: articleTitle.trim(),
      date: articleDate.trim(),
      category: articleCategory,
      tags: articleTags,
      heading: articleHeading.trim(),
      body: articleBody
    })

    setPostSaving(true)
    setPostsMessage('')

    try {
      const isNew = editingPost === 'new'

      const response = await fetch(
        `https://funbyo-admin-auth.dfj1116.workers.dev/repo/post`,
        {
          method: isNew ? 'POST' : 'PUT',
          headers: {
            Authorization: `Bearer ${sessionToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            filename: postFilename.trim(),
            content: markdownContent,
            ...(isNew ? {} : { sha: postSha })
          })
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || '保存文章失败')
      }

      setPostsMessage('文章保存成功。')
      setEditingPost(null)
      setPostSha('')
      await loadPosts()

    } catch (error) {
      setPostsMessage(`保存失败：${error.message}`)
    } finally {
      setPostSaving(false)
    }
  }

  const loadProfile = async () => {
    if (!sessionToken) return

    setProfileLoading(true)
    setProfileMessage('')

    try {
      const baseUrl = 'https://funbyo-admin-auth.dfj1116.workers.dev'

      const [siteResponse, themeResponse] = await Promise.all([
        fetch(`${baseUrl}/repo/config`, {
          headers: {
            Authorization: `Bearer ${sessionToken}`
          }
        }),
        fetch(`${baseUrl}/repo/theme-config`, {
          headers: {
            Authorization: `Bearer ${sessionToken}`
          }
        })
      ])

      const [siteData, themeData] = await Promise.all([
        siteResponse.json(),
        themeResponse.json()
      ])

      if (!siteResponse.ok || !siteData.success) {
        throw new Error(siteData.message || '读取网站配置失败')
      }

      if (!themeResponse.ok || !themeData.success) {
        throw new Error(themeData.message || '读取主题配置失败')
      }

      const siteDoc = parseDocument(siteData.content)
      const themeDoc = parseDocument(themeData.content)

      const avatar = themeDoc.get('avatar')
      const aside = themeDoc.get('aside')
      const cardAuthor = aside?.get('card_author')

      setProfile({
        title: siteDoc.get('title') || '',
        author: siteDoc.get('author') || '',
        subtitle: siteDoc.get('subtitle') || '',
        description: siteDoc.get('description') || '',
        avatar: avatar?.get('img') || '',
        bio: cardAuthor?.get('description') || ''
      })

      setProfileSiteYaml(siteData.content)
      setProfileThemeYaml(themeData.content)
      setProfileSiteSha(siteData.sha)
      setProfileThemeSha(themeData.sha)

      setProfileMessage('个人资料读取成功。')
    } catch (error) {
      setProfileMessage(`读取失败：${error.message}`)
    } finally {
      setProfileLoading(false)
    }
  }
  const loadSiteConfig = async () => {
  if (!sessionToken) return

  setConfigLoading(true)
  setConfigMessage('')

  try {
    const response = await fetch(
      'https://funbyo-admin-auth.dfj1116.workers.dev/repo/config',
      {
        headers: {
          Authorization: `Bearer ${sessionToken}`
        }
      }
    )

    const data = await response.json()

    if (!response.ok || !data.success) {
      throw new Error(data.message || '读取配置失败')
    }

    setSiteConfig(data.content)
    setConfigSha(data.sha)
  } catch (error) {
    setConfigMessage(`读取失败：${error.message}`)
  } finally {
    setConfigLoading(false)
  }
}
useEffect(() => {
  if (active === '网站设置' && isAuthenticated) {
    loadSiteConfig()
  }
}, [active, isAuthenticated])
  useEffect(() => {
    if (active === '个人资料' && isAuthenticated) {
      loadProfile()
    }
  }, [active, isAuthenticated])
    // 进入仪表盘或文章管理时，自动读取真实文章
  useEffect(() => {
    if (
      (active === '仪表盘' || active === '文章管理') &&
      isAuthenticated
    ) {
      loadPosts()
    }
  }, [active, isAuthenticated])

  const saveProfile = async () => {
    if (!sessionToken || !profileSiteSha || !profileThemeSha) {
      setProfileMessage('请先重新读取个人资料。')
      return
    }

    setProfileSaving(true)
    setProfileMessage('')

    try {
      const siteDoc = parseDocument(profileSiteYaml)
      const themeDoc = parseDocument(profileThemeYaml)

      siteDoc.set('title', profile.title)
      siteDoc.set('author', profile.author)
      siteDoc.set('subtitle', profile.subtitle)
      siteDoc.set('description', profile.description)

      themeDoc.get('avatar').set('img', profile.avatar)
      themeDoc.get('aside').get('card_author').set('description', profile.bio)

      const baseUrl = 'https://funbyo-admin-auth.dfj1116.workers.dev'

      const siteResponse = await fetch(`${baseUrl}/repo/config`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`
        },
        body: JSON.stringify({
          content: siteDoc.toString(),
          sha: profileSiteSha
        })
      })

      const siteData = await siteResponse.json()

      if (!siteResponse.ok || !siteData.success) {
        throw new Error(siteData.message || '保存网站资料失败')
      }

      setProfileSiteSha(siteData.sha)
      setProfileSiteYaml(siteDoc.toString())

      const themeResponse = await fetch(`${baseUrl}/repo/theme-config`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`
        },
        body: JSON.stringify({
          content: themeDoc.toString(),
          sha: profileThemeSha
        })
      })

      const themeData = await themeResponse.json()

      if (!themeResponse.ok || !themeData.success) {
        throw new Error(
          `网站资料已保存，但主题资料保存失败：${themeData.message || '未知错误'}`
        )
      }

      setProfileThemeSha(themeData.sha)
      setProfileThemeYaml(themeDoc.toString())

      setProfileMessage('个人资料已成功保存到 GitHub！')
    } catch (error) {
      setProfileMessage(`保存失败：${error.message}`)
    } finally {
      setProfileSaving(false)
    }
  }
  const saveSiteConfig = async () => {
  if (!sessionToken || !configSha) {
    setConfigMessage('缺少登录凭证或文件版本信息，请重新读取配置。')
    return
  }

  setConfigSaving(true)
  setConfigMessage('')

  try {
    const response = await fetch(
      'https://funbyo-admin-auth.dfj1116.workers.dev/repo/config',
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`
        },
        body: JSON.stringify({
          content: siteConfig,
          sha: configSha
        })
      }
    )

    const data = await response.json()

    if (!response.ok || !data.success) {
      throw new Error(data.message || '保存失败')
    }

    setConfigSha(data.sha)
    setConfigMessage('保存成功！配置已提交到 GitHub。')
  } catch (error) {
    setConfigMessage(`保存失败：${error.message}`)
  } finally {
    setConfigSaving(false)
  }
}
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1))
    const ticket = params.get('ticket')
    const error = params.get('error')

    if (error) {
      setLoginError('GitHub 登录失败，请重新尝试。')
      window.history.replaceState(null, '', window.location.pathname)
      return
    }

    if (!ticket) return

    window.history.replaceState(null, '', window.location.pathname)

    fetch('https://funbyo-admin-auth.dfj1116.workers.dev/exchange', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ ticket })
    })
      .then(response => {
        if (!response.ok) throw new Error('登录凭证兑换失败')
        return response.json()
      })
      .then(data => {
        sessionStorage.setItem('funbyo_admin_token', data.token)
        setSessionToken(data.token)
      })
      .catch(() => {
        setLoginError('登录验证失败，请重新登录。')
      })
  }, [])
  

  useEffect(() => {
    if (!sessionToken) {
      setIsAuthenticated(false)
      return
    }

    fetch('https://funbyo-admin-auth.dfj1116.workers.dev/me', {
      headers: {
        Authorization: `Bearer ${sessionToken}`
      }
    })
      .then(response => {
        if (!response.ok) throw new Error('会话无效')
        return response.json()
      })
      .then(data => {
        if (data.authenticated) {
          setIsAuthenticated(true)
        } else {
          throw new Error('会话无效')
        }
      })
      .catch(() => {
        sessionStorage.removeItem('funbyo_admin_token')
        setSessionToken(null)
        setIsAuthenticated(false)
      })
  }, [sessionToken])
  const handleLogout = async () => {
    try {
      if (sessionToken) {
        await fetch(
          'https://funbyo-admin-auth.dfj1116.workers.dev/logout',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${sessionToken}`
            }
          }
        )
      }
    } catch (error) {
      console.error('注销请求失败：', error)
    } finally {
      sessionStorage.removeItem('funbyo_admin_token')
      setSessionToken(null)
      setIsAuthenticated(false)
      setPreviewMode(false)
    }
  }

  // 未进入预览模式时，显示登录页面
  if (!isAuthenticated && !previewMode) {
    return (
      <div className="login-page">
        <div className="login-card">
          <div className="login-logo">F</div>
          <div className="login-brand">Funbyo</div>
          <div className="login-subtitle">PERSONAL BLOG ADMINISTRATION</div>

          <h1>欢迎回来</h1>
          <p>登录以管理你的个人博客</p>

           <button
            className="github-login"
            onClick={() => {
              const returnTo = `${window.location.origin}/admin/`

              window.location.href =
                `https://funbyo-admin-auth.dfj1116.workers.dev/login?return_to=${encodeURIComponent(returnTo)}`
            }}
          >
            <span>◉</span>
            使用 GitHub 登录
          </button>

          <div className="login-hint">
  {loginError || '使用 GitHub 账号安全登录'}
</div>

          <button
            className="preview-login"
            onClick={() => setPreviewMode(true)}
          >
            预览管理后台
          </button>

          <div className="login-footer">
            © 2026 Funbyo · Personal Blog
          </div>
        </div>
      </div>
    )
  }

  const Sidebar = () => (
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <div className="brand">
        <div className="brand-logo">F</div>
        <div>
          <div className="brand-name">Funbyo</div>
          <div className="brand-subtitle">ADMIN PANEL</div>
        </div>
        <button className="mobile-close" onClick={() => setMobileOpen(false)}><X size={19}/></button>
      </div>

      <div className="nav-label">工作空间</div>
      <nav>
        {navigation.map(item => {
          const Icon = item.icon
          return (
            <button
              key={item.name}
              className={`nav-item ${active === item.name ? 'active' : ''}`}
              onClick={() => {
                setActive(item.name)
                setMobileOpen(false)
              }}
            >
              <Icon size={18}/>
              <span>{item.name}</span>
              {active === item.name && <ChevronRight size={15} className="nav-arrow"/>}
            </button>
          )
        })}
      </nav>

      <div className="sidebar-bottom">
        <div className="profile-mini">
          <div className="avatar">F</div>
          <div className="profile-info">
            <strong>Funbyo</strong>
            <span>管理员</span>
          </div>
          <Settings size={17}/>
        </div>
        <a href="https://funbyo.github.io/" target="_blank" rel="noreferrer" className="site-link">
          <ExternalLink size={16}/> 查看博客
        </a>
      </div>
    </aside>
  )

  return (
    <div className="app-shell">
      <Sidebar/>
      {mobileOpen && <div className="mobile-overlay" onClick={() => setMobileOpen(false)}/>}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" onClick={() => setMobileOpen(true)}><Menu size={21}/></button>
            <div className="breadcrumb">工作空间 <ChevronRight size={14}/> <strong>{active}</strong></div>
          </div>
          <div className="topbar-right">
            <a href="https://funbyo.github.io/" target="_blank" rel="noreferrer" className="view-site">
              <Eye size={16}/> 访问博客 <ArrowUpRight size={14}/>
            </a>
            <button className="icon-button" aria-label="通知"><Bell size={18}/></button>
            <button
              className="icon-button"
              aria-label="退出登录"
              title="退出登录"
              onClick={handleLogout}
            >
              <LogOut size={18}/>
            </button>
            <div className="top-avatar">F</div>
          </div>
        </header>

        <div className="content">
          <div className="welcome-row">
            <div>
              <div className="eyebrow">PERSONAL BLOG MANAGEMENT</div>
              <h1>{active === '仪表盘' ? '欢迎回来！' : active}</h1>
              <p>管理你的博客内容，记录每一次成长。</p>
            </div>
            <button
              className="primary-button"
              onClick={() => {
                setActive('文章管理')
                openNewPost()
              }}
            >
              <Plus size={17} /> 新建文章
            </button>
          </div>

          {active === '仪表盘' ? (
            <>
              <section className="stats-grid">
                <div className="stat-card">
                  <div className="stat-top"><span>文章总数</span><FileText size={19}/></div>
                  <div className="stat-number">{posts.length.toString().padStart(2, '0')}</div>
                  <div className="stat-foot">包含已发布文章与草稿</div>
                </div>
                <div className="stat-card">
                  <div className="stat-top"><span>已发布</span><Eye size={19}/></div>
                  <div className="stat-number">
  {posts.filter(post => post.status === '已发布').length.toString().padStart(2, '0')}
</div>
                  <div className="stat-foot">公开展示的文章</div>
                </div>
                <div className="stat-card">
                  <div className="stat-top"><span>草稿</span><Clock3 size={19}/></div>
                  <div className="stat-number">
  {posts.filter(post => post.status === '草稿').length.toString().padStart(2, '0')}
</div>
                  <div className="stat-foot">尚未发布的内容</div>
                </div>
                <div className="stat-card">
                  <div className="stat-top"><span>博客访问</span><ArrowUpRight size={19}/></div>
                  <div className="stat-number">—</div>
                  <div className="stat-foot">尚未接入访问统计</div>
                </div>
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>最近文章</h2>
                    <p>查看和管理最近编辑的内容</p>
                  </div>
                  <div className="panel-actions">
                    <button
                      className="text-button"
                      onClick={loadPosts}
                      disabled={postsLoading}
                    >
                      {postsLoading ? '刷新中...' : '刷新'}
                    </button>
                    <button
                      className="text-button"
                      onClick={() => setActive('文章管理')}
                    >
                      全部文章 <ChevronRight size={15}/>
                    </button>
                  </div>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>文章标题</th><th>分类</th><th>更新时间</th><th>状态</th><th></th></tr></thead>
                    <tbody>
                      {postsLoading ? (
                        <tr>
                          <td colSpan="5" className="empty-state">正在读取文章...</td>
                        </tr>
                      ) : posts.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="empty-state">
                            {postsMessage || '暂无文章'}
                          </td>
                        </tr>
                      ) : (
                        posts.slice(0, 5).map(post => (
                          <tr key={post.filename}>
                            <td className="post-title">{post.title}</td>
                            <td>{post.category}</td>
                            <td>{post.date || '—'}</td>
                            <td>
                              <span className={`status ${post.status === '草稿' ? 'draft' : ''}`}>
                                {post.status}
                              </span>
                            </td>
                            <td>
                              <button className="more-button" aria-label="更多">···</button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="quick-grid">
                <button className="quick-card" onClick={() => setActive('文章管理')}>
                  <div className="quick-icon"><FileText size={20}/></div>
                  <strong>写一篇新文章</strong>
                  <span>记录新的想法与经历</span>
                  <ArrowUpRight size={17} className="quick-arrow"/>
                </button>
                <button className="quick-card" onClick={() => setActive('个人资料')}>
                  <div className="quick-icon"><UserRound size={20}/></div>
                  <strong>更新个人资料</strong>
                  <span>修改头像、简介与昵称</span>
                  <ArrowUpRight size={17} className="quick-arrow"/>
                </button>
                <button className="quick-card" onClick={() => setActive('图片管理')}>
                  <div className="quick-icon"><Image size={20}/></div>
                  <strong>管理图片</strong>
                  <span>整理头像与文章封面</span>
                  <ArrowUpRight size={17} className="quick-arrow"/>
                </button>
              </section>
            </>
          ) : active === '网站设置' ? (
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>网站配置</h2>
                  <p>编辑博客根目录下的 _config.yml 文件</p>
                </div>
                <button
                  className="text-button"
                  onClick={loadSiteConfig}
                  disabled={configLoading || configSaving}
                >
                  {configLoading ? '读取中...' : '重新读取'}
                </button>
              </div>

              {configMessage && (
                <p>{configMessage}</p>
              )}

              {configLoading ? (
                <p>正在从 GitHub 读取配置...</p>
              ) : (
                <>
                  <textarea
                    value={siteConfig}
                    onChange={event => setSiteConfig(event.target.value)}
                    spellCheck={false}
                    rows={24}
                    style={{
                      width: '100%',
                      padding: '14px',
                      border: '1px solid var(--border-color, #ddd)',
                      borderRadius: '8px',
                      fontFamily: 'Consolas, monospace',
                      fontSize: '13px',
                      lineHeight: 1.6,
                      resize: 'vertical',
                      boxSizing: 'border-box'
                    }}
                    placeholder="配置内容将在这里显示..."
                  />

                  <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      className="primary-button"
                      onClick={saveSiteConfig}
                      disabled={configSaving || configLoading || !configSha}
                    >
                      {configSaving ? '保存中...' : '保存网站配置'}
                    </button>
                  </div>
                </>
              )}
            </section>

          ) : active === '文章管理' ? (
            <section className="panel">
              {editingPost ? (
                <>
                  <div className="panel-heading">
                    <div>
                      <h2>{editingPost === 'new' ? '新建文章' : '编辑文章'}</h2>
                      <p>编辑 Markdown 文件并保存到 GitHub</p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => setEditingPost(null)}
                      disabled={postSaving}
                    >
                      返回列表
                    </button>
                  </div>

                  {postsMessage && <p>{postsMessage}</p>}

                  <div style={{ display: 'grid', gap: '18px' }}>
                    <label>
                      <strong>文章文件名</strong>
                      <input
                        value={postFilename}
                        onChange={event => setPostFilename(event.target.value)}
                        placeholder="例如：my-first-post.md"
                        disabled={editingPost === 'edit'}
                      />
                    </label>

                    <label>
                      <strong>文章标题</strong>
                      <input
                        value={articleTitle}
                        onChange={event => setArticleTitle(event.target.value)}
                        placeholder="请输入文章标题"
                      />
                    </label>

                    <label>
                      <strong>发布日期（北京时间）</strong>
                      <input
                        value={articleDate}
                        onChange={event => setArticleDate(event.target.value)}
                        placeholder="2026-12-05 15:30:00"
                      />
                    </label>

                    <label>
                      <strong>文章分类</strong>
                      <input
                        value={articleCategory}
                        onChange={event => setArticleCategory(event.target.value)}
                        placeholder="多个分类用 / 分隔"
                      />
                    </label>

                    <label>
                      <strong>文章标签</strong>
                      <input
                        value={articleTags}
                        onChange={event => setArticleTags(event.target.value)}
                        placeholder="多个标签用英文逗号分隔"
                      />
                    </label>

                    <label>
                      <strong>正文标题</strong>
                      <input
                        value={articleHeading}
                        onChange={event => setArticleHeading(event.target.value)}
                        placeholder="请输入正文标题"
                      />
                    </label>

                    <label>
                      <strong>正文内容（支持 Markdown）</strong>
                      <textarea
                        value={articleBody}
                        onChange={event => setArticleBody(event.target.value)}
                        rows={18}
                        placeholder="在这里开始写作，支持 Markdown 语法..."
                        style={{
                          width: '100%',
                          fontFamily: 'monospace',
                          lineHeight: '1.7',
                          resize: 'vertical'
                        }}
                      />
                    </label>


                    <div style={{
                      display: 'flex',
                      gap: '12px',
                      justifyContent: 'flex-end'
                    }}>
                      <button
                        className="text-button"
                        onClick={() => setEditingPost(null)}
                        disabled={postSaving}
                      >
                        取消
                      </button>
                      <button
                        className="text-button"
                        onClick={savePost}
                        disabled={postSaving}
                      >
                        {postSaving ? '保存中...' : '保存文章'}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="panel-heading">
                    <div>
                      <h2>文章管理</h2>
                      <p>管理 GitHub 仓库中的 Markdown 文章</p>
                    </div>
                    <div className="panel-actions">
                      <button
                        className="text-button"
                        onClick={loadPosts}
                        disabled={postsLoading}
                      >
                        {postsLoading ? '刷新中...' : '刷新'}
                      </button>
                      <button
                        className="text-button"
                        onClick={openNewPost}
                      >
                        + 新建文章
                      </button>
                    </div>
                  </div>

                  {postsMessage && <p>{postsMessage}</p>}

                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>文章标题</th>
                          <th>分类</th>
                          <th>日期</th>
                          <th>状态</th>
                          <th>操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {postsLoading ? (
                          <tr>
                            <td colSpan="5" className="empty-state">
                              正在读取文章...
                            </td>
                          </tr>
                        ) : posts.length === 0 ? (
                          <tr>
                            <td colSpan="5" className="empty-state">
                              暂无文章，点击右上角新建文章。
                            </td>
                          </tr>
                        ) : (
                          posts.map(post => (
                            <tr key={post.filename}>
                              <td className="post-title">{post.title}</td>
                              <td>{post.category}</td>
                              <td>{post.date || '—'}</td>
                              <td>
                                <span className={`status ${post.status === '草稿' ? 'draft' : ''}`}>
                                  {post.status}
                                </span>
                              </td>

                              <td>
                                <div style={{
                                  display: 'flex',
                                  gap: '10px',
                                  alignItems: 'center'
                                }}>
                                  <button
                                    className="text-button"
                                    onClick={() => openEditPost(post)}
                                    disabled={postSaving || postDeleting}
                                  >
                                    编辑
                                  </button>
                                  <button
                                    className="text-button"
                                    onClick={() => deletePost(post)}
                                    disabled={postSaving || postDeleting}
                                    style={{ color: '#e05252' }}
                                  >
                                    {postDeleting === post.filename ? '删除中...' : '删除'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          ) : active === '个人资料' ? (
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>个人资料</h2>
                  <p>修改博客标题、作者信息、头像和个人简介</p>
                </div>
                <button
                  className="text-button"
                  onClick={loadProfile}
                  disabled={profileLoading || profileSaving}
                >
                  {profileLoading ? '读取中...' : '重新读取'}
                </button>
              </div>

              {profileMessage && (
                <p>{profileMessage}</p>
              )}

              {profileLoading ? (
                <p>正在从 GitHub 读取个人资料...</p>
              ) : (
                <>
                  <div style={{ display: 'grid', gap: '18px' }}>
                    <label>
                      <strong>博客标题</strong>
                      <input
                        value={profile.title}
                        onChange={event => setProfile({ ...profile, title: event.target.value })}
                        placeholder="例如：Funbyo"
                      />
                    </label>

                    <label>
                      <strong>作者名称</strong>
                      <input
                        value={profile.author}
                        onChange={event => setProfile({ ...profile, author: event.target.value })}
                        placeholder="你的作者名称"
                      />
                    </label>

                    <label>
                      <strong>博客副标题</strong>
                      <input
                        value={profile.subtitle}
                        onChange={event => setProfile({ ...profile, subtitle: event.target.value })}
                        placeholder="介绍一下你的博客"
                      />
                    </label>

                    <label>
                      <strong>网站描述</strong>
                      <textarea
                        value={profile.description}
                        onChange={event => setProfile({ ...profile, description: event.target.value })}
                        rows={3}
                        placeholder="网站描述"
                      />
                    </label>

                    <label>
                      <strong>头像图片地址</strong>
                      <input
                        value={profile.avatar}
                        onChange={event => setProfile({ ...profile, avatar: event.target.value })}
                        placeholder="/img/avatar.png"
                      />
                    </label>

                    {profile.avatar && (
                      <div>
                        <strong>头像预览</strong>
                        <div style={{ marginTop: '10px' }}>
                          <img
                            src={profile.avatar}
                            alt="头像预览"
                            style={{
                              width: '88px',
                              height: '88px',
                              borderRadius: '50%',
                              objectFit: 'cover',
                              border: '1px solid var(--border-color, #ddd)'
                            }}
                          />
                        </div>
                      </div>
                    )}

                    <label>
                      <strong>个人简介</strong>
                      <textarea
                        value={profile.bio}
                        onChange={event => setProfile({ ...profile, bio: event.target.value })}
                        rows={4}
                        placeholder="介绍一下自己"
                      />
                    </label>
                  </div>

                  <div style={{ marginTop: '22px', display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      className="primary-button"
                      onClick={saveProfile}
                      disabled={profileSaving || profileLoading || !profileSiteSha || !profileThemeSha}
                    >
                      {profileSaving ? '保存中...' : '保存个人资料'}
                    </button>
                  </div>
                </>
              )}
            </section>
          ) : (
            <section className="panel placeholder-panel">
              <div className="placeholder-icon">
                {(() => {
                  const Icon = navigation.find(item => item.name === active)?.icon || Settings
                  return <Icon size={28}/>
                })()}
              </div>
              <h2>{active}</h2>
              <p>这个模块的界面将在后续步骤中逐步实现。</p>
              <span className="coming-soon">COMING SOON</span>
            </section>
          )}

          <footer>© 2026 Funbyo · Built for personal use</footer>
        </div>
      </main>
    </div>
  )
}

export default App
