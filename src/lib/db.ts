import { Pool } from "@neondatabase/serverless";
import { createRequire } from "node:module";
import path from "node:path";

export interface QueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number | null;
}

export interface DbClient {
  query<T = Record<string, unknown>>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResult<T>>;
}

export interface DbAdapter {
  query<T = Record<string, unknown>>(
    text: string,
    params?: unknown[]
  ): Promise<QueryResult<T>>;
  withTransaction<T>(fn: (client: DbClient) => Promise<T>): Promise<T>;
}

export class DatabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseConfigError";
  }
}

let _pool: Pool | null = null;
let _overrideAdapter: DbAdapter | null = null;
let _devLocalAdapter: DbAdapter | null = null;
let _devTxChain: Promise<void> = Promise.resolve();

function getDevLocalAdapter(): DbAdapter | null {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.USE_LOCAL_PGLITE !== "1" ||
    (process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0)
  ) {
    return null;
  }
  if (_devLocalAdapter) return _devLocalAdapter;

  const req = createRequire(import.meta.url);
  const { PGlite } = req("@electric-sql/pglite") as {
    PGlite: new (dataDir?: string) => {
      waitReady: Promise<void>;
      query: <T>(
        text: string,
        params?: unknown[]
      ) => Promise<{ rows: T[]; affectedRows?: number }>;
      transaction: <T>(
        fn: (tx: {
          query: <R>(
            text: string,
            params?: unknown[]
          ) => Promise<{ rows: R[]; affectedRows?: number }>;
        }) => Promise<T>
      ) => Promise<T>;
    };
  };

  const dataDir = path.join(process.cwd(), ".pglite-dev");
  const pg = new PGlite(dataDir);

  const wrap = (executor: {
    query: <T>(
      text: string,
      params?: unknown[]
    ) => Promise<{ rows: T[]; affectedRows?: number }>;
  }): DbClient => ({
    query: async <T = Record<string, unknown>>(
      text: string,
      params?: unknown[]
    ) => {
      const res = await executor.query<T>(text, params);
      return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
    },
  });

  _devLocalAdapter = {
    query: async <T = Record<string, unknown>>(
      text: string,
      params?: unknown[]
    ) => {
      await pg.waitReady;
      const res = await pg.query<T>(text, params);
      return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
    },
    withTransaction: <T>(fn: (client: DbClient) => Promise<T>): Promise<T> => {
      const run = _devTxChain.then(async () => {
        await pg.waitReady;
        return pg.transaction(async (tx) => fn(wrap(tx)));
      });
      _devTxChain = run.then(
        () => undefined,
        () => undefined
      );
      return run;
    },
  };

  return _devLocalAdapter;
}

function getDatabaseUrl(): string | undefined {
  const candidates = [
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.NEON_DATABASE_URL,
  ];
  return candidates.find((v) => v && v.trim().length > 0)?.trim();
}

function getPool(): Pool {
  const url = getDatabaseUrl();
  if (!url) {
    throw new DatabaseConfigError(
      "DATABASE_URL is not configured. Add your Neon PostgreSQL connection string in .env.local or Vercel Environment Variables, then Redeploy."
    );
  }
  if (!_pool) {
    _pool = new Pool({ connectionString: url });
  }
  return _pool;
}

export function setDbAdapterForTests(adapter: DbAdapter | null): void {
  _overrideAdapter = adapter;
}

export async function dbQuery<T = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  const activeAdapter = _overrideAdapter ?? getDevLocalAdapter();
  if (activeAdapter) {
    return activeAdapter.query<T>(text, params);
  }
  const pool = getPool();
  const res = await pool.query(text, params);
  return { rows: res.rows as T[], rowCount: res.rowCount };
}

export async function withTransaction<T>(
  fn: (client: DbClient) => Promise<T>
): Promise<T> {
  const activeAdapter = _overrideAdapter ?? getDevLocalAdapter();
  if (activeAdapter) {
    return activeAdapter.withTransaction(fn);
  }
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const wrapped: DbClient = {
      query: async <R = Record<string, unknown>>(
        text: string,
        params?: unknown[]
      ) => {
        const res = await client.query(text, params);
        return { rows: res.rows as R[], rowCount: res.rowCount };
      },
    };
    const result = await fn(wrapped);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
