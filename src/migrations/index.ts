import * as migration_20260613_215357_init from './20260613_215357_init';

export const migrations = [
  {
    up: migration_20260613_215357_init.up,
    down: migration_20260613_215357_init.down,
    name: '20260613_215357_init'
  },
];
