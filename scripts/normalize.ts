const PROSE = new Set(['description', 'example', 'examples', 'externalDocs', 'summary']);
const DICTIONARIES = new Set([
  'properties',
  'headers',
  'schemas',
  'securitySchemes',
  'scopes',
  'security',
  'responses',
  'content',
  'paths',
  'callbacks',
  'links',
  'encoding',
  'mapping',
  'variables',
]);

/** OpenAPI objects contain metadata. Dictionary keys are wire names even when they match metadata keywords. */
function normalize(value: unknown, dictionary = false): unknown {
  if (Array.isArray(value)) return value.map((item: unknown) => normalize(item, dictionary));
  if (typeof value !== 'object' || value === null) return value;
  const entries: [string, unknown][] = Object.entries(value).toSorted(([left], [right]) => left.localeCompare(right, 'en'));
  const result: [string, unknown][] = [];
  for (const [key, field] of entries) {
    const preserveDescription = key === 'description' && field === 'Response';
    if (dictionary || !PROSE.has(key) || preserveDescription) {
      // Values supplied by an API consumer can contain arbitrary nested keys.
      const literal = !dictionary && (key === 'default' || key === 'enum');
      result.push([key, literal ? field : normalize(field, !dictionary && DICTIONARIES.has(key))]);
    }
  }
  return Object.fromEntries(result);
}

export { normalize };
