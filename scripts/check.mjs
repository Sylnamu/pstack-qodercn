#!/usr/bin/env node
// 六项汇总检查：upstream 哈希、映射覆盖率、技能名称、链接、改写基线、dist 一致性。
// 任何一项失败都以非零退出，并给出文件名与下一步动作。
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { render, drifts } from './generate-qoder-tree.mjs'

const ROOT = join(fileURLToPath(new URL('..', import.meta.url)))
const UP = join(ROOT, 'upstream', 'pstack')
const HASHES = join(ROOT, 'upstream', 'file-sha256.json')
const COMMAND = 'node scripts/generate-qoder-tree.mjs'

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const path = join(dir, entry.name)
  return entry.isDirectory() ? walk(path) : [path]
})

const problems = []
const section = (title) => console.log(`\n## ${title}`)

// 1. upstream 哈希：快照目录必须与上次 sync 写入的逐文件哈希一致。
section('upstream 快照哈希')
if (!existsSync(HASHES)) {
  problems.push('upstream/file-sha256.json 缺失。运行 `npm run sync` 重建快照。')
} else {
  const recorded = JSON.parse(readFileSync(HASHES, 'utf8'))
  const onDisk = new Map(walk(UP).map((path) => [relative(UP, path).split('\\').join('/'), sha256(readFileSync(path))]))
  let drift = 0
  for (const [path, hash] of Object.entries(recorded)) {
    if (!onDisk.has(path)) {
      problems.push(`upstream/pstack/${path} 已删除。运行 \`npm run sync\` 重建快照。`)
      drift++
    } else if (onDisk.get(path) !== hash) {
      problems.push(`upstream/pstack/${path} 被手改，与 sync 记录的哈希不符。恢复该文件或运行 \`npm run sync\`。`)
      drift++
    }
  }
  for (const path of onDisk.keys()) {
    if (!(path in recorded)) {
      problems.push(`upstream/pstack/${path} 是 sync 之外的新文件。运行 \`npm run sync\` 重建快照。`)
      drift++
    }
  }
  if (drift === 0) console.log(`OK：${Object.keys(recorded).length} 个文件与记录一致。`)
}

// 2–5. 覆盖率、名称、链接、改写基线：由渲染过程的检查产出。
section('渲染检查（覆盖率 / 名称 / 链接 / 改写基线）')
const result = render()
for (const problem of result.problems) problems.push(problem)
if (result.problems.length === 0) console.log(`OK：${result.skills} 个技能，${result.injected} 个 SKILL.md 注入了映射表行，${result.overrides} 个改写基线全部吻合。`)

// 6. dist 一致性：内存渲染与 dist/pstack 逐字节比较。
section('dist 一致性')
const drifted = drifts(result)
if (drifted.length > 0) {
  for (const path of drifted.slice(0, 20)) problems.push(`dist/pstack/${path} 与构建结果不一致。运行 \`${COMMAND}\` 重新生成并提交。`)
  if (drifted.length > 20) problems.push(`……另有 ${drifted.length - 20} 个文件不一致。运行 \`${COMMAND}\` 重新生成并提交。`)
} else {
  console.log('OK：dist/pstack 与内存渲染逐字节一致。')
}

if (problems.length > 0) {
  console.log(`\n${problems.length} 项失败：`)
  for (const problem of problems) console.log(`FAIL ${problem}`)
  process.exit(1)
}
console.log('\n全部检查通过。')
