const test = require('node:test');
const assert = require('node:assert');
const { parsePagination, paginationMeta } = require('../utils/pagination');
test('defaults and clamping', () => {
  const p = parsePagination({});
  assert.deepStrictEqual([p.page, p.limit, p.offset, p.order], [1, 20, 0, 'DESC']);
  assert.strictEqual(parsePagination({ page: '-2', limit: '9999' }).limit, 100);
  assert.strictEqual(parsePagination({ page: '3', limit: '10' }).offset, 20);
});
test('sort allowlist and order', () => {
  const p = parsePagination({ sort: 'passwordHash', order: 'asc' }, { allowedSorts: ['name'] });
  assert.strictEqual(p.sort, 'createdAt');
  assert.strictEqual(p.order, 'ASC');
  assert.strictEqual(parsePagination({ sort: 'name' }, { allowedSorts: ['name'] }).sort, 'name');
});
test('meta math', () => {
  assert.deepStrictEqual(paginationMeta({ page: 2, limit: 10 }, 25), { page: 2, limit: 10, total: 25, totalPages: 3 });
  assert.strictEqual(paginationMeta({ page: 1, limit: 10 }, 0).totalPages, 0);
});
