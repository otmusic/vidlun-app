import { MOSAIC_TILES, mosaicHeight, squarify, tileWeights } from '@/presentation/screens/topicMosaic';

const BOX = { x: 0, y: 0, width: 350, height: 420 };

function areaOf(rect: { readonly width: number; readonly height: number }): number {
  return rect.width * rect.height;
}

describe('the mosaic of topics', () => {
  it('gives each tile its share of the box, in the order given', () => {
    const tiles = squarify([23, 17, 12, 9, 6, 5, 4, 4], BOX);
    const total = 23 + 17 + 12 + 9 + 6 + 5 + 4 + 4;

    expect(tiles).toHaveLength(8);
    tiles.forEach((tile, index) => {
      const weight = [23, 17, 12, 9, 6, 5, 4, 4][index] ?? 0;

      expect(areaOf(tile)).toBeCloseTo((weight / total) * areaOf(BOX), 3);
    });
  });

  it('fills the box without a tile leaving it or covering another', () => {
    const tiles = squarify([23, 17, 12, 9, 6, 5, 4, 4], BOX);

    for (const tile of tiles) {
      expect(tile.x).toBeGreaterThanOrEqual(-1e-6);
      expect(tile.y).toBeGreaterThanOrEqual(-1e-6);
      expect(tile.x + tile.width).toBeLessThanOrEqual(BOX.width + 1e-6);
      expect(tile.y + tile.height).toBeLessThanOrEqual(BOX.height + 1e-6);
    }

    tiles.forEach((a, i) =>
      tiles.slice(i + 1).forEach((b) => {
        const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
        const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);

        expect(overlapX <= 1e-6 || overlapY <= 1e-6).toBe(true);
      }),
    );
  });

  it('lays the two largest side by side across the top of a tall box, as drawn', () => {
    const [work, sleep] = squarify([23, 17, 12, 9, 6, 5, 4, 4], BOX);

    expect(work?.y).toBe(0);
    expect(sleep?.y).toBe(0);
    expect(sleep?.x).toBeCloseTo(work?.width ?? 0, 6);
  });

  it('keeps a lone topic to one tile filling the box', () => {
    expect(squarify([1], BOX)).toEqual([BOX]);
  });

  it('has no tiles for nothing', () => {
    expect(squarify([], BOX)).toEqual([]);
  });

  it('tiles eight topics, softening one that dwarfs the rest so a small one still has room for its name', () => {
    const weights = tileWeights([124, 2, 1, 1, 1, 1, 1, 1, 1, 1]);

    expect(weights).toHaveLength(MOSAIC_TILES);
    expect(weights[0]).toBeCloseTo(0.4, 6);
    expect(Math.min(...weights)).toBeCloseTo(0.07, 6);
  });

  it('keeps an even spread as it is', () => {
    expect(tileWeights([3, 2, 1, 2])).toEqual([0.375, 0.25, 0.125, 0.25]);
  });

  it('stands shorter for a few topics and as drawn for a full set', () => {
    expect(mosaicHeight(350, 8)).toBe(420);
    expect(mosaicHeight(350, 1)).toBeLessThan(mosaicHeight(350, 4));
  });
});
