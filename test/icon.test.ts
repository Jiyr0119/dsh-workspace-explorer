import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * D7 图标几何回归:树根蓝点、主干与两条缩进文件行互不相切,行距与缩进层次清晰。
 * 只看几何量(不依赖截图):横线纵距、蓝点与横线的间隙、行起点递进。
 */
const SVG = readFileSync(new URL('../icon.svg', import.meta.url), 'utf8')

interface Line {
  y: number
  x1: number
  x2: number
}

/** 解析文件夹内部 M/H/V 路径中的水平线段(文件行);文件夹外框用弧线 A 与 Z,不参与。 */
function horizontalLines(): Line[] {
  const rows: Line[] = []
  for (const match of SVG.matchAll(/<path d="([^"]+)"\/>/g)) {
    const data = match[1] ?? ''
    if (!/^[MHV\d.\s]+$/.test(data)) continue
    let x = 0
    let y = 0
    for (const command of data.matchAll(/([MHV])([^MHV]+)/g)) {
      const args = (command[2] ?? '').trim().split(/\s+/).map(Number)
      if (command[1] === 'M') {
        x = args[0] ?? 0
        y = args[1] ?? 0
      } else if (command[1] === 'H') {
        const to = args[0] ?? 0
        rows.push({ y, x1: Math.min(x, to), x2: Math.max(x, to) })
        x = to
      } else {
        y = args[0] ?? 0
      }
    }
  }
  return rows
}

function blueDot(): { cx: number; cy: number; r: number } {
  const match = SVG.match(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="#247BBF"\/>/)
  if (match === null) throw new Error('missing blue accent circle')
  return { cx: Number(match[1]), cy: Number(match[2]), r: Number(match[3]) }
}

describe('icon.svg hierarchy (D7)', () => {
  it('draws indented file rows with clear vertical spacing', () => {
    const lines = horizontalLines()
    // 校准稿:树根蓝点 + 主干,一级行与二级缩进行各一条。
    expect(lines).toHaveLength(2)
    const sorted = [...lines].sort((a, b) => a.y - b.y)
    // 纵距 ≥ 4(含 2px 圆头描边后仍留出 ≥2px 视觉间隙)
    for (let i = 1; i < sorted.length; i++) {
      expect((sorted[i] as Line).y - (sorted[i - 1] as Line).y).toBeGreaterThanOrEqual(4)
    }
    // 缩进层次:从浅到深起点严格递增
    for (let i = 1; i < sorted.length; i++) {
      expect((sorted[i] as Line).x1).toBeGreaterThan((sorted[i - 1] as Line).x1)
    }
  })

  it('keeps the blue accent clear of every line (no tangency)', () => {
    const dot = blueDot()
    for (const line of horizontalLines()) {
      // 圆到线段的竖直距离 / 水平距离至少留出 r + 0.8 的空隙
      const dy = Math.abs(dot.cy - line.y)
      const dx = dot.cx < line.x1 ? line.x1 - dot.cx : dot.cx > line.x2 ? dot.cx - line.x2 : 0
      const gap = Math.hypot(Math.max(0, dx), Math.max(0, dy))
      expect(gap - dot.r, `dot vs line at y=${line.y}`).toBeGreaterThanOrEqual(0.8)
    }
  })
})
