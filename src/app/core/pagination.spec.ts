import { paginate, paginateColumn } from './pagination';

describe('pagination', () => {
  it('keeps everything on one page when it fits', () => {
    expect(paginateColumn([{ height: 30 }, { height: 40 }], 100)).toEqual([0, 0]);
  });

  it('moves blocks that do not fit to the next page', () => {
    expect(paginateColumn([{ height: 50 }, { height: 50 }, { height: 50 }, { height: 60 }], 120)).toEqual([0, 0, 1, 1]);
  });

  it('never leaves a heading alone at the bottom of a page', () => {
    const blocks = [{ height: 90 }, { height: 10, keepWithNext: true }, { height: 30 }];
    expect(paginateColumn(blocks, 110)).toEqual([0, 1, 1]);
  });

  it('gives an oversized block its own page and reports it', () => {
    const r = paginate([{ blocks: [{ height: 20 }, { height: 300 }, { height: 20 }], capacity: 100 }]);
    expect(r.columns[0]).toEqual([0, 1, 2]);
    expect(r.oversized).toBe(1);
  });

  it('uses the longest column for the page count', () => {
    const r = paginate([
      { blocks: [{ height: 40 }, { height: 40 }], capacity: 100 },
      { blocks: Array.from({ length: 7 }, () => ({ height: 40 })), capacity: 100 },
    ]);
    expect(r.pageCount).toBe(4);
    expect(r.columns[1]).toEqual([0, 0, 1, 1, 2, 2, 3]);
  });

  it('reports one page for empty columns', () => {
    expect(paginate([{ blocks: [], capacity: 100 }]).pageCount).toBe(1);
  });
});
