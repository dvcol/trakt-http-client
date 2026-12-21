// Generated from contracts/trakt.json by pnpm run generate. Do not edit by hand.
import { createTransport, type ClientOptions } from '@dvcol/open-api-fetch-client';
export type ApiMoviesSummaryParams = {
  extended?: unknown;
};

/**
 * @nullable
 */
export type ApiMoviesSummary200Colors = {
  /** @nullable */
  poster?: string[] | null;
} | null;

/**
 * @nullable
 */
export type ApiMoviesSummary200IdsPlex = {
  /** @nullable */
  guid?: string | null;
  /** @nullable */
  slug?: string | null;
} | null;

export type ApiMoviesSummary200Ids = {
  /** @nullable */
  imdb?: string | null;
  /** @nullable */
  plex?: ApiMoviesSummary200IdsPlex;
  slug: string;
  /** @nullable */
  tmdb?: number | null;
  trakt: number;
};

/**
 * @nullable
 */
export type ApiMoviesSummary200Images = {
  banner: string[];
  clearart: string[];
  fanart: string[];
  logo: string[];
  poster: string[];
  thumb: string[];
} | null;

/**
 * @nullable
 */
export type ApiMoviesSummary200SocialIds = {
  /** @nullable */
  facebook?: string | null;
  /** @nullable */
  instagram?: string | null;
  /** @nullable */
  twitter?: string | null;
  /** @nullable */
  wikipedia?: string | null;
} | null;

export type ApiMoviesSummary200 = {
  /** @nullable */
  after_credits?: boolean | null;
  /** @nullable */
  available_translations?: string[] | null;
  /** @nullable */
  certification?: string | null;
  /** @nullable */
  colors?: ApiMoviesSummary200Colors;
  /** @nullable */
  comment_count?: number | null;
  /** @nullable */
  country?: string | null;
  /** @nullable */
  during_credits?: boolean | null;
  /** @nullable */
  genres?: string[] | null;
  /** @nullable */
  homepage?: string | null;
  ids: ApiMoviesSummary200Ids;
  /** @nullable */
  images?: ApiMoviesSummary200Images;
  /** @nullable */
  language?: string | null;
  /** @nullable */
  languages?: string[] | null;
  /** @nullable */
  original_title?: string | null;
  /** @nullable */
  overview?: string | null;
  /** @nullable */
  rating?: number | null;
  /** @nullable */
  released?: string | null;
  /** @nullable */
  runtime?: number | null;
  /** @nullable */
  social_ids?: ApiMoviesSummary200SocialIds;
  /** @nullable */
  status?: string | null;
  /** @nullable */
  subgenres?: string[] | null;
  /** @nullable */
  tagline?: string | null;
  title: string;
  /** @nullable */
  trailer?: string | null;
  /** @nullable */
  updated_at?: string | null;
  /** @nullable */
  votes?: number | null;
  /** @nullable */
  year?: number | null;
};

export type ApiMoviesTrendingParams = {
  extended?: unknown;
  /** @nullable */
  watchnow?: ApiMoviesTrendingWatchnow;
  /** @nullable */
  genres?: string | null;
  /** @nullable */
  subgenres?: string | null;
  /** @nullable */
  years?: string | null;
  /** @nullable */
  ratings?: string | null;
  /** @nullable */
  start_date?: string | null;
  /** @nullable */
  end_date?: string | null;
  /** @nullable */
  runtimes?: string | null;
  /** @nullable */
  countries?: string | null;
  /** @nullable */
  statuses?: string | null;
  /** @nullable */
  certifications?: string | null;
  /** @nullable */
  parental_nudity?: string | null;
  /** @nullable */
  parental_violence?: string | null;
  /** @nullable */
  parental_profanity?: string | null;
  /** @nullable */
  parental_alcohol?: string | null;
  /** @nullable */
  parental_frightening?: string | null;
  /** @nullable */
  parental_include_unrated?: boolean | null;
  /** @nullable */
  theme?: string | null;
  /** @nullable */
  page?: number | null;
  /** @nullable */
  limit?: number | null;
  /** @nullable */
  ignore_watched?: boolean | null;
  /** @nullable */
  ignore_collected?: boolean | null;
  /** @nullable */
  ignore_watchlisted?: boolean | null;
};

export type ApiMoviesTrendingWatchnow = (typeof ApiMoviesTrendingWatchnow)[keyof typeof ApiMoviesTrendingWatchnow] | null;

export const ApiMoviesTrendingWatchnow = {
  favorites: 'favorites',
  any: 'any',
  any_all: 'any_all',
  free: 'free',
  free_all: 'free_all',
  subscriptions: 'subscriptions',
  subscriptions_all: 'subscriptions_all',
} as const;

/**
 * @nullable
 */
export type ApiMoviesTrending200ItemMovieColors = {
  /** @nullable */
  poster?: string[] | null;
} | null;

/**
 * @nullable
 */
export type ApiMoviesTrending200ItemMovieIdsPlex = {
  /** @nullable */
  guid?: string | null;
  /** @nullable */
  slug?: string | null;
} | null;

export type ApiMoviesTrending200ItemMovieIds = {
  /** @nullable */
  imdb?: string | null;
  /** @nullable */
  plex?: ApiMoviesTrending200ItemMovieIdsPlex;
  slug: string;
  /** @nullable */
  tmdb?: number | null;
  trakt: number;
};

/**
 * @nullable
 */
export type ApiMoviesTrending200ItemMovieImages = {
  banner: string[];
  clearart: string[];
  fanart: string[];
  logo: string[];
  poster: string[];
  thumb: string[];
} | null;

/**
 * @nullable
 */
export type ApiMoviesTrending200ItemMovieSocialIds = {
  /** @nullable */
  facebook?: string | null;
  /** @nullable */
  instagram?: string | null;
  /** @nullable */
  twitter?: string | null;
  /** @nullable */
  wikipedia?: string | null;
} | null;

export type ApiMoviesTrending200ItemMovie = {
  /** @nullable */
  after_credits?: boolean | null;
  /** @nullable */
  available_translations?: string[] | null;
  /** @nullable */
  certification?: string | null;
  /** @nullable */
  colors?: ApiMoviesTrending200ItemMovieColors;
  /** @nullable */
  comment_count?: number | null;
  /** @nullable */
  country?: string | null;
  /** @nullable */
  during_credits?: boolean | null;
  /** @nullable */
  genres?: string[] | null;
  /** @nullable */
  homepage?: string | null;
  ids: ApiMoviesTrending200ItemMovieIds;
  /** @nullable */
  images?: ApiMoviesTrending200ItemMovieImages;
  /** @nullable */
  language?: string | null;
  /** @nullable */
  languages?: string[] | null;
  /** @nullable */
  original_title?: string | null;
  /** @nullable */
  overview?: string | null;
  /** @nullable */
  rating?: number | null;
  /** @nullable */
  released?: string | null;
  /** @nullable */
  runtime?: number | null;
  /** @nullable */
  social_ids?: ApiMoviesTrending200ItemMovieSocialIds;
  /** @nullable */
  status?: string | null;
  /** @nullable */
  subgenres?: string[] | null;
  /** @nullable */
  tagline?: string | null;
  title: string;
  /** @nullable */
  trailer?: string | null;
  /** @nullable */
  updated_at?: string | null;
  /** @nullable */
  votes?: number | null;
  /** @nullable */
  year?: number | null;
};

export type ApiMoviesTrending200Item = {
  movie: ApiMoviesTrending200ItemMovie;
  watchers: number;
};

export type ApiOauthAuthorizeParams = {
  response_type?: string;
  client_id?: string;
  redirect_uri?: string;
  state?: string;
  code_challenge?: string;
  code_challenge_method?: ApiOauthAuthorizeCodeChallengeMethod;
};

export type ApiOauthAuthorizeCodeChallengeMethod = (typeof ApiOauthAuthorizeCodeChallengeMethod)[keyof typeof ApiOauthAuthorizeCodeChallengeMethod];

export const ApiOauthAuthorizeCodeChallengeMethod = {
  S256: 'S256',
} as const;

export type ApiOauthDeviceCodeBody = {
  client_id: string;
};

export type ApiOauthDeviceCode200 = {
  device_code: string;
  expires_in: number;
  interval: number;
  user_code: string;
  verification_url: string;
};

export type ApiOauthDeviceTokenBody = {
  client_id: string;
  /** @deprecated */
  client_secret?: string;
  code: string;
};

export type ApiOauthDeviceToken200 = {
  access_token: string;
  created_at: number;
  expires_in: number;
  refresh_token: string;
  scope: string;
  token_type: string;
};

export type ApiOauthRevokeBody = {
  client_id: string;
  /** @deprecated */
  client_secret?: string;
  token: string;
};

export type ApiOauthTokenBody =
  | {
      client_id: string;
      /** @deprecated */
      client_secret?: string;
      code: string;
      code_verifier?: string;
      grant_type: string;
      redirect_uri: string;
    }
  | {
      client_id: string;
      /** @deprecated */
      client_secret?: string;
      grant_type: string;
      redirect_uri: string;
      refresh_token: string;
    };

export type ApiOauthToken200 = {
  access_token: string;
  created_at: number;
  expires_in: number;
  refresh_token: string;
  scope: string;
  token_type: string;
};

export type ApiOauthToken400 = {
  error: string;
  error_description: string;
};

export type ApiHistoryAddBodyEpisodesItemIds =
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      tmdb?: number | null;
      trakt: number;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      imdb: string;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      tmdb: number;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      tvdb: number;
    };

export type ApiHistoryAddBodyEpisodesItem = {
  ids: ApiHistoryAddBodyEpisodesItemIds;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryAddBodyMoviesItemIds =
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      trakt: number;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      slug: string;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
    }
  | {
      imdb: string;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      tmdb: number;
      /** @nullable */
      trakt?: number | null;
    }
  | null;

export type ApiHistoryAddBodyMoviesItem = {
  ids?: ApiHistoryAddBodyMoviesItemIds;
  /** @nullable */
  title?: string | null;
  /** @nullable */
  watched_at?: string | null;
  /** @nullable */
  year?: number | null;
};

export type ApiHistoryAddBodySeasonsItemIds =
  | {
      /** @nullable */
      tmdb?: number | null;
      trakt: number;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      tmdb: number;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      tvdb: number;
    };

export type ApiHistoryAddBodySeasonsItem = {
  ids: ApiHistoryAddBodySeasonsItemIds;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryAddBodyShowsItemIds =
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      trakt: number;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      slug: string;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      imdb: string;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      tmdb: number;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      tvdb: number;
    }
  | null;

export type ApiHistoryAddBodyShowsItemSeasonsItemEpisodesItem = {
  number: number;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryAddBodyShowsItemSeasonsItem = {
  /** @nullable */
  episodes?: ApiHistoryAddBodyShowsItemSeasonsItemEpisodesItem[] | null;
  number: number;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryAddBodyShowsItem = {
  ids?: ApiHistoryAddBodyShowsItemIds;
  /** @nullable */
  seasons?: ApiHistoryAddBodyShowsItemSeasonsItem[] | null;
  /** @nullable */
  title?: string | null;
  /** @nullable */
  watched_at?: string | null;
  /** @nullable */
  year?: number | null;
};

export type ApiHistoryAddBody = {
  /** @nullable */
  episodes?: ApiHistoryAddBodyEpisodesItem[] | null;
  /** @nullable */
  movies?: ApiHistoryAddBodyMoviesItem[] | null;
  /** @nullable */
  seasons?: ApiHistoryAddBodySeasonsItem[] | null;
  /** @nullable */
  shows?: ApiHistoryAddBodyShowsItem[] | null;
};

export type ApiHistoryAdd200Added = {
  episodes: number;
  movies: number;
};

export type ApiHistoryAdd200NotFoundEpisodesItemIds =
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      trakt: number;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      slug: string;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      imdb: string;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      tmdb: number;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      tvdb: number;
    }
  | null;

export type ApiHistoryAdd200NotFoundEpisodesItemSeasonsItemEpisodesItem = {
  number: number;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryAdd200NotFoundEpisodesItemSeasonsItem = {
  /** @nullable */
  episodes?: ApiHistoryAdd200NotFoundEpisodesItemSeasonsItemEpisodesItem[] | null;
  number: number;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryAdd200NotFoundEpisodesItem = {
  ids?: ApiHistoryAdd200NotFoundEpisodesItemIds;
  /** @nullable */
  seasons?: ApiHistoryAdd200NotFoundEpisodesItemSeasonsItem[] | null;
  /** @nullable */
  title?: string | null;
  /** @nullable */
  watched_at?: string | null;
  /** @nullable */
  year?: number | null;
};

export type ApiHistoryAdd200NotFoundMoviesItemIds =
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      trakt: number;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      slug: string;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
    }
  | {
      imdb: string;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      tmdb: number;
      /** @nullable */
      trakt?: number | null;
    }
  | null;

export type ApiHistoryAdd200NotFoundMoviesItem = {
  ids?: ApiHistoryAdd200NotFoundMoviesItemIds;
  /** @nullable */
  title?: string | null;
  /** @nullable */
  watched_at?: string | null;
  /** @nullable */
  year?: number | null;
};

export type ApiHistoryAdd200NotFoundSeasonsItemIds =
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      trakt: number;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      slug: string;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      imdb: string;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      tmdb: number;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      tvdb: number;
    }
  | null;

export type ApiHistoryAdd200NotFoundSeasonsItemSeasonsItemEpisodesItem = {
  number: number;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryAdd200NotFoundSeasonsItemSeasonsItem = {
  /** @nullable */
  episodes?: ApiHistoryAdd200NotFoundSeasonsItemSeasonsItemEpisodesItem[] | null;
  number: number;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryAdd200NotFoundSeasonsItem = {
  ids?: ApiHistoryAdd200NotFoundSeasonsItemIds;
  /** @nullable */
  seasons?: ApiHistoryAdd200NotFoundSeasonsItemSeasonsItem[] | null;
  /** @nullable */
  title?: string | null;
  /** @nullable */
  watched_at?: string | null;
  /** @nullable */
  year?: number | null;
};

export type ApiHistoryAdd200NotFoundShowsItemIds =
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      trakt: number;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      slug: string;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      imdb: string;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      tmdb: number;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      tvdb: number;
    }
  | null;

export type ApiHistoryAdd200NotFoundShowsItemSeasonsItemEpisodesItem = {
  number: number;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryAdd200NotFoundShowsItemSeasonsItem = {
  /** @nullable */
  episodes?: ApiHistoryAdd200NotFoundShowsItemSeasonsItemEpisodesItem[] | null;
  number: number;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryAdd200NotFoundShowsItem = {
  ids?: ApiHistoryAdd200NotFoundShowsItemIds;
  /** @nullable */
  seasons?: ApiHistoryAdd200NotFoundShowsItemSeasonsItem[] | null;
  /** @nullable */
  title?: string | null;
  /** @nullable */
  watched_at?: string | null;
  /** @nullable */
  year?: number | null;
};

export type ApiHistoryAdd200NotFound = {
  /** @nullable */
  episodes?: ApiHistoryAdd200NotFoundEpisodesItem[] | null;
  /** @nullable */
  movies?: ApiHistoryAdd200NotFoundMoviesItem[] | null;
  /** @nullable */
  seasons?: ApiHistoryAdd200NotFoundSeasonsItem[] | null;
  /** @nullable */
  shows?: ApiHistoryAdd200NotFoundShowsItem[] | null;
};

export type ApiHistoryAdd200Updated = {
  episodes: number;
  movies: number;
};

export type ApiHistoryAdd200 = {
  added: ApiHistoryAdd200Added;
  not_found: ApiHistoryAdd200NotFound;
  updated: ApiHistoryAdd200Updated;
};

export type ApiHistoryListParams = {
  extended?: unknown;
  /** @nullable */
  page?: number | null;
  /** @nullable */
  limit?: number | null;
  start_at?: string;
  end_at?: string;
};

export type ApiHistoryList200Item = {
  action: string;
  id: string;
  type: string;
  watched_at: string;
  [key: string]: unknown;
};

export type ApiHistoryRemoveBodyEpisodesItemIds =
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      tmdb?: number | null;
      trakt: number;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      imdb: string;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      tmdb: number;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      tvdb: number;
    };

export type ApiHistoryRemoveBodyEpisodesItem = {
  ids: ApiHistoryRemoveBodyEpisodesItemIds;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryRemoveBodyMoviesItemIds =
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      trakt: number;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      slug: string;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
    }
  | {
      imdb: string;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      tmdb: number;
      /** @nullable */
      trakt?: number | null;
    }
  | null;

export type ApiHistoryRemoveBodyMoviesItem = {
  ids?: ApiHistoryRemoveBodyMoviesItemIds;
  /** @nullable */
  title?: string | null;
  /** @nullable */
  watched_at?: string | null;
  /** @nullable */
  year?: number | null;
};

export type ApiHistoryRemoveBodySeasonsItemIds =
  | {
      /** @nullable */
      tmdb?: number | null;
      trakt: number;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      tmdb: number;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      tvdb: number;
    };

export type ApiHistoryRemoveBodySeasonsItem = {
  ids: ApiHistoryRemoveBodySeasonsItemIds;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryRemoveBodyShowsItemIds =
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      trakt: number;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      slug: string;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      imdb: string;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      tmdb: number;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      tvdb: number;
    }
  | null;

export type ApiHistoryRemoveBodyShowsItemSeasonsItemEpisodesItem = {
  number: number;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryRemoveBodyShowsItemSeasonsItem = {
  /** @nullable */
  episodes?: ApiHistoryRemoveBodyShowsItemSeasonsItemEpisodesItem[] | null;
  number: number;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryRemoveBodyShowsItem = {
  ids?: ApiHistoryRemoveBodyShowsItemIds;
  /** @nullable */
  seasons?: ApiHistoryRemoveBodyShowsItemSeasonsItem[] | null;
  /** @nullable */
  title?: string | null;
  /** @nullable */
  watched_at?: string | null;
  /** @nullable */
  year?: number | null;
};

export type ApiHistoryRemoveBody = {
  /** @nullable */
  episodes?: ApiHistoryRemoveBodyEpisodesItem[] | null;
  /** @nullable */
  ids?: string[] | null;
  /** @nullable */
  movies?: ApiHistoryRemoveBodyMoviesItem[] | null;
  /** @nullable */
  seasons?: ApiHistoryRemoveBodySeasonsItem[] | null;
  /** @nullable */
  shows?: ApiHistoryRemoveBodyShowsItem[] | null;
};

export type ApiHistoryRemove200Deleted = {
  episodes: number;
  movies: number;
};

export type ApiHistoryRemove200NotFoundEpisodesItemIds =
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      trakt: number;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      slug: string;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      imdb: string;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      tmdb: number;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      tvdb: number;
    }
  | null;

export type ApiHistoryRemove200NotFoundEpisodesItemSeasonsItemEpisodesItem = {
  number: number;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryRemove200NotFoundEpisodesItemSeasonsItem = {
  /** @nullable */
  episodes?: ApiHistoryRemove200NotFoundEpisodesItemSeasonsItemEpisodesItem[] | null;
  number: number;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryRemove200NotFoundEpisodesItem = {
  ids?: ApiHistoryRemove200NotFoundEpisodesItemIds;
  /** @nullable */
  seasons?: ApiHistoryRemove200NotFoundEpisodesItemSeasonsItem[] | null;
  /** @nullable */
  title?: string | null;
  /** @nullable */
  watched_at?: string | null;
  /** @nullable */
  year?: number | null;
};

export type ApiHistoryRemove200NotFoundMoviesItemIds =
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      trakt: number;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      slug: string;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
    }
  | {
      imdb: string;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      tmdb: number;
      /** @nullable */
      trakt?: number | null;
    }
  | null;

export type ApiHistoryRemove200NotFoundMoviesItem = {
  ids?: ApiHistoryRemove200NotFoundMoviesItemIds;
  /** @nullable */
  title?: string | null;
  /** @nullable */
  watched_at?: string | null;
  /** @nullable */
  year?: number | null;
};

export type ApiHistoryRemove200NotFoundSeasonsItemIds =
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      trakt: number;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      slug: string;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      imdb: string;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      tmdb: number;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      tvdb: number;
    }
  | null;

export type ApiHistoryRemove200NotFoundSeasonsItemSeasonsItemEpisodesItem = {
  number: number;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryRemove200NotFoundSeasonsItemSeasonsItem = {
  /** @nullable */
  episodes?: ApiHistoryRemove200NotFoundSeasonsItemSeasonsItemEpisodesItem[] | null;
  number: number;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryRemove200NotFoundSeasonsItem = {
  ids?: ApiHistoryRemove200NotFoundSeasonsItemIds;
  /** @nullable */
  seasons?: ApiHistoryRemove200NotFoundSeasonsItemSeasonsItem[] | null;
  /** @nullable */
  title?: string | null;
  /** @nullable */
  watched_at?: string | null;
  /** @nullable */
  year?: number | null;
};

export type ApiHistoryRemove200NotFoundShowsItemIds =
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      trakt: number;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      slug: string;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      imdb: string;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      tmdb: number;
      /** @nullable */
      trakt?: number | null;
      /** @nullable */
      tvdb?: number | null;
    }
  | {
      /** @nullable */
      imdb?: string | null;
      /** @nullable */
      slug?: string | null;
      /** @nullable */
      tmdb?: number | null;
      /** @nullable */
      trakt?: number | null;
      tvdb: number;
    }
  | null;

export type ApiHistoryRemove200NotFoundShowsItemSeasonsItemEpisodesItem = {
  number: number;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryRemove200NotFoundShowsItemSeasonsItem = {
  /** @nullable */
  episodes?: ApiHistoryRemove200NotFoundShowsItemSeasonsItemEpisodesItem[] | null;
  number: number;
  /** @nullable */
  watched_at?: string | null;
};

export type ApiHistoryRemove200NotFoundShowsItem = {
  ids?: ApiHistoryRemove200NotFoundShowsItemIds;
  /** @nullable */
  seasons?: ApiHistoryRemove200NotFoundShowsItemSeasonsItem[] | null;
  /** @nullable */
  title?: string | null;
  /** @nullable */
  watched_at?: string | null;
  /** @nullable */
  year?: number | null;
};

export type ApiHistoryRemove200NotFound = {
  /** @nullable */
  episodes?: ApiHistoryRemove200NotFoundEpisodesItem[] | null;
  /** @nullable */
  movies?: ApiHistoryRemove200NotFoundMoviesItem[] | null;
  /** @nullable */
  seasons?: ApiHistoryRemove200NotFoundSeasonsItem[] | null;
  /** @nullable */
  shows?: ApiHistoryRemove200NotFoundShowsItem[] | null;
};

export type ApiHistoryRemove200 = {
  deleted: ApiHistoryRemove200Deleted;
  not_found: ApiHistoryRemove200NotFound;
};

const getHeaders = (...sources: (RequestInit['headers'] | Record<string, string | number | boolean | bigint | readonly string[] | undefined>)[]) => {
  const seen = new Set<string>();
  const layers: [string, string | readonly string[]][][] = [];
  for (const source of sources.reverse()) {
    if (!source) continue;
    const entries =
      source instanceof Headers
        ? source.entries()
        : Symbol.iterator in source
          ? Array.from(source as Iterable<Iterable<string>>, (entry) => Array.from(entry) as [string, string])
          : Object.entries<string | number | boolean | bigint | readonly string[] | undefined>(source);
    const layer: [string, string | readonly string[]][] = [];
    for (const [name, value] of entries) {
      if (value !== undefined && !seen.has(name.toLowerCase())) layer.push([name, typeof value === 'object' ? value : String(value)]);
    }
    for (const [name] of layer) seen.add(name.toLowerCase());
    layers.push(layer);
  }
  return Object.fromEntries(layers.reverse().flat()) as Extract<RequestInit['headers'], Record<string, unknown>>;
};

export type apiMoviesSummaryResponse200 = {
  data: ApiMoviesSummary200;
  status: 200;
};

export type apiMoviesSummaryResponseSuccess = apiMoviesSummaryResponse200 & {
  headers: Headers;
};

export type apiMoviesSummaryResponse = apiMoviesSummaryResponseSuccess;

const getApiMoviesSummaryUrl = (id: string, params?: ApiMoviesSummaryParams) => {
  const normalizedParams = new URLSearchParams();

  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined) {
      normalizedParams.append(key, value === null ? 'null' : String(value));
    }
  });

  const stringifiedParams = normalizedParams.toString();

  return stringifiedParams.length > 0
    ? `/movies/${encodeURIComponent(String(id))}?${stringifiedParams}`
    : `/movies/${encodeURIComponent(String(id))}`;
};

const apiMoviesSummary =
  (send: Send) =>
  async (id: string, params?: ApiMoviesSummaryParams, options?: RequestInit): Promise<apiMoviesSummaryResponse> => {
    return send<apiMoviesSummaryResponse>(getApiMoviesSummaryUrl(id, params), {
      ...options,
      method: 'GET',
    });
  };

export type apiMoviesTrendingResponse200 = {
  data: ApiMoviesTrending200Item[];
  status: 200;
};

export type apiMoviesTrendingResponseSuccess = apiMoviesTrendingResponse200 & {
  headers: Headers;
};

export type apiMoviesTrendingResponse = apiMoviesTrendingResponseSuccess;

const getApiMoviesTrendingUrl = (params?: ApiMoviesTrendingParams) => {
  const normalizedParams = new URLSearchParams();

  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined) {
      normalizedParams.append(key, value === null ? 'null' : String(value));
    }
  });

  const stringifiedParams = normalizedParams.toString();

  return stringifiedParams.length > 0 ? `/movies/trending?${stringifiedParams}` : `/movies/trending`;
};

const apiMoviesTrending =
  (send: Send) =>
  async (params?: ApiMoviesTrendingParams, options?: RequestInit): Promise<apiMoviesTrendingResponse> => {
    return send<apiMoviesTrendingResponse>(getApiMoviesTrendingUrl(params), {
      ...options,
      method: 'GET',
    });
  };

export type apiOauthAuthorizeResponse200 = {
  data: unknown;
  status: 200;
};

export type apiOauthAuthorizeResponseSuccess = apiOauthAuthorizeResponse200 & {
  headers: Headers;
};

export type apiOauthAuthorizeResponse = apiOauthAuthorizeResponseSuccess;

const getApiOauthAuthorizeUrl = (params?: ApiOauthAuthorizeParams) => {
  const normalizedParams = new URLSearchParams();

  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined) {
      normalizedParams.append(key, value === null ? 'null' : String(value));
    }
  });

  const stringifiedParams = normalizedParams.toString();

  return stringifiedParams.length > 0 ? `/oauth/authorize?${stringifiedParams}` : `/oauth/authorize`;
};

const apiOauthAuthorize =
  (send: Send) =>
  async (params?: ApiOauthAuthorizeParams, options?: RequestInit): Promise<apiOauthAuthorizeResponse> => {
    return send<apiOauthAuthorizeResponse>(getApiOauthAuthorizeUrl(params), {
      ...options,
      method: 'GET',
    });
  };

export type apiOauthDeviceCodeResponse200 = {
  data: ApiOauthDeviceCode200;
  status: 200;
};

export type apiOauthDeviceCodeResponseSuccess = apiOauthDeviceCodeResponse200 & {
  headers: Headers;
};

export type apiOauthDeviceCodeResponse = apiOauthDeviceCodeResponseSuccess;

const getApiOauthDeviceCodeUrl = () => {
  return `/oauth/device/code`;
};

const apiOauthDeviceCode =
  (send: Send) =>
  async (apiOauthDeviceCodeBody?: ApiOauthDeviceCodeBody, options?: RequestInit): Promise<apiOauthDeviceCodeResponse> => {
    return send<apiOauthDeviceCodeResponse>(getApiOauthDeviceCodeUrl(), {
      ...options,
      method: 'POST',
      headers: getHeaders({ 'Content-Type': 'application/json' }, options?.headers),
      body: JSON.stringify(apiOauthDeviceCodeBody),
    });
  };

export type apiOauthDeviceTokenResponse200 = {
  data: ApiOauthDeviceToken200;
  status: 200;
};

export type apiOauthDeviceTokenResponse400 = {
  data: unknown;
  status: 400;
};

export type apiOauthDeviceTokenResponseSuccess = apiOauthDeviceTokenResponse200 & {
  headers: Headers;
};
export type apiOauthDeviceTokenResponseError = apiOauthDeviceTokenResponse400 & {
  headers: Headers;
};

export type apiOauthDeviceTokenResponse = apiOauthDeviceTokenResponseSuccess | apiOauthDeviceTokenResponseError;

const getApiOauthDeviceTokenUrl = () => {
  return `/oauth/device/token`;
};

const apiOauthDeviceToken =
  (send: Send) =>
  async (apiOauthDeviceTokenBody?: ApiOauthDeviceTokenBody, options?: RequestInit): Promise<apiOauthDeviceTokenResponse> => {
    return send<apiOauthDeviceTokenResponse>(getApiOauthDeviceTokenUrl(), {
      ...options,
      method: 'POST',
      headers: getHeaders({ 'Content-Type': 'application/json' }, options?.headers),
      body: JSON.stringify(apiOauthDeviceTokenBody),
    });
  };

export type apiOauthRevokeResponse200 = {
  data: unknown;
  status: 200;
};

export type apiOauthRevokeResponseSuccess = apiOauthRevokeResponse200 & {
  headers: Headers;
};

export type apiOauthRevokeResponse = apiOauthRevokeResponseSuccess;

const getApiOauthRevokeUrl = () => {
  return `/oauth/revoke`;
};

const apiOauthRevoke =
  (send: Send) =>
  async (apiOauthRevokeBody?: ApiOauthRevokeBody, options?: RequestInit): Promise<apiOauthRevokeResponse> => {
    return send<apiOauthRevokeResponse>(getApiOauthRevokeUrl(), {
      ...options,
      method: 'POST',
      headers: getHeaders({ 'Content-Type': 'application/json' }, options?.headers),
      body: JSON.stringify(apiOauthRevokeBody),
    });
  };

export type apiOauthTokenResponse200 = {
  data: ApiOauthToken200;
  status: 200;
};

export type apiOauthTokenResponse400 = {
  data: ApiOauthToken400;
  status: 400;
};

export type apiOauthTokenResponseSuccess = apiOauthTokenResponse200 & {
  headers: Headers;
};
export type apiOauthTokenResponseError = apiOauthTokenResponse400 & {
  headers: Headers;
};

export type apiOauthTokenResponse = apiOauthTokenResponseSuccess | apiOauthTokenResponseError;

const getApiOauthTokenUrl = () => {
  return `/oauth/token`;
};

const apiOauthToken =
  (send: Send) =>
  async (apiOauthTokenBody?: ApiOauthTokenBody, options?: RequestInit): Promise<apiOauthTokenResponse> => {
    return send<apiOauthTokenResponse>(getApiOauthTokenUrl(), {
      ...options,
      method: 'POST',
      headers: getHeaders({ 'Content-Type': 'application/json' }, options?.headers),
      body: JSON.stringify(apiOauthTokenBody),
    });
  };

export type apiHistoryAddResponse200 = {
  data: ApiHistoryAdd200;
  status: 200;
};

export type apiHistoryAddResponseSuccess = apiHistoryAddResponse200 & {
  headers: Headers;
};

export type apiHistoryAddResponse = apiHistoryAddResponseSuccess;

const getApiHistoryAddUrl = () => {
  return `/sync/history`;
};

const apiHistoryAdd =
  (send: Send) =>
  async (apiHistoryAddBody?: ApiHistoryAddBody, options?: RequestInit): Promise<apiHistoryAddResponse> => {
    return send<apiHistoryAddResponse>(getApiHistoryAddUrl(), {
      ...options,
      method: 'POST',
      headers: getHeaders({ 'Content-Type': 'application/json' }, options?.headers),
      body: JSON.stringify(apiHistoryAddBody),
    });
  };

export type apiHistoryListResponse200 = {
  data: ApiHistoryList200Item[];
  status: 200;
};

export type apiHistoryListResponseSuccess = apiHistoryListResponse200 & {
  headers: Headers;
};

export type apiHistoryListResponse = apiHistoryListResponseSuccess;

const getApiHistoryListUrl = (type: string, id: string, params?: ApiHistoryListParams) => {
  const normalizedParams = new URLSearchParams();

  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined) {
      normalizedParams.append(key, value === null ? 'null' : String(value));
    }
  });

  const stringifiedParams = normalizedParams.toString();

  return stringifiedParams.length > 0
    ? `/sync/history/${encodeURIComponent(String(type))}/${encodeURIComponent(String(id))}?${stringifiedParams}`
    : `/sync/history/${encodeURIComponent(String(type))}/${encodeURIComponent(String(id))}`;
};

const apiHistoryList =
  (send: Send) =>
  async (type: string, id: string, params?: ApiHistoryListParams, options?: RequestInit): Promise<apiHistoryListResponse> => {
    return send<apiHistoryListResponse>(getApiHistoryListUrl(type, id, params), {
      ...options,
      method: 'GET',
    });
  };

export type apiHistoryRemoveResponse200 = {
  data: ApiHistoryRemove200;
  status: 200;
};

export type apiHistoryRemoveResponseSuccess = apiHistoryRemoveResponse200 & {
  headers: Headers;
};

export type apiHistoryRemoveResponse = apiHistoryRemoveResponseSuccess;

const getApiHistoryRemoveUrl = () => {
  return `/sync/history/remove`;
};

const apiHistoryRemove =
  (send: Send) =>
  async (apiHistoryRemoveBody?: ApiHistoryRemoveBody, options?: RequestInit): Promise<apiHistoryRemoveResponse> => {
    return send<apiHistoryRemoveResponse>(getApiHistoryRemoveUrl(), {
      ...options,
      method: 'POST',
      headers: getHeaders({ 'Content-Type': 'application/json' }, options?.headers),
      body: JSON.stringify(apiHistoryRemoveBody),
    });
  };

type Send = <Result>(path: string, init: RequestInit) => Promise<Result>;

export function createClient(options: ClientOptions) {
  const send = createTransport(options) as Send;
  return {
    movies: { summary: apiMoviesSummary(send), trending: apiMoviesTrending(send) },
    oauth: {
      authorize: apiOauthAuthorize(send),
      deviceCode: apiOauthDeviceCode(send),
      deviceToken: apiOauthDeviceToken(send),
      revoke: apiOauthRevoke(send),
      token: apiOauthToken(send),
    },
    history: { add: apiHistoryAdd(send), list: apiHistoryList(send), remove: apiHistoryRemove(send) },
  };
}
