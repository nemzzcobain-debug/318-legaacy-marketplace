/** « Sylvain » devient « Sy*** » : on ne montre jamais le nom d'un enchérisseur. */
export function maskBidderName(name?: string | null): string | null {
  const value = name?.trim()
  return value ? `${value.slice(0, 2)}***` : null
}
