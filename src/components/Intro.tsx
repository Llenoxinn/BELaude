import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { LogoMark } from '@/components/LogoMark'
import { useMotion } from '@/lib/motion'

const SEEN = 'belaude:intro'

function seen(): boolean {
  try {
    return sessionStorage.getItem(SEEN) === '1'
  } catch {
    return false
  }
}

/**
 * First-load intro: the sunflower rolls in from the left, and as it slows to a stop the name fades in
 * beside it. Once per session, skipped by any click or key, never shown with reduced motion.
 * Decorative: the page is already rendered underneath and screen readers skip it.
 */
export function Intro({ onDone }: { onDone?: () => void }) {
  const { reduced } = useMotion()
  const [show, setShow] = useState(() => !reduced && !seen())
  const flower = useRef<HTMLSpanElement>(null)
  const [roll, setRoll] = useState<CSSProperties | null>(null)

  // Measured once the serif is in (or after 400ms), so the name can't change width mid-roll. The turn
  // matches the distance, so the flower rolls and never skids.
  useLayoutEffect(() => {
    if (!show) return
    let alive = true
    const start = () => {
      const el = flower.current
      if (!alive || !el) return
      const distance = el.offsetLeft + el.offsetWidth
      setRoll({ '--roll': `${-distance}px`, '--turn': `${(-distance / (el.offsetWidth / 2)).toFixed(2)}rad` } as CSSProperties)
    }
    const timeout = new Promise((resolve) => window.setTimeout(resolve, 400))
    void Promise.race([document.fonts.load('1em "Young Serif"').catch(() => undefined), timeout]).then(start)
    return () => {
      alive = false
    }
  }, [show])

  useEffect(() => {
    if (!show) return
    const done = () => {
      try {
        sessionStorage.setItem(SEEN, '1')
      } catch {
        // storage blocked: it simply plays again next visit
      }
      setShow(false)
    }
    // A safety net in case animationend never fires (a backgrounded tab, an interrupted animation)
    const t = window.setTimeout(done, 5000)
    window.addEventListener('pointerdown', done, { once: true })
    window.addEventListener('keydown', done, { once: true })
    const el = document.getElementById('intro')
    const onEnd = (e: AnimationEvent) => e.animationName === 'intro-out' && done()
    el?.addEventListener('animationend', onEnd)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('pointerdown', done)
      window.removeEventListener('keydown', done)
      el?.removeEventListener('animationend', onEnd)
    }
  }, [show])

  const over = !show || reduced
  useEffect(() => {
    if (over) onDone?.()
  }, [over, onDone])

  if (over) return null
  return (
    <div
      id="intro"
      aria-hidden
      data-rolling={roll ? '' : undefined}
      style={roll ?? undefined}
      className="intro fixed inset-0 z-[100] flex items-center justify-center gap-[0.35em] overflow-hidden bg-background text-[clamp(2.25rem,11vw,4.75rem)] leading-none"
    >
      <span ref={flower} className="intro-flower inline-flex">
        <LogoMark className="size-[1.15em]" />
      </span>
      <span className="intro-name font-serif tracking-[-0.01em]">
        BELaude<span className="text-up-maroon">.</span>
      </span>
    </div>
  )
}
