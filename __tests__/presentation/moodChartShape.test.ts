import {
  AXIS_WIDTH,
  BASELINE,
  dayAt,
  dayCentre,
  groundStops,
  groundUnder,
  labelLeft,
  layeredOpacity,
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

  it('lays the ground under the line down to the baseline and closes it', () => {
    expect(
      groundUnder([
        [30, 41],
        [70, 72],
        [110, 41],
      ]),
    ).toBe(`M30 41 L70 72 L110 41 L110 ${String(BASELINE)} L30 ${String(BASELINE)} Z`);
  });

  it('lays no ground under a lone day', () => {
    expect(groundUnder([[30, 41]])).toBe('');
    expect(groundUnder([])).toBe('');
  });

  it('puts each mood\'s colour at its own height, the top mood first', () => {
    const stops = groundStops([5, 4, 3, 2, 1]);

    expect(stops[0]).toEqual({ mood: 5, offset: 0 });
    expect(stops.map((stop) => stop.offset)).toEqual([...stops.map((stop) => stop.offset)].sort((a, b) => a - b));
    expect(stops[4]?.offset).toBeCloseTo((levelOf(1) - levelOf(5)) / (BASELINE - levelOf(5)));
    expect(stops[4]?.offset).toBeLessThan(1);
  });

  it('makes a run\'s ground over the pale one read at the full tint', () => {
    const over = layeredOpacity(0.2, 0.08);

    expect(0.08 + over * (1 - 0.08)).toBeCloseTo(0.2);
  });

  it('adds nothing over a layer already as strong as the total', () => {
    expect(layeredOpacity(0.2, 0.2)).toBe(0);
    expect(layeredOpacity(0.2, 1)).toBe(0);
  });

  it('keeps the chosen day\'s label inside the plot at either edge', () => {
    expect(labelLeft(150, 100, 300)).toBe(100);
    expect(labelLeft(20, 100, 300)).toBe(0);
    expect(labelLeft(290, 100, 300)).toBe(200);
  });
});
