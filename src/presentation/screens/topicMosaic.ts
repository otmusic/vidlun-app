/**
 * The mosaic of "Your topics" (owner's pick, 2026-12-14, canvas variant C):
 * a tile per topic, its area the topic's share of the entries, laid out by
 * the squarified treemap (Bruls, Huizing and van Wijk, 2000) so the tiles
 * stay near square and their names fit.
 */

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The drawing has eight tiles; the topics past them are listed under it. */
export const MOSAIC_TILES = 8;

/**
 * The smallest and the largest share a tile is given. A journal where one
 * topic carries nine entries in ten drew one wall and slivers too thin for a
 * word (seen on the simulator, 2026-12-14), so the extremes are softened:
 * the order still reads true, and the tile says the count itself.
 */
const SMALLEST_SHARE = 0.07;
const LARGEST_SHARE = 0.4;

/** The drawing's width to height, 350 by 420, for a full mosaic. */
const FULL_HEIGHT = 1.2;

/**
 * What each tile is weighed by: its share of the tiled topics' entries, held
 * between the smallest and the largest share. Takes counts most frequent
 * first, as the topics come, and keeps the first `MOSAIC_TILES`.
 */
export function tileWeights(counts: readonly number[]): readonly number[] {
  const tiled = counts.slice(0, MOSAIC_TILES);
  const total = tiled.reduce((sum, count) => sum + count, 0);

  return total === 0
    ? []
    : tiled.map((count) => Math.min(Math.max(count / total, SMALLEST_SHARE), LARGEST_SHARE));
}

/**
 * How tall the mosaic stands at a width: the drawing's proportion for a full
 * set, shorter for a few, so one topic is not a wall.
 */
export function mosaicHeight(width: number, tiles: number): number {
  return Math.round(width * Math.min(FULL_HEIGHT, 0.3 + 0.15 * tiles));
}

/**
 * The tiles, in the order of the weights (heaviest first), filling the box.
 * Each is the rectangle before any gap; the screen insets them.
 */
export function squarify(weights: readonly number[], box: Rect): readonly Rect[] {
  const total = weights.reduce((sum, weight) => sum + weight, 0);

  if (total <= 0 || box.width <= 0 || box.height <= 0) {
    return [];
  }

  const scale = (box.width * box.height) / total;
  const areas = weights.map((weight) => weight * scale);
  const tiles: Rect[] = [];
  let free = box;
  let row: number[] = [];

  for (const area of areas) {
    const side = Math.min(free.width, free.height);

    if (row.length === 0 || worst([...row, area], side) <= worst(row, side)) {
      row.push(area);
      continue;
    }

    free = layRow(row, free, tiles);
    row = [area];
  }

  if (row.length > 0) {
    layRow(row, free, tiles);
  }

  return tiles;
}

/** The worst aspect ratio in a row laid along a side: what squarifying keeps low. */
function worst(row: readonly number[], side: number): number {
  const sum = row.reduce((total, area) => total + area, 0);
  const largest = Math.max(...row);
  const smallest = Math.min(...row);
  const sideSquared = side * side;

  return Math.max((sideSquared * largest) / (sum * sum), (sum * sum) / (sideSquared * smallest));
}

/** Lays a row along the free box's shorter side and returns what is left. */
function layRow(row: readonly number[], free: Rect, tiles: Rect[]): Rect {
  const sum = row.reduce((total, area) => total + area, 0);

  if (free.width >= free.height) {
    // A column at the left, as tall as the box.
    const width = sum / free.height;
    let y = free.y;

    for (const area of row) {
      const height = area / width;

      tiles.push({ x: free.x, y, width, height });
      y += height;
    }

    return { x: free.x + width, y: free.y, width: free.width - width, height: free.height };
  }

  // A strip along the top, as wide as the box.
  const height = sum / free.width;
  let x = free.x;

  for (const area of row) {
    const width = area / height;

    tiles.push({ x, y: free.y, width, height });
    x += width;
  }

  return { x: free.x, y: free.y + height, width: free.width, height: free.height - height };
}
