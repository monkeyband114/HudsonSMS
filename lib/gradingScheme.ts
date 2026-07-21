/**
 * Mark schemes
 * ------------
 * Most classes are assessed out of CA1 20 / CA2 20 / Exam 60.
 *
 * Basic 7 – Basic 9 and Unbasic 2 use a different split:
 * CA1 15 / CA2 15 / Exam 70. Both schemes still total 100.
 *
 * Class names are free text entered by admins ("Basic 7", "BASIC 7A",
 * "Basic 8 Gold", "Unbasic 2"), so matching is done on a normalised
 * prefix rather than an exact list.
 */

export interface MarkScheme {
  ca1Max: number
  ca2Max: number
  examMax: number
  totalMax: number
}

export const STANDARD_SCHEME: MarkScheme = {
  ca1Max: 20,
  ca2Max: 20,
  examMax: 60,
  totalMax: 100,
}

export const SENIOR_SCHEME: MarkScheme = {
  ca1Max: 15,
  ca2Max: 15,
  examMax: 70,
  totalMax: 100,
}

/** Highest CA / exam mark used by any scheme — used for DB-level bounds. */
export const MAX_CA_ANY_SCHEME = 20
export const MAX_EXAM_ANY_SCHEME = 70

/**
 * Basic 7, Basic 8, Basic 9 and Unbasic 2 — with or without a stream
 * suffix ("Basic 7A", "Basic 9 Gold"). The leading anchor keeps
 * "Unbasic 7" from being caught by the Basic rule, and the (?!\d)
 * lookahead keeps "Basic 10" out while still allowing "Basic 7A"
 * (\b would not match between "7" and "A", both word characters).
 */
const SENIOR_PATTERNS = [/^basic\s*[789](?!\d)/, /^unbasic\s*2(?!\d)/]

function normalise(className: string | null | undefined): string {
  return (className ?? "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
}

/** True for the classes assessed 15 / 15 / 70. */
export function isSeniorScheme(className: string | null | undefined): boolean {
  const name = normalise(className)
  return SENIOR_PATTERNS.some((p) => p.test(name))
}

/** The CA / exam maxima for a class, by class name. */
export function getMarkScheme(className: string | null | undefined): MarkScheme {
  return isSeniorScheme(className) ? SENIOR_SCHEME : STANDARD_SCHEME
}
