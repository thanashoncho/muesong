import { type AnchorHTMLAttributes, useLayoutEffect, useSyncExternalStore } from 'react'

/** ใช้ #/path เพราะ GitHub Pages ไม่รองรับการเปิดลิงก์ย่อยโดยตรง */
const read = () => location.hash.slice(1) || '/'
const depth = () => (history.state as { depth?: number } | null)?.depth ?? 0

const listeners = new Set<() => void>()
const scrolls = new Map<string, number>()
let path = read()
let restoreScroll = false

history.scrollRestoration = 'manual'

function change(next: string, isBack: boolean) {
  scrolls.set(path, scrollY)
  path = next
  restoreScroll = isBack
  listeners.forEach((l) => l())
}

addEventListener('popstate', () => change(read(), true))

export function navigate(to: string, { replace = false } = {}) {
  if (to === path) return
  if (replace) history.replaceState({ depth: depth() }, '', `#${to}`)
  else history.pushState({ depth: depth() + 1 }, '', `#${to}`)
  change(to, false)
}

export function goBack(fallback: string) {
  if (depth() > 0) history.back()
  else navigate(fallback, { replace: true })
}

export function usePath(): string {
  const current = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => path,
  )
  useLayoutEffect(() => {
    scrollTo(0, restoreScroll ? (scrolls.get(current) ?? 0) : 0)
  }, [current])
  return current
}

export function Link({ to, ...rest }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      {...rest}
      href={`#${to}`}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return
        e.preventDefault()
        navigate(to)
      }}
    />
  )
}
