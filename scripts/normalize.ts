import { readFile } from 'node:fs/promises';
import { z } from 'zod';

const PARAMETER = z.looseObject({ in: z.string(), name: z.string(), schema: z.looseObject({}) });
const MEDIA = z.looseObject({ schema: z.looseObject({}) });
const JSON_BODY = z.looseObject({ content: z.looseObject({ 'application/json': MEDIA }) });
const OPERATION = z.looseObject({
  operationId: z.string().min(1),
  responses: z.record(z.string(), z.looseObject({})),
});
const SERVER = z.looseObject({ url: z.url() });
const SCHEMES = z.record(z.string(), z.unknown());
const METHODS = z.record(z.string(), OPERATION);
const DOCUMENT = z.object({
  openapi: z.literal('3.0.2'),
  info: z.object({ title: z.string(), version: z.string() }),
  paths: z.record(z.string(), METHODS),
  servers: z.array(SERVER),
  components: z.looseObject({ securitySchemes: SCHEMES }),
});

/** Include every operation. Reject changes to the document shape instead of silently dropping a route. */
function parseContract(input: unknown): z.infer<typeof DOCUMENT> {
  const document = DOCUMENT.parse(input);
  const found = new Set<string>();
  for (const methods of Object.values(document.paths)) {
    for (const { operationId, responses } of Object.values(methods)) {
      if (found.has(operationId)) throw new Error(`Duplicate operation ${operationId}`);
      found.add(operationId);
      for (const item of Object.values(responses)) item.description = 'Response';
    }
  }
  if (found.size === 0) throw new Error('Empty Trakt contract');
  return document;
}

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

/** Validate the snapshot before inspecting or generating any operation. */
async function loadContract(): Promise<z.infer<typeof DOCUMENT>> {
  const snapshot = await readFile('contracts/trakt.json', 'utf8');
  return parseContract(JSON.parse(snapshot));
}

export { JSON_BODY, loadContract, normalize, PARAMETER, parseContract };
