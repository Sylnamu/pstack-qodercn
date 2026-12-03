#!/usr/bin/env node
// 同步上游快照。
// 默认模式：按 upstream.pin.json 的固定 commit 下载 codeload tarball，只解出 pstack/ 到 upstream/pstack/，
// 逐文件校验 sha256，并写入 upstream/README.md 警示。整体目录每次重建，保证与 tarball 逐字节一致。
// --latest：先比较上游 main 与固定 commit；有新提交则更新 upstream/、upstream.pin.json（必要时更新
// package.json 版本），重新生成 dist/ 并运行检查。无变化时退出 0。
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const upstreamDir = path.join(repoRoot, 'upstream')
const pinPath = path.join(repoRoot, 'upstream.pin.json')
const pkgPath = path.join(repoRoot, 'package.json')
const generateScript = path.join(repoRoot, 'scripts', 'generate-qoder-tree.mjs')
const checkScript = path.join(repoRoot, 'scripts', 'check.mjs')
const apiHeaders = {
  accept: 'application/vnd.github+json',
  'user-agent': 'pstack-qodercn-sync',
  ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
}

function fail(message) {
  console.error(`sync 失败：${message}`)
  process.exit(1)
}

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex')
}

function cstr(buf, start, len) {
  let end = start
  const max = start + len
  while (end < max && buf[end] !== 0) end++
  return buf.subarray(start, end).toString('utf8')
}

function parseOctal(buf, start, len) {
  const field = buf.subarray(start, start + len)
  if (field[0] & 0x80) throw new Error('不支持 base-256 数值字段')
  const s = field.toString('latin1').replace(/[\0 ]+$/, '').trim()
  if (s === '') return 0
  if (!/^[0-7]+$/.test(s)) throw new Error(`tar 头数值字段非法：${JSON.stringify(s)}`)
  return parseInt(s, 8)
}

function verifyTarChecksum(header) {
  const stored = parseOctal(header, 148, 8)
  let sum = 0
  for (let i = 0; i < 512; i++) {
    sum += i >= 148 && i < 156 ? 0x20 : header[i]
  }
  if (sum !== stored) throw new Error('tar 头校验和不符')
}

function parsePaxRecords(buf) {
  const records = {}
  let i = 0
  while (i < buf.length) {
    let sp = i
    while (sp < buf.length && buf[sp] !== 0x20) sp++
    if (sp === buf.length) throw new Error('pax 记录不完整')
    const len = Number(buf.subarray(i, sp).toString('latin1'))
    if (!Number.isInteger(len) || len <= 0 || i + len > buf.length) {
      throw new Error(`pax 记录长度非法：${len}`)
    }
    if (buf[i + len - 1] !== 0x0a) throw new Error('pax 记录缺少结尾换行')
    const body = buf.subarray(sp + 1, i + len - 1)
    const eq = body.indexOf(0x3d)
    if (eq <= 0) throw new Error('pax 记录缺少 key=')
    records[body.subarray(0, eq).toString('utf8')] = body.subarray(eq + 1).toString('utf8')
    i += len
  }
  return records
}

function parseTar(buf) {
  const entries = []
  let off = 0
  let pax = null
  while (off + 512 <= buf.length) {
    const header = buf.subarray(off, off + 512)
    if (header.every((b) => b === 0)) break
    verifyTarChecksum(header)
    const type = String.fromCharCode(header[156])
    const size = parseOctal(header, 124, 12)
    const dataStart = off + 512
    const dataEnd = dataStart + size
    if (dataEnd > buf.length) throw new Error('tar 数据区截断')
    off = dataStart + Math.ceil(size / 512) * 512

    if (type === 'x') {
      pax = parsePaxRecords(buf.subarray(dataStart, dataEnd))
      continue
    }
    if (type === 'g') continue

    let entryPath = cstr(header, 0, 100)
    const magic = cstr(header, 257, 6)
    const prefix = cstr(header, 345, 155)
    if (magic === 'ustar' && prefix) entryPath = `${prefix}/${entryPath}`
    if (pax?.path) entryPath = pax.path
    pax = null

    entries.push({ type, path: entryPath, data: buf.subarray(dataStart, dataEnd) })
  }
  return entries
}

// 解出 tarball 中 pstack/ 下的文件，并从 pstack/plugin.json 读取上游版本。
function extractPstack(tgz) {
  let entries
  try {
    entries = parseTar(tgz)
  } catch (err) {
    fail(`解析 tar 失败：${err.message}`)
  }
  if (entries.length === 0) fail('tarball 中没有任何条目。')

  const paths = entries.map((e) => e.path.replace(/\/+$/, ''))
  const tops = new Set(paths.filter((p) => p.includes('/')).map((p) => p.split('/')[0]))
  if (tops.size !== 1) fail(`tarball 顶层目录不唯一：${[...tops].join('、') || '（无）'}`)
  const top = [...tops][0]

  const pstackRoot = `${top}/pstack`
  const pstackPrefix = `${pstackRoot}/`
  const scoped = entries.filter((e, i) => paths[i] === pstackRoot || paths[i].startsWith(pstackPrefix))
  if (!scoped.some((e) => e.type === '0' || e.type === '\0' || e.type === '7')) {
    fail(`tarball 中没有 ${pstackPrefix} 下的文件。`)
  }

  const files = []
  for (const entry of scoped) {
    const entryPath = entry.path.replace(/\/+$/, '')
    if (entryPath === pstackRoot) continue
    const rel = entryPath.slice(pstackPrefix.length)
    const segments = rel.split('/')
    if (segments.some((s) => s === '' || s === '.' || s === '..')) {
      fail(`tar 条目路径不安全：${rel}`)
    }
    if (entry.type === '5') continue
    if (entry.type === '0' || entry.type === '\0' || entry.type === '7') {
      files.push({ rel, data: entry.data })
      continue
    }
    const kind = { '1': '硬链接', '2': '符号链接' }[entry.type] ?? `类型 ${JSON.stringify(entry.type)}`
    fail(`tar 里出现不支持的条目（${kind}）：${rel}。若上游新增，需要让同步脚本显式处理。`)
  }

  const manifest = files.find((f) => f.rel === 'plugin.json')
  if (!manifest) fail('tarball 中缺少 pstack/plugin.json，无法读取上游版本。')
  let version
  try {
    version = JSON.parse(manifest.data.toString('utf8')).version
  } catch (err) {
    fail(`解析 pstack/plugin.json 失败：${err.message}`)
  }
  if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) {
    fail(`pstack/plugin.json 的 version 不是 x.y.z：${JSON.stringify(version)}。需要人工确认版本方案。`)
  }
  return { files, version }
}

async function downloadTarball(repo, commit) {
  const url = `https://codeload.github.com/${repo}/tar.gz/${commit}`
  console.log(`下载 ${url}`)
  let res
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(120_000) })
  } catch (err) {
    fail(`下载失败（${err.cause?.code ?? err.name}）。检查网络后重试。`)
  }
  if (!res.ok) fail(`下载失败：HTTP ${res.status} ${res.statusText}。`)
  return Buffer.from(await res.arrayBuffer())
}

async function fetchLatestCommit(repo, branch = 'main') {
  let res
  try {
    res = await fetch(`https://api.github.com/repos/${repo}/commits/${branch}`, {
      headers: apiHeaders,
      signal: AbortSignal.timeout(30_000),
    })
  } catch (err) {
    fail(`查询上游 ${branch} 失败（${err.cause?.code ?? err.name}）。检查网络后重试。`)
  }
  if (res.status === 403 || res.status === 429) {
    fail('GitHub API 限流或拒绝访问。设置 GITHUB_TOKEN 环境变量后重试。')
  }
  if (!res.ok) fail(`查询上游 ${branch} 失败：HTTP ${res.status} ${res.statusText}。`)
  const data = await res.json()
  if (!data.sha) fail('GitHub API 响应缺少 commit sha。')
  return { sha: data.sha, message: data.commit?.message?.split('\n')[0] ?? '' }
}

async function describeRange(repo, from, to) {
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/compare/${from}...${to}`, {
      headers: apiHeaders,
      signal: AbortSignal.timeout(30_000),
    })
    if (!res.ok) return null
    const data = await res.json()
    return {
      total: data.total_commits,
      commits: (data.commits ?? []).map((c) => `- ${c.sha.slice(0, 7)} ${c.commit.message.split('\n')[0]}`),
    }
  } catch {
    return null
  }
}

// 重建 upstream/：目录整体替换，逐文件回读校验 sha256，再写 file-sha256.json 与 README。
async function writeSnapshot(files, pin) {
  await rm(upstreamDir, { recursive: true, force: true })
  const pstackDir = path.join(upstreamDir, 'pstack')
  await mkdir(pstackDir, { recursive: true })

  const hashes = {}
  for (const { rel, data } of files) {
    const dest = path.join(pstackDir, ...rel.split('/'))
    await mkdir(path.dirname(dest), { recursive: true })
    await writeFile(dest, data)
    const onDisk = await readFile(dest)
    if (sha256(onDisk) !== sha256(data)) fail(`写入后 sha256 不一致：${rel}`)
    hashes[rel] = sha256(data)
  }

  const sorted = Object.fromEntries(Object.keys(hashes).sort().map((key) => [key, hashes[key]]))
  await writeFile(path.join(upstreamDir, 'file-sha256.json'), `${JSON.stringify(sorted, null, 2)}\n`)

  const readme = `# upstream 快照，请勿手改

本目录由 \`npm run sync\` 从上游 tarball 生成：

- 来源：\`${pin.repo}\` commit \`${pin.commit}\`（版本 ${pin.version}）
- 校验：tarball 整体 sha256 与每个文件 sha256 均已比对通过
- \`pstack/\` 与 tarball 解出的内容逐字节一致，下一次同步会整体重建此目录
- \`file-sha256.json\` 记录每个文件的 sha256，\`npm run check\` 用它发现树被手改

要改变 Qoder 端口的行为，改 \`harness/\` 或 \`templates/\`；要升级上游，更新 \`upstream.pin.json\` 后重新运行 \`npm run sync\`。
`
  await writeFile(path.join(upstreamDir, 'README.md'), readme)
  return files.length
}

function runNodeStep(script, label) {
  const res = spawnSync(process.execPath, [script], { cwd: repoRoot, stdio: 'inherit' })
  if (res.error) fail(`${label}无法启动：${res.error.message}`)
  if (res.status !== 0) {
    console.error(`sync 失败：${label} 未通过（退出码 ${res.status}）。按上方 FAIL 修复后重跑。`)
    process.exit(res.status ?? 1)
  }
}

async function syncPinned(pin) {
  const tarball = await downloadTarball(pin.repo, pin.commit)
  const gotHash = sha256(tarball)
  if (gotHash !== pin.tarball_sha256) {
    fail(
      `tarball sha256 不符：期望 ${pin.tarball_sha256}，实际 ${gotHash}。` +
        '下载可能被截断，重试；若上游重打了该 commit 的 tarball，需核对 upstream.pin.json。',
    )
  }
  console.log(`tarball sha256 校验通过：${gotHash}`)

  let tgz
  try {
    tgz = gunzipSync(tarball, { maxOutputLength: 256 * 1024 * 1024 })
  } catch (err) {
    fail(`解压 tar.gz 失败：${err.message}`)
  }

  const { files, version } = extractPstack(tgz)
  if (version !== pin.version) {
    fail(`快照版本 ${version} 与 upstream.pin.json 记录的 ${pin.version} 不符。核对 pin 后重试。`)
  }
  const count = await writeSnapshot(files, pin)
  console.log(
    `sync 完成：${pin.repo}@${pin.version}（${pin.commit.slice(0, 7)}）解出 ${count} 个文件到 upstream/pstack/，` +
      '逐文件 sha256 校验通过；已写入 upstream/README.md。',
  )
}

async function syncLatest(pin) {
  const head = await fetchLatestCommit(pin.repo)
  if (head.sha === pin.commit) {
    console.log(`上游无新提交：${pin.repo}@${pin.version} 已固定在 ${pin.commit.slice(0, 7)}。`)
    return
  }
  console.log(`上游有新提交：${pin.commit.slice(0, 7)} -> ${head.sha.slice(0, 7)}（${head.message}）`)

  const range = await describeRange(pin.repo, pin.commit, head.sha)
  if (range) {
    console.log(`本次同步包含 ${range.total} 个提交：`)
    for (const line of range.commits.slice(0, 20)) console.log(line)
    if (range.total > range.commits.length) {
      console.log(`- ……其余 ${range.total - range.commits.length} 个提交见 GitHub 比较页`)
    }
  } else {
    console.log('无法通过 API 获取提交范围（限流或范围过大）；可在 PR 正文手工补范围。')
  }

  const tarball = await downloadTarball(pin.repo, head.sha)
  let tgz
  try {
    tgz = gunzipSync(tarball, { maxOutputLength: 256 * 1024 * 1024 })
  } catch (err) {
    fail(`解压 tar.gz 失败：${err.message}`)
  }
  const { files, version } = extractPstack(tgz)

  const pkg = JSON.parse(await readFile(pkgPath, 'utf8'))
  if (!pkg.version.startsWith(`${version}-qoder.`)) {
    const previous = pkg.version
    pkg.version = `${version}-qoder.1`
    await writeFile(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`)
    console.log(`package.json 版本更新：${previous} -> ${pkg.version}`)
  }

  const nextPin = { repo: pin.repo, commit: head.sha, version, tarball_sha256: sha256(tarball) }
  const count = await writeSnapshot(files, nextPin)
  await writeFile(pinPath, `${JSON.stringify(nextPin, null, 2)}\n`)
  console.log(`快照已更新：${version}（${head.sha.slice(0, 7)}），${count} 个文件；upstream.pin.json 已写入。`)

  runNodeStep(generateScript, '重新生成 dist/pstack')
  runNodeStep(checkScript, '汇总检查')
  console.log(
    `sync 完成：${pin.version}（${pin.commit.slice(0, 7)}）-> ${version}（${head.sha.slice(0, 7)}），构建与检查通过。`,
  )
}

const argv = process.argv.slice(2)
const unknown = argv.filter((arg) => arg !== '--latest')
if (unknown.length > 0) {
  fail(`未知参数：${unknown.join(' ')}。用法：npm run sync（按 upstream.pin.json 固定 commit 同步）或 npm run sync -- --latest（跟上游 main）。`)
}
const latest = argv.includes('--latest')

const pin = JSON.parse(await readFile(pinPath, 'utf8'))
for (const key of ['repo', 'commit', 'version', 'tarball_sha256']) {
  if (!pin[key]) fail(`upstream.pin.json 缺少字段 ${key}`)
}

if (latest) await syncLatest(pin)
else await syncPinned(pin)
