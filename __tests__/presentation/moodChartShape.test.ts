import {
  AXIS_WIDTH,
  BASELINE,
  dayCentre,
  levelOf,
  lineRuns,
} from '@/presentation/components/moodChartShape';

describe('the week mood chart', () => {
  it('puts a high mood at the top and a very low one at the bottom', () => {
    expect(levelOf(5)).toBeLessThan(levelOf(4));
    expect(levelOf(1)).toBeGreaterThan(levelOf(2));
    expect(levelOf(1)).toBeLessThan(BASELINE);
  });

  it('places a day that averaged between two moods between their levels', () => {
    expect(levelOf(3.5)).toBe((levelOf(3) + levelOf(4)) / 2);
  });

  it('centres each day in its own column to the right of the mood dots', () => {
    const width = AXIS_WIDTH + 7 * 40;

    expect(dayCentre(0, 7, width)).toBe(AXIS_WIDTH + 20);
    expect(dayCentre(6, 7, width)).toBe(width - 20);
  });

  it('draws days in a row as one line and bridges a day without entries', () => {
    expect(lineRuns([4, 3, null, 2, null, null, 5])).toEqual({
      runs: [[0, 1], [3], [6]],
      bridges: [
        [1, 3],
        [3, 6],
      ],
    });
  });

  it('draws nothing for a week without entries', () => {
    expect(lineRuns([null, null, null, null, null, null, null])).toEqual({ runs: [], bridges: [] });
  });
});
