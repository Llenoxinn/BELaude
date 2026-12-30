const SEEN_KEY = 'belaude:whats-new'
/** Change this with the text in WhatsNew.tsx to show the dialog again after a later release. */
export const RELEASE = '2'

export function newsUnseen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) !== RELEASE
  } catch {
    return false // can't be remembered, so it would come back on every visit
  }
}

export function markNewsSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, RELEASE)
  } catch {
    // storage full: it shows again next visit
  }
}
