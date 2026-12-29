import type { createClient, ApiUsersWatchedTyped200, ApiUsersWatchedTypedParams, apiUsersWatchedTypedResponseSuccess } from './generated/api.ts';

import { z } from 'zod';

const IDS = z.object({ slug: z.string(), trakt: z.int() });
const TITLE = z.object({ ids: IDS, title: z.string() });
const PLAY = z.object({ plays: z.int(), last_watched_at: z.string(), last_updated_at: z.string() });
const MOVIE = TITLE.extend({ year: z.int() });
const SHOW = TITLE.extend({ aired_episodes: z.int(), year: z.int().nullish() });
const EPISODE = z.object({ number: z.int(), plays: z.int(), last_watched_at: z.string() });
const SEASON = z.object({ number: z.int(), episodes: EPISODE.array() });
const FULL = {
  movie: PLAY.extend({ movie: MOVIE }),
  show: PLAY.extend({ show: SHOW, reset_at: z.string().nullish(), seasons: SEASON.array().nullish() }),
};

type Users = ReturnType<typeof createClient>['users'];
type Medium = 'movie' | 'show';
type Rows<Key extends Medium> = Extract<ApiUsersWatchedTyped200, Record<Key, unknown>[]>;
type WatchedPage<Key extends Medium> = Omit<apiUsersWatchedTypedResponseSuccess, 'data'> & { data: Rows<Key> };

interface Watched {
  watchedMovies: (id: string, options?: RequestInit) => Promise<WatchedPage<'movie'>>;
  watchedShows: (id: string, params?: ApiUsersWatchedTypedParams, options?: RequestInit) => Promise<WatchedPage<'show'>>;
}

/** Both full routes share a URL with a minimal record. Only return the matching array variant. */
function matches<Key extends Medium>(rows: ApiUsersWatchedTyped200, key: Key): rows is Rows<Key> {
  return Array.isArray(rows) && rows.every((row) => FULL[key].safeParse(row).success);
}

function watched(users: Users): Watched {
  return {
    async watchedMovies(id, options): Promise<WatchedPage<'movie'>> {
      const page = await users.watchedTyped(id, 'movies', undefined, options);
      if (!matches(page.data, 'movie')) throw new TypeError('Expected watched movies');
      return { ...page, data: page.data };
    },
    async watchedShows(id, params, options): Promise<WatchedPage<'show'>> {
      const page = await users.watchedTyped(id, 'shows', params, options);
      if (!matches(page.data, 'show')) throw new TypeError('Expected watched shows');
      return { ...page, data: page.data };
    },
  };
}
export { watched };
export type { Watched };
