const pad = (value: number) => String(value).padStart(2, '0')

/** Temps restant d'une enchère : « 2 j 4:46:21 », « 1:28:11 » ou « 14:51 ». */
export function formatTimeLeft(milliseconds: number, fr = true): string {
  const total = Math.max(0, Math.floor(milliseconds / 1000))
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const clock = `${pad(minutes)}:${pad(total % 60)}`
  if (days) return `${days}${fr ? ' j' : ' d'} ${hours}:${clock}`
  return hours ? `${hours}:${clock}` : clock
}
