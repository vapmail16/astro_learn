import { mcqOptionLabel } from '../mcqDisplay';

describe('mcqOptionLabel', () => {
  it('prefixes non-empty option text with letter', () => {
    expect(mcqOptionLabel(0, ' Mercury')).toBe('A. Mercury');
    expect(mcqOptionLabel(3, 'Dwarf planets')).toBe('D. Dwarf planets');
  });

  it('shows placeholder when option text is blank', () => {
    expect(mcqOptionLabel(1, '   ')).toBe('B. (No answer text)');
    expect(mcqOptionLabel(2, '')).toBe('C. (No answer text)');
  });

  it('shows placeholder when option text is not a string', () => {
    expect(mcqOptionLabel(2, null as unknown as string)).toBe('C. (No answer text)');
    expect(mcqOptionLabel(1, undefined as unknown as string)).toBe('B. (No answer text)');
  });
});
