import { useCallback, useMemo, useState } from 'react'
import { CardDialog, CardToggle } from '@/components/CardDialog'
import type { CardOptions } from '@/lib/card'
import type { Results } from '@/lib/results'
import { drawRoadmap, roadmapData } from '@/lib/roadmapCard'

/** The roadmap as an image. Past GWAs stay off until the student turns them on. */
export function RoadmapCardDialog({ open, onClose, res }: { open: boolean; onClose: () => void; res: Results }) {
  const [showAhead, setShowAhead] = useState(true)
  const [showPast, setShowPast] = useState(false)
  const data = useMemo(() => roadmapData(res), [res])
  const draw = useCallback(
    async (canvas: HTMLCanvasElement, opt: CardOptions) => {
      if (data) await drawRoadmap(canvas, data, { ...opt, showAhead, showPast })
    },
    [data, showAhead, showPast],
  )

  if (!data) return null
  return (
    <CardDialog
      open={open}
      onClose={onClose}
      kind="roadmap"
      summary={`My path to ${data.tier}, ${data.label}: ${data.big}${data.orBetter ? ' or better' : ''}. ${data.sub}`}
      messageHint="e.g. One semester at a time"
      draw={draw}
      after={
        <div>
          <CardToggle checked={showAhead} onChange={setShowAhead}>
            Show my semester targets
          </CardToggle>
          {data.past.length > 0 && (
            <CardToggle checked={showPast} onChange={setShowPast}>
              Show my past semester GWAs
            </CardToggle>
          )}
        </div>
      }
    />
  )
}
