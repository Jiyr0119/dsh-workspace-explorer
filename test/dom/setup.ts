/**
 * jsdom 环境的测试前置:
 * 1. 注册 jest-dom 的断言(toBeInTheDocument / toHaveFocus / toHaveAttribute …);
 * 2. 补齐 jsdom 没有的浏览器 API:ResizeObserver、matchMedia、clipboard;
 * 3. requestAnimationFrame 改成同步执行:面板的 roving tabindex 在 rAF 里聚焦,
 *    同步化后断言可以直接进行(生产代码本身不依赖 rAF 的时序语义);
 * 4. 每个用例后卸载 React 树 + 清空 localStorage,避免 Session 快照串场。
 */
import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

class ResizeObserverStub implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

/** jsdom 没有 ResizeObserver:浮层面板会用它测量 header/composer 区域。 */
Object.defineProperty(globalThis, 'ResizeObserver', {
  value: ResizeObserverStub,
  writable: true,
  configurable: true,
})

/** jsdom 没有 matchMedia:平台 hook 可能在渲染期间查询配色偏好。 */
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string): MediaQueryList => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    } as unknown as MediaQueryList),
  })
}

/** roving tabindex 的焦点移动:同步执行,测试无需等待一帧。 */
Object.defineProperty(globalThis, 'requestAnimationFrame', {
  writable: true,
  configurable: true,
  value: (callback: FrameRequestCallback): number => {
    callback(0)
    return 0
  },
})
Object.defineProperty(globalThis, 'cancelAnimationFrame', {
  writable: true,
  configurable: true,
  value: (): void => {},
})

/** 剪贴板:右键「复制路径」动作会调用 navigator.clipboard.writeText。 */
const writeText = vi.fn(async (_text: string) => {})
Object.defineProperty(navigator, 'clipboard', {
  value: { writeText, readText: async () => '' },
  configurable: true,
  writable: true,
})

/** 未保存改动的确认框:jsdom 默认实现会抛 "Not implemented"。 */
window.confirm = (): boolean => true

afterEach(() => {
  cleanup()
  try {
    localStorage.clear()
  } catch {
    // 隐私模式 / 存储不可用时忽略
  }
  writeText.mockClear()
})
