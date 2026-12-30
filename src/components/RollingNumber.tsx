const DIGITS = '0123456789'

/**
 * Odometer-style number: each digit rolls to its new value when `value` changes.
 * Screen readers get the plain string; the moving strips are hidden from them.
 * Keyed from the right so the ones digit stays the same column when the length changes.
 */
export function RollingNumber({ value }: { value: string }) {
  return (
    <span className="relative inline-flex">
      <span className="sr-only">{value}</span>
      {[...value].map((ch, i, all) =>
        DIGITS.includes(ch) ? (
          <span key={all.length - i} aria-hidden className="roll-col">
            <span className="roll-strip" style={{ transform: `translateY(-${Number(ch)}em)` }}>
              {DIGITS.split('').map((d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        ) : (
          <span key={all.length - i} aria-hidden>
            {ch}
          </span>
        ),
      )}
    </span>
  )
}
