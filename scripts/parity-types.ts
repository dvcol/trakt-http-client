/** Flatten named aliases, including arrays and every nested member of a union. */
type Shape<Value, Native extends boolean = false> = Value extends (infer Item)[]
  ? Shape<Item, Native>[]
  : Value extends object
    ? { [Key in keyof Value]: Native extends true ? Field<Key, Value[Key]> : Shape<Value[Key]> }
    : Value;
type Decimal<Value> = Value extends number ? string : Value;
type Field<Key, Value> = Key extends 'id' ? Decimal<Value> : Shape<Value, true>;

/** Compare optional keys as well as values. Plain mutual assignment misses added optional properties. */
type Equal<Left, Right> =
  (<Value>(input: Value) => Value extends Left ? true : false) extends <Value>(input: Value) => Value extends Right ? true : false ? true : false;
/** The two native certification branches collapse to one identical record. Compare each. */
type Each<Alternatives, Flat> = Alternatives extends unknown ? Equal<Alternatives, Flat> : never;

/** The SDK also accepts v1 search order, with no repeated type. */
type Single<Value> = Value extends `${string},${string}` ? never : Value;
type Orders<Values extends string, First extends string = Values> = First extends unknown
  ? First | `${First},${Orders<Exclude<Values, First>>}`
  : never;
type Search<Value> = Orders<Extract<Single<Value>, string>> | Extract<Value, null>;
type Check<Value extends true> = Value;
type Result<Value> = Value extends { _output: infer Data } ? Data : never;
type ResponseShape<Value> = Shape<Result<Value>, true>;

/** Keep the documented exact playback, reorder and history-note inputs. */
type Body<Id, Value> = Id extends 'postSyncHistoryRemove'
  ? { [Key in keyof Value]: Key extends 'ids' ? DecimalList<Value[Key]> : Value[Key] }
  : Id extends 'postNotesCreate'
    ? Shape<Value, true>
    : Id extends 'postSyncFavoritesReorder' | 'postSyncWatchlistReorder' | 'postUsersListsListReorder' | 'postUsersListsListReorderItems'
      ? { [Key in keyof Value]: Key extends 'rank' ? DecimalList<Value[Key]> : Value[Key] }
      : Value;
type DecimalList<Value> = Value extends number[] ? string[] : Value;

type Extra<Id> = Id extends `getSearch${'Query' | 'Exact' | 'Lookup' | 'Trending'}${'' | 'Default'}`
  ? 'full' | 'images'
  : Id extends 'getMoviesPeople' | 'getShowsPeople' | 'getShowsSeasonPeople' | 'getShowsEpisodePeople'
    ? 'full'
    : never;
type QueryField<Id, Key, Value> = Key extends 'extended'
  ? Value | Extra<Id>
  : Key extends 'limit'
    ? 'all' extends Value
      ? Value | string
      : Value
    : Value;
type Query<Id, Value> = { [Key in keyof Value]: QueryField<Id, Key, Value[Key]> } & (Id extends 'getSearchQuery' | 'getSearchQueryDefault'
  ? { fields?: string }
  : Id extends 'getUsersListsListItems'
    ? { type?: string }
    : unknown);
type Params<Value> = object extends Value ? Value | undefined : Value;
/** Preserve the complete set of allowed lengths, including every optional trailing argument. */
type Tuple<Values extends unknown[]> = Values extends [infer First, ...infer Rest]
  ? undefined extends First
    ? [First?, ...Tuple<Rest>]
    : [First, ...Tuple<Rest>]
  : [];
export type { Tuple, Each, Search, Decimal, Body, Check, Equal, Params, Query, ResponseShape, Result, Shape };
