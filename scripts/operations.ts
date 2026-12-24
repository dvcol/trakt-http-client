/** Preserve the fluent API independently of the provider's paths and tag order. */
export const ALIASES = {
  getMoviesSummary: { resource: 'movies', method: 'summary' },
  getMoviesTrending: { resource: 'movies', method: 'trending' },
  getSearchQuery: { resource: 'search', method: 'query' },
  getShowsSummary: { resource: 'shows', method: 'summary' },
  getShowsSeasons: { resource: 'shows', method: 'seasons' },
  getShowsSeasonInfo: { resource: 'seasons', method: 'summary' },
  getShowsSeasonEpisodes: { resource: 'seasons', method: 'episodes' },
  getShowsEpisodeSummary: { resource: 'episodes', method: 'summary' },
  getSyncHistoryGet: { resource: 'history', method: 'list' },
  postSyncHistoryAdd: { resource: 'history', method: 'add' },
  postSyncHistoryRemove: { resource: 'history', method: 'remove' },
  getOauthAuthorize: { resource: 'oauth', method: 'authorize' },
  postOauthToken: { resource: 'oauth', method: 'token' },
  postOauthRevoke: { resource: 'oauth', method: 'revoke' },
  postOauthDeviceCode: { resource: 'oauth', method: 'deviceCode' },
  postOauthDeviceToken: { resource: 'oauth', method: 'deviceToken' },
} as const;
