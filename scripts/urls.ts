import assert from 'node:assert/strict';

/** Orval interpolates null into a URL as the four letters "null". Rewrite only the known nullable slots. */
function nativeUrls(source: string): string {
  const query = /value === null \? ['"]null['"] : String\(value\)/gu;
  const sort = `/comments/\${encodeURIComponent(String(sort))}`;
  const search = /\/search(?<prefix>\/recent_by_id\/global)?\/\$\{encodeURIComponent\(String\(type\)\)\}/gu;
  const queries = 236;
  const sorts = 16;
  const searches = 6;
  assert.equal([...source.matchAll(query)].length, queries, 'Review nullable query generation');
  assert.equal(source.split(sort).length - 1, sorts, 'Review comment sort paths');
  assert.equal([...source.matchAll(search)].length, searches, 'Review search paths');
  return source
    .replaceAll(query, "value === null ? '' : String(value)")
    .replaceAll(sort, `/comments\${sort === null ? "" : "/" + encodeURIComponent(String(sort))}`)
    .replaceAll(search, `/search$<prefix>\${type === null ? "" : "/" + encodeURIComponent(String(type))}`);
}
export { nativeUrls };
