/**
 * Splits measured blocks into pages. Each column (clinical notes on the left,
 * Rx on the right) flows independently; the page count is the longest column.
 * Heights are in any consistent unit (CSS px from the DOM).
 */
export interface FlowBlock {
  height: number;
  /** Keep with the next block (e.g. a section heading). */
  keepWithNext?: boolean;
}

/**
 * Greedy first-fit by order. Returns page index per block. A block taller than
 * a whole page gets its own page (it will be clipped there, which is reported).
 */
export function paginateColumn(blocks: FlowBlock[], capacity: number): number[] {
  const pages: number[] = [];
  let page = 0;
  let used = 0;
  for (let i = 0; i < blocks.length; i++) {
    const h = Math.max(0, blocks[i].height);
    // Height needed: this block plus any chain of keep-with-next followers' first block.
    let need = h;
    let j = i;
    while (blocks[j]?.keepWithNext && j + 1 < blocks.length) {
      j++;
      need += Math.max(0, blocks[j].height);
    }
    if (used > 0 && used + need > capacity + 0.5 && need <= capacity + 0.5) {
      page++;
      used = 0;
    } else if (used > 0 && used + h > capacity + 0.5) {
      page++;
      used = 0;
    }
    pages.push(page);
    used += h;
  }
  return pages;
}

export interface PaginationResult {
  pageCount: number;
  /** For each column, page index of each block. */
  columns: number[][];
  /** Blocks taller than a full page (will be cut). */
  oversized: number;
}

export function paginate(columns: { blocks: FlowBlock[]; capacity: number }[]): PaginationResult {
  const result = columns.map((c) => paginateColumn(c.blocks, c.capacity));
  const pageCount = Math.max(1, ...result.map((r) => (r.length ? r[r.length - 1] + 1 : 1)));
  const oversized = columns.reduce((n, c) => n + c.blocks.filter((b) => b.height > c.capacity + 0.5).length, 0);
  return { pageCount, columns: result, oversized };
}
