// Pure pagination/sort parsing (unit-tested without a DB).
function parsePagination(query = {}, { defaultLimit = 20, maxLimit = 100, allowedSorts = ['createdAt'], defaultSort = 'createdAt' } = {}) {
  let page = parseInt(query.page, 10); if (!Number.isFinite(page) || page < 1) page = 1;
  let limit = parseInt(query.limit, 10); if (!Number.isFinite(limit) || limit < 1) limit = defaultLimit;
  limit = Math.min(limit, maxLimit);
  const sort = allowedSorts.includes(query.sort) ? query.sort : defaultSort;
  const order = String(query.order || 'desc').toLowerCase() === 'asc' ? 'ASC' : 'DESC';
  return { page, limit, offset: (page - 1) * limit, sort, order, search: typeof query.search === 'string' ? query.search.trim() : '' };
}
function paginationMeta({ page, limit }, total) {
  return { page, limit, total, totalPages: total === 0 ? 0 : Math.ceil(total / limit) };
}
module.exports = { parsePagination, paginationMeta };
