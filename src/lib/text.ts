/** "Blood pressure" → "Blood Pressure", for button labels in Apple's title case. */
export function titleCase(text: string): string {
  return text.replace(/(^|\s)(\p{Ll})/gu, (_match, space: string, letter: string) => space + letter.toUpperCase());
}
