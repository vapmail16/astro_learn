/** Label shown for one MCQ option (letter + text, with fallback when CMS text is empty). */
export function mcqOptionLabel(index: number, optionText: string): string {
  const letter = String.fromCharCode(65 + index);
  const body = typeof optionText === 'string' ? optionText.trim() : '';
  if (body.length > 0) {
    return `${letter}. ${body}`;
  }
  return `${letter}. (No answer text)`;
}
