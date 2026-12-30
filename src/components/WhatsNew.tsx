import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { href } from '@/lib/router'
import { markNewsSeen, newsUnseen } from '@/lib/whatsNew'

const NEWS: [string, string][] = [
  ['Compute your GWA on its own.', 'Add your courses and grades for one semester or all of them. PE and NSTP are left out for you.'],
  ['Save your semester or your roadmap as a card.', 'Pick a size and a color, then post it or keep it. Your name, course grades and past GWAs stay off unless you add them.'],
  ['Type less.', 'Choose your UP Cebu program and your courses are already listed, so you only fill in the grades.'],
  ['See more on the roadmap.', 'Try a GWA for a future semester and see where you would graduate.'],
  [
    'I checked and rechecked the whole app.',
    'I tested empty records, failed and retaken courses, INCs, transferees, and students past their fourth year. Typing 300 units instead of 3 now shows an error and no longer changes your GWA. BELaude also tells you when your plan needs more units than UP normally allows in one semester.',
  ],
  ['Your grades are safer.', 'Refreshing no longer loses your last edit, and removing a semester asks you first.'],
]

/** Release notes, shown once per device. `ready` holds them back until the intro is over. */
export function WhatsNew({ ready }: { ready: boolean }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!ready || !newsUnseen()) return
    // A short pause, so the tap that skips the intro can't also close this
    const t = window.setTimeout(() => setOpen(true), 400)
    return () => window.clearTimeout(t)
  }, [ready])

  const close = () => {
    setOpen(false)
    markNewsSeen()
  }

  return (
    <Dialog open={open} onClose={close} title="What’s new in BELaude">
      <ul className="mt-4 space-y-4">
        {NEWS.map(([title, body]) => (
          <li key={title} className="text-body-sm">
            <p className="font-medium">{title}</p>
            <p className="mt-0.5 text-muted-foreground">{body}</p>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button variant="outline" onClick={close}>
          Close
        </Button>
        <Button asChild>
          <a href={href('/gwa')} onClick={close}>
            Try the grade calculator
          </a>
        </Button>
      </div>
    </Dialog>
  )
}
