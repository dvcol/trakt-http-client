const DECIMAL_ID = /^[1-9][0-9]{0,18}$/u;
const MAX_ID = 9_223_372_036_854_775_807n;

interface SourceContext {
  source?: string;
}

/** Record IDs are positive signed int64 values. Never accept a rounded JS number as input. */
function decimalId(value: unknown): string {
  if (typeof value === 'string' && DECIMAL_ID.test(value) && BigInt(value) <= MAX_ID) return value;
  throw new TypeError('Expected an exact decimal record ID');
}

/** Read the original numeric lexeme while the reviver still has access to it. */
function revive(...[key, value, context]: [string, unknown, SourceContext?]): unknown {
  if (key !== 'id' || typeof value !== 'number') return value;
  if (context?.source === undefined) throw new TypeError('Expected the original ID token');
  return context.source;
}

/** Preserve IDs before generated types are applied, including a revoke response with no body. */
async function decode(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text === '') return undefined;
  const parsed: unknown = JSON.parse(text, revive);
  return parsed;
}

/** Only validated integer tokens may bypass JSON string escaping. */
function integerToken(value: unknown): ReturnType<typeof JSON.rawJSON> {
  return JSON.rawJSON(decimalId(value));
}

/** List IDs come from ids.trakt, whereas list item IDs come from the standalone id field. */
function rankToken(value: unknown): number | ReturnType<typeof JSON.rawJSON> {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return value;
  return integerToken(value);
}

/** Check the original input before copying it. A single ID is iterable but must never become a list of digits. */
function validateSelection(ids: unknown): void {
  if (!Array.isArray(ids) || ids.some((id: unknown) => typeof id !== 'string')) throw new TypeError('Expected an array of history IDs');
  if (ids.length === 0 || new Set(ids).size !== ids.length) throw new TypeError('Choose distinct history IDs');
}

/** Only history notes need an ID. Other note targets may legitimately omit it. */
function hasId(target: unknown): target is { id: unknown } {
  if (typeof target !== 'object' || target === null) return false;
  if ('id' in target && target.id !== null) return true;
  if ('type' in target && target.type === 'history') throw new TypeError('Expected a history note target ID');
  return false;
}

/** Orval has already serialized the body. Only rewrite the top-level ID fields in Trakt's POST payloads. */
function encode(body: string): string {
  const payload: unknown = JSON.parse(body);
  if (typeof payload !== 'object' || payload === null) return body;
  if ('ids' in payload && Array.isArray(payload.ids)) {
    return JSON.stringify({ ...payload, ids: payload.ids.map((id: unknown) => integerToken(id)) });
  }
  if ('rank' in payload && Array.isArray(payload.rank)) {
    const rank = payload.rank.map((id: unknown) => rankToken(id));
    return JSON.stringify({ ...payload, rank });
  }
  if (!('attached_to' in payload) || !hasId(payload.attached_to)) return body;
  const { attached_to: target } = payload;
  return JSON.stringify({ ...payload, attached_to: { ...target, id: integerToken(target.id) } });
}

const SEARCH_PATH = /^\/search\/(?:recent_by_id\/global\/)?[a-z]+(?:%2C[a-z]+)+(?:\/exact)?$/u;

/** Only the search type segment uses literal comma separators. Preserve encoded query and ID data. */
function searchUrl(input: RequestInfo | URL): RequestInfo | URL {
  if (!(input instanceof URL) || !SEARCH_PATH.test(input.pathname)) return input;
  const url = new URL(input);
  url.pathname = url.pathname.replaceAll('%2C', ',');
  return url;
}

/** Apply exact integer encoding before reserving a write slot or sending credentials. */
function exactRequests(request: typeof fetch): typeof fetch {
  return async (input, init): Promise<Response> => {
    if (init?.method !== 'POST' || typeof init.body !== 'string') return request(searchUrl(input), init);
    return request(input, { ...init, body: encode(init.body) });
  };
}

export { decimalId, decode, exactRequests, validateSelection };
