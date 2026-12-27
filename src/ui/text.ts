/** All words on the page pass through here, with each {0}, {1} and so on filled in. */
export function t(english: string, ...values: readonly (string | number)[]): string {
  return english.replace(/\{(\d)\}/g, (_, i: string) => String(values[Number(i)] ?? ''));
}
