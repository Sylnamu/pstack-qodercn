#!/usr/bin/env node
// 从 dist/pstack 打包可复现的 Qoder 插件 zip：根目录直接含 .qoder-plugin/plugin.json。
// 条目排序、固定时间戳与固定权限位，同一输入重复打包得到相同 sha256。
import { createHash } from 'node:crypto'
import { deflateRawSync } from 'node:zlib'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(fileURLToPath(new URL('..', import.meta.url)))
const SRC = join(ROOT, 'dist', 'pstack')
const OUT = join(ROOT, 'dist', `pstack-${JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version}.zip`)
const BUILD = 'node scripts/generate-qoder-tree.mjs'

function fail(message) {
  console.error(`package 失败：${message}`)
  process.exit(1)
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buf) {
  let crc = 0xffffffff
  for (const byte of buf) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

if (!existsSync(join(SRC, '.qoder-plugin', 'plugin.json'))) {
  fail(`dist/pstack/.qoder-plugin/plugin.json 缺失。先运行 \`${BUILD}\`。`)
}

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    return entry.isDirectory() ? walk(path) : [path]
  })

const entries = walk(SRC)
  .map((path) => ({ path: relative(SRC, path).split('\\').join('/'), mode: statSync(path).mode }))
  .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
if (entries.length === 0) fail(`dist/pstack 是空目录。先运行 \`${BUILD}\`。`)

const DOS_DATE = 0x0021
const local = []
const central = []
let offset = 0

for (const { path, mode } of entries) {
  const data = readFileSync(join(SRC, ...path.split('/')))
  const packed = deflateRawSync(data, { level: 9 })
  const name = Buffer.from(path, 'utf8')
  const crc = crc32(data)
  const executable = (mode & 0o111) !== 0
  const external = ((0o100000 | (executable ? 0o755 : 0o644)) << 16) >>> 0

  const header = Buffer.alloc(30)
  header.writeUInt32LE(0x04034b50, 0)
  header.writeUInt16LE(20, 4)
  header.writeUInt16LE(0x0800, 6)
  header.writeUInt16LE(8, 8)
  header.writeUInt16LE(0, 10)
  header.writeUInt16LE(DOS_DATE, 12)
  header.writeUInt32LE(crc, 14)
  header.writeUInt32LE(packed.length, 18)
  header.writeUInt32LE(data.length, 22)
  header.writeUInt16LE(name.length, 26)
  header.writeUInt16LE(0, 28)
  local.push(header, name, packed)

  const record = Buffer.alloc(46)
  record.writeUInt32LE(0x02014b50, 0)
  record.writeUInt16LE(0x031e, 4)
  record.writeUInt16LE(20, 6)
  record.writeUInt16LE(0x0800, 8)
  record.writeUInt16LE(8, 10)
  record.writeUInt16LE(0, 12)
  record.writeUInt16LE(DOS_DATE, 14)
  record.writeUInt32LE(crc, 16)
  record.writeUInt32LE(packed.length, 20)
  record.writeUInt32LE(data.length, 24)
  record.writeUInt16LE(name.length, 28)
  record.writeUInt16LE(0, 30)
  record.writeUInt16LE(0, 32)
  record.writeUInt16LE(0, 34)
  record.writeUInt16LE(0, 36)
  record.writeUInt32LE(external, 38)
  record.writeUInt32LE(offset, 42)
  central.push(record, name)

  offset += header.length + name.length + packed.length
}

const centralSize = central.reduce((sum, buf) => sum + buf.length, 0)
const eocd = Buffer.alloc(22)
eocd.writeUInt32LE(0x06054b50, 0)
eocd.writeUInt16LE(0, 4)
eocd.writeUInt16LE(0, 6)
eocd.writeUInt16LE(entries.length, 8)
eocd.writeUInt16LE(entries.length, 10)
eocd.writeUInt32LE(centralSize, 12)
eocd.writeUInt32LE(offset, 16)
eocd.writeUInt16LE(0, 20)

const zip = Buffer.concat([...local, ...central, eocd])
writeFileSync(OUT, zip)
console.log(
  `${relative(ROOT, OUT)}：${entries.length} 个文件，${zip.length} 字节，sha256 ${createHash('sha256').update(zip).digest('hex')}`,
)
