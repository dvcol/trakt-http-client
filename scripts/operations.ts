/** Retain the published history group. Derive every other name from the contract. */
const ALIASES = {
  getSyncHistoryGet: { resource: 'history', method: 'list' },
  postSyncHistoryAdd: { resource: 'history', method: 'add' },
  postSyncHistoryRemove: { resource: 'history', method: 'remove' },
} as const;

export const NAMING = { aliases: ALIASES, naming: 'resource' } as const;
