#!/usr/bin/env node
// 按 upstream.pin.json 的固定 commit 下载 codeload tarball，只解出 pstack/ 到 upstream/pstack/，
// 逐文件校验 sha256，并写入 upstream/README.md 警示。整体目录每次重建，保证与 tarball 逐字节一致。
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const upstreamDir = path.join(repoRoot, 'upstream')
const pinPath = path.join(repoRoot, 'upstream.pin.json')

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

const argv = process.argv.slice(2)
if (argv.includes('--latest')) {
  fail('--latest 尚未实现。下一步：完成 TASKS.md 的 4.1（比较固定版本与上游 main）。')
}
if (argv.length > 0) {
  fail(`未知参数：${argv.join(' ')}。用法：npm run sync（按 upstream.pin.json 固定 commit 同步）。`)
}

const pin = JSON.parse(await readFile(pinPath, 'utf8'))
for (const key of ['repo', 'commit', 'version', 'tarball_sha256']) {
  if (!pin[key]) fail(`upstream.pin.json 缺少字段 ${key}`)
}

const url = `https://codeload.github.com/${pin.repo}/tar.gz/${pin.commit}`
console.log(`下载 ${url}`)
let res
try {
  res = await fetch(url, { signal: AbortSignal.timeout(120_000) })
} catch (err) {
  fail(`下载失败（${err.cause?.code ?? err.name}）。检查网络后重试。`)
}
if (!res.ok) fail(`下载失败：HTTP ${res.status} ${res.statusText}。`)

const tarball = Buffer.from(await res.arrayBuffer())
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

function checkRel(rel) {
  const segments = rel.split('/')
  if (segments.some((s) => s === '' || s === '.' || s === '..')) {
    fail(`tar 条目路径不安全：${rel}`)
  }
}

const files = []
for (const entry of scoped) {
  const entryPath = entry.path.replace(/\/+$/, '')
  if (entryPath === pstackRoot) continue
  const rel = entryPath.slice(pstackPrefix.length)
  checkRel(rel)
  if (entry.type === '5') continue
  if (entry.type === '0' || entry.type === '\0' || entry.type === '7') {
    files.push({ rel, data: entry.data })
    continue
  }
  const kind = { '1': '硬链接', '2': '符号链接' }[entry.type] ?? `类型 ${JSON.stringify(entry.type)}`
  fail(`tar 里出现不支持的条目（${kind}）：${rel}。若上游新增，需要让同步脚本显式处理。`)
}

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

console.log(
  `sync 完成：${pin.repo}@${pin.version}（${pin.commit.slice(0, 7)}）解出 ${files.length} 个文件到 upstream/pstack/，` +
    '逐文件 sha256 校验通过；已写入 upstream/README.md。',
)
