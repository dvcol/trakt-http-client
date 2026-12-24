/** Retain the published history group. Derive every other name from the contract. */
export const ALIASES = {
  getSyncHistoryGet: { resource: 'history', method: 'list' },
  postSyncHistoryAdd: { resource: 'history', method: 'add' },
  postSyncHistoryRemove: { resource: 'history', method: 'remove' },
} as const;
