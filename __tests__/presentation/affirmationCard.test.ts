import {
  CARD_FORMATS,
  layoutCard,
  lineHeightAt,
  smallerSize,
  textWidth,
} from '@/presentation/screens/affirmationCard';

describe('the shared affirmation picture', () => {
  it('keeps the size the words fit at', () => {
    expect(smallerSize('square', 76, 4)).toBeNull();
  });

  it('tries the next size down when the words run past the lines a format holds', () => {
    expect(smallerSize('square', 76, 6)).toBe(66);
    expect(smallerSize('story', 84, 8)).toBe(72);
  });

  it('sets long words at the smallest size rather than cutting them', () => {
    expect(smallerSize('square', 58, 9)).toBeNull();
  });

  it('wraps the words inside the margins', () => {
    expect(textWidth('square')).toBe(1080 - 2 * 88);
    expect(textWidth('story')).toBe(1080 - 2 * 96);
  });

  it('steps each line down by one line height', () => {
    const layout = layoutCard('square', 76, 3);
    const gaps = layout.lines.slice(1).map((line, at) => line.baseline - (layout.lines[at]?.baseline ?? 0));

    expect(gaps.every((gap) => Math.abs(gap - lineHeightAt('square', 76)) <= 1)).toBe(true);
  });

  it.each(['square', 'story'] as const)('keeps the fullest %s clear of the mark and the footer', (format) => {
    const spec = CARD_FORMATS[format];
    const smallest = spec.sizes[spec.sizes.length - 1] ?? 0;
    const layout = layoutCard(format, smallest, spec.maxLines);
    const first = layout.lines[0]?.baseline ?? 0;
    const last = layout.lines[layout.lines.length - 1]?.baseline ?? 0;

    expect(first - smallest).toBeGreaterThan(layout.mark.y + layout.mark.size * 0.85);
    expect(last + smallest * 0.3).toBeLessThan(layout.wordmark.baseline - layout.wordmark.size);
    expect(layout.address.baseline).toBeLessThanOrEqual(spec.height - spec.bottom);
  });

  it('centres the story and sets the square from the left', () => {
    const story = layoutCard('story', 84, 2);
    const square = layoutCard('square', 76, 2);

    expect(story.lines.every((line) => line.anchor === 'middle' && line.x === 540)).toBe(true);
    expect(story.mark.x + story.mark.size / 2).toBe(540);
    expect(square.lines.every((line) => line.anchor === 'start' && line.x === 88)).toBe(true);
    expect(square.address.anchor).toBe('end');
  });
});
