import {
  AXIS_WIDTH,
  BASELINE,
  dayAt,
  dayCentre,
  labelLeft,
  levelOf,
  lineRuns,
  marksFor,
  namedDaysOfMonth,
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

describe('the chart a month long', () => {
  const width = AXIS_WIDTH + 31 * 9;

  it('keeps the week\'s wide bars and large dots', () => {
    const week = marksFor(7, AXIS_WIDTH + 7 * 44);

    expect(week.bar).toBe(26);
    expect(week.barRadius).toBe(7);
    expect(week.dot).toBe(7);
    expect(week.dotRing).toBe(3);
    expect(week.emptyDot).toBe(2.5);
  });

  it('slims a month\'s marks to fit thirty-one days without them touching', () => {
    const month = marksFor(31, width);

    expect(month.bar).toBeCloseTo(6, 0);
    expect(month.bar).toBeLessThan(9);
    expect(month.barRadius).toBe(month.bar / 2);
    expect(month.dot).toBe(4.5);
    expect(month.dotRing).toBe(2);
  });

  it('picks the day under a touch, and the nearest one off either end', () => {
    expect(dayAt(AXIS_WIDTH + 9 * 12 + 4, 31, width)).toBe(12);
    expect(dayAt(0, 31, width)).toBe(0);
    expect(dayAt(width + 40, 31, width)).toBe(30);
  });

  it('names the first and every seventh day after it', () => {
    expect(namedDaysOfMonth(31)).toEqual([0, 7, 14, 21, 28]);
    expect(namedDaysOfMonth(28)).toEqual([0, 7, 14, 21]);
  });

  it('keeps the chosen day\'s label inside the plot at either edge', () => {
    expect(labelLeft(150, 100, 300)).toBe(100);
    expect(labelLeft(20, 100, 300)).toBe(0);
    expect(labelLeft(290, 100, 300)).toBe(200);
  });
});
