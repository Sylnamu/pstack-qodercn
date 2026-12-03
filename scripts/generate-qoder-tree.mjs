#!/usr/bin/env node
// 把 upstream/pstack 渲染成 Qoder 插件树 dist/pstack：
// 复制技能/代理/指南/automations，应用 harness/overrides 整文件改写（校验上游基线），
// 给用到 Cursor 词的 SKILL.md 注入“先读映射表”行，改写指向树外上游文件的链接，
// 生成 .qoder-plugin/plugin.json。--check 只比较不写盘。
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, rmSync, statSync, mkdirSync, writeFileSync, chmodSync } from 'node:fs'
import { dirname, join, posix, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const UP = join(ROOT, 'upstream', 'pstack')
const OUT = join(ROOT, 'dist', 'pstack')
const HARNESS = join(ROOT, 'harness')
const TEMPLATES = join(ROOT, 'templates')
const ADAPTER_SRC = join(HARNESS, 'qoder.md')
const ADAPTER = 'docs/harness/qoder.md'
const CLAUDE_ADAPTER = 'docs/harness/claude-code.md'
const GUIDE = 'docs/guide'
const GITHUB = 'https://github.com/cursor/plugins'
const COMMAND = 'node scripts/generate-qoder-tree.mjs'
const LINK = /\]\(([^)\s]+)\)/g
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

// Cursor 侧触发词：技能里用到任意一个，就要在 SKILL.md 注入映射表指引。
// key 必须能在 harness/qoder.md 里找到对应行（大小写不敏感）。
export const TERMS = [
  { key: '`Task`', re: /`Task`|\bTask (tool|subagent|call)/ },
  { key: '`AskQuestion`', re: /AskQuestion/ },
  { key: 'todolist', re: /\btodo ?list\b/i },
  { key: 'generalPurpose', re: /generalPurpose/ },
  { key: 'poteto-agent', re: /poteto-agent/ },
  { key: 'comment-sicko', re: /comment-sicko/ },
  { key: '`readonly: true`', re: /readonly: (true|false)|readonly\/Ask/ },
  { key: '`environment: "cloud"`', re: /environment: "(cloud|local)"/ },
  { key: 'cloud_base_branch', re: /cloud_base_branch/ },
  { key: '`run_in_background: true`', re: /run_in_background/ },
  { key: '`resume`', re: /`resume`/ },
  { key: '`file_attachments`', re: /file_attachments/ },
  { key: 'claude-', re: /\bclaude-[a-z]+-\d/ },
  { key: 'grok-', re: /\bgrok-\d/ },
  { key: 'gpt-', re: /\bgpt-\d/ },
  { key: 'inherit-parent', re: /inherit-parent/ },
  { key: 'pstack-models.mdc', re: /pstack-models\.mdc/ },
  { key: '.cursor/skills/', re: /\.cursor\/skills/ },
  { key: '~/.cursor/plugins/', re: /\.cursor\/plugins|\.cursor-plugin/ },
  { key: '.cursor/rules/', re: /\.cursor\/rules|always-applied rule/ },
  { key: 'agent-transcripts', re: /agent-transcripts|\.cursor\/projects/ },
  { key: 'Cursor-only features', re: /Bugbot|Cursor [Aa]utomation|cursor\.(sh|com)\/automations|[Cc]loud [Aa]gent|built-in PR tool/ },
  { key: 'Custom Mode', re: /Custom Mode/ },
  { key: '/loop', re: /\/loop/ },
  { key: '/add-plugin', re: /\/add-plugin/ },
  { key: 'create-skill', re: /create-skill/ },
  { key: 'cursor-team-kit', re: /cursor-team-kit/ },
  { key: '/deslop', re: /\/deslop/ },
  { key: 'control-ui', re: /control-ui/ },
  { key: 'control-cli', re: /control-cli/ },
  { key: '/in-cloud', re: /\/in-cloud/ },
  { key: 'cloud subagent', re: /cloud subagent/i },
  { key: 'Grok Bot', re: /Grok Bot/ },
  { key: 'Application Support/Cursor', re: /Application Support\/Cursor/ },
  { key: 'state.vscdb', re: /state\.vscdb/ },
  { key: 'Cursor Project', re: /Cursor Project/ },
]

const INJECT =
  `In Qoder, read [the Qoder adapter](../../${ADAPTER}) once per session before you follow this skill. ` +
  'It maps the Cursor names in pstack skills to Qoder.'

// Qoder 不接受的 frontmatter 字段；agents 另去 Cursor 模型相关字段。
const STRIP_COMMON = ['icon', 'color', 'paths']
const STRIP_AGENT = ['model', 'is_background']

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  if (entry.name === '.DS_Store' || entry.name === 'node_modules') return []
  const path = join(dir, entry.name)
  return entry.isDirectory() ? walk(path) : [path]
})

const read = (path) => ({ bytes: readFileSync(path), executable: (statSync(path).mode & 0o111) !== 0 })
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const rel = (path) => relative(UP, path).split('\\').join('/')

function stripFrontmatterKeys(text, keys) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (!match) return text
  const lines = match[1].split(/\r?\n/)
  const kept = []
  let skipping = false
  for (const line of lines) {
    const key = line.match(/^([A-Za-z0-9_-]+):/)?.[1]
    if (key) skipping = keys.includes(key)
    else if (!/^\s/.test(line)) skipping = false
    if (!skipping) kept.push(line)
  }
  return text.replace(match[0], `---\n${kept.join('\n')}\n---`)
}

export function render() {
  const problems = []
  const pin = JSON.parse(readFileSync(join(ROOT, 'upstream.pin.json'), 'utf8'))
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
  const manifest = JSON.parse(readFileSync(join(HARNESS, 'overrides', 'manifest.json'), 'utf8'))
  const expectedVersion = `${pin.version}-qoder.`
  if (!pkg.version.startsWith(expectedVersion)) {
    problems.push(`package.json version ${pkg.version} does not start with ${expectedVersion}`)
  }

  // 2.4 改写基线：先比对清单记录的上游 sha256，不符则要求人工重并。
  for (const entry of manifest.files) {
    const source = join(UP, entry.path)
    const override = join(HARNESS, 'overrides', entry.path)
    if (!existsSync(override)) {
      problems.push(`override missing: harness/overrides/${entry.path}`)
      continue
    }
    if (entry.baseSha256 == null) continue
    if (!existsSync(source)) {
      problems.push(`re-merge ${entry.path}: upstream file is gone`)
      continue
    }
    const actual = sha256(readFileSync(source))
    if (actual !== entry.baseSha256) {
      problems.push(`re-merge ${entry.path}: base sha256 is ${actual}, manifest records ${entry.baseSha256}`)
    }
  }

  // 复制：技能、代理、指南、automations、Claude Code 适配层；README 与映射表来自端口源。
  const copies = [
    ...walk(join(UP, 'skills')),
    ...walk(join(UP, 'agents')),
    ...walk(join(UP, GUIDE)),
    ...walk(join(UP, 'automations')),
    join(UP, CLAUDE_ADAPTER),
  ]
  const files = new Map(copies.map((path) => [rel(path), read(path)]))
  files.set('README.md', read(join(TEMPLATES, 'README.md')))
  files.set(ADAPTER, read(ADAPTER_SRC))
  files.set('LICENSE', read(join(UP, 'LICENSE')))

  // 应用整文件改写；新增文件（baseSha256 为 null）直接加入。
  for (const entry of manifest.files) {
    const override = join(HARNESS, 'overrides', entry.path)
    if (!existsSync(override)) continue
    files.set(entry.path, read(override))
  }

  // 打包转换：裁剪 Qoder 不接受的 frontmatter 字段。
  for (const [path, entry] of files) {
    if (!path.endsWith('.md') || !entry.bytes.toString('utf8').startsWith('---')) continue
    const keys = path.startsWith('agents/') ? [...STRIP_COMMON, ...STRIP_AGENT] : STRIP_COMMON
    const text = stripFrontmatterKeys(entry.bytes.toString('utf8'), keys)
    if (text !== entry.bytes.toString('utf8')) files.set(path, { ...entry, bytes: Buffer.from(text) })
  }

  // 覆盖率扫描与注入：按技能目录统计最终内容用到的 Cursor 词。
  const adapterText = files.get(ADAPTER).bytes.toString('utf8').toLowerCase()
  const users = new Map()
  const skillNames = []
  for (const name of readdirSync(join(UP, 'skills'))) {
    if (!existsSync(join(UP, 'skills', name, 'SKILL.md'))) continue
    skillNames.push(name)
    const prefix = `skills/${name}/`
    const used = new Set()
    for (const [path, entry] of files) {
      if (!path.startsWith(prefix) || !path.endsWith('.md')) continue
      const text = entry.bytes.toString('utf8')
      for (const term of TERMS) if (term.re.test(text)) used.add(term.key)
    }
    for (const key of used) users.set(key, [...(users.get(key) ?? []), name])
    const skillPath = `${prefix}SKILL.md`
    const text = files.get(skillPath).bytes.toString('utf8')
    if (used.size > 0) {
      if (!/^# /m.test(text)) problems.push(`${skillPath} uses Cursor names but has no H1`)
      else if (!text.includes(`docs/harness/qoder.md`)) {
        files.set(skillPath, { ...files.get(skillPath), bytes: Buffer.from(text.replace(/^(# .*)\r?\n+/m, `$1\n\n${INJECT}\n\n`)) })
      }
    }
    // 2.2 名称检查。
    const name2 = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1].match(/^name:(.*)$/m)?.[1].trim().replace(/^(["'])(.*)\1$/, '$2')
    if (name2 !== name) problems.push(`skills/${name}/SKILL.md has name ${JSON.stringify(name2 ?? '')}, not its folder name ${name}`)
    if (!SKILL_NAME.test(name) || name.length > 64) problems.push(`skills/${name} is not lowercase words joined by hyphens, at most 64 characters`)
  }
  for (const [key, using] of users) {
    if (!adapterText.includes(key.toLowerCase())) {
      problems.push(`Qoder adapter has no row containing ${key}, used by ${using.join(', ')}`)
    }
  }

  // 链接改写与悬空检查：树内保留；指向树外上游文件改 GitHub；其余失败。
  const within = (target) => files.has(target) || [...files.keys()].some((key) => key.startsWith(`${target}/`))
  for (const [path, entry] of files) {
    if (!path.endsWith('.md')) continue
    const text = entry.bytes.toString('utf8').replace(LINK, (link, href) => {
      const target = href.replace(/[#?].*/, '')
      if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target)) return link
      const resolved = posix.join(posix.dirname(path), target).replace(/\/$/, '')
      if (within(resolved)) return link
      if (resolved === '..' || resolved.startsWith('../')) {
        problems.push(`${path} links to ${href}, which leaves the upstream tree`)
        return link
      }
      if (existsSync(join(UP, resolved))) {
        const kind = statSync(join(UP, resolved)).isDirectory() ? 'tree' : 'blob'
        const anchor = href.slice(href.search(/[#?]|$/))
        return `](${GITHUB}/${kind}/main/pstack/${resolved}${anchor})`
      }
      problems.push(`${path} links to ${href}, which is not in the tree or upstream`)
      return link
    })
    if (text !== entry.bytes.toString('utf8')) files.set(path, { ...entry, bytes: Buffer.from(text) })
  }
  for (const [path, entry] of files) {
    if (!path.endsWith('.md')) continue
    for (const [, href] of entry.bytes.toString('utf8').matchAll(LINK)) {
      const target = href.replace(/[#?].*/, '')
      if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target)) continue
      const resolved = posix.join(posix.dirname(path), target).replace(/\/$/, '')
      if (!within(resolved)) problems.push(`${path} links to ${href}, which is not in the tree`)
    }
  }

  // 2.3 打包清单：版本取 package.json，校验前缀；其余字段沿用模板。
  const plugin = JSON.parse(readFileSync(join(TEMPLATES, 'plugin.json'), 'utf8'))
  plugin.version = pkg.version
  files.set('.qoder-plugin/plugin.json', { bytes: Buffer.from(`${JSON.stringify(plugin, null, 2)}\n`), executable: false })

  const injected = skillNames.filter((name) => files.get(`skills/${name}/SKILL.md`).bytes.toString('utf8').includes(INJECT)).length
  return { files, problems, skills: skillNames.length, injected, overrides: manifest.files.length }
}

// 内存渲染结果与 dist/pstack 逐文件比较，返回不一致的路径列表。
export function drifts(result, outDir = OUT) {
  const onDisk = new Map(existsSync(outDir) ? walk(outDir).map((path) => [relative(outDir, path).split('\\').join('/'), read(path)]) : [])
  return [...new Set([...result.files.keys(), ...onDisk.keys()])].sort().filter((path) => {
    const [want, have] = [result.files.get(path), onDisk.get(path)]
    return !want || !have || !want.bytes.equals(have.bytes) || want.executable !== have.executable
  })
}

function main() {
  const result = render()
  for (const problem of result.problems) console.log(`FAIL ${problem}`)
  if (result.problems.length > 0) process.exit(1)

  if (process.argv.includes('--check')) {
    const drifted = drifts(result)
    if (drifted.length > 0) {
      for (const path of drifted.slice(0, 20)) console.log(`dist/pstack/${path}`)
      console.log(`dist/pstack is out of date. Run \`${COMMAND}\` and commit the result.`)
      process.exit(1)
    }
    console.log('dist/pstack is up to date.')
    return
  }

  rmSync(OUT, { recursive: true, force: true })
  for (const [path, { bytes, executable }] of result.files) {
    const dest = join(OUT, ...path.split('/'))
    mkdirSync(dirname(dest), { recursive: true })
    writeFileSync(dest, bytes)
    chmodSync(dest, executable ? 0o755 : 0o644)
  }
  console.log(`${result.skills} skills, ${result.injected} SKILL.md files with the adapter line, ${result.overrides} overrides applied.`)
}

if (process.argv[1] && relative(process.argv[1], fileURLToPath(import.meta.url)) === '') main()
