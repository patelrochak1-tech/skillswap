import { Pool } from "@neondatabase/serverless";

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

function getPool(): Pool {
  const url = process.env.DATABASE_URL;
  if (!url || !url.trim()) {
    throw new DatabaseConfigError(
      "DATABASE_URL is not configured. Add your Neon PostgreSQL connection string in .env.local or Vercel Environment Variables."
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
  if (_overrideAdapter) {
    return _overrideAdapter.query<T>(text, params);
  }
  const pool = getPool();
  const res = await pool.query(text, params);
  return { rows: res.rows as T[], rowCount: res.rowCount };
}

export async function withTransaction<T>(
  fn: (client: DbClient) => Promise<T>
): Promise<T> {
  if (_overrideAdapter) {
    return _overrideAdapter.withTransaction(fn);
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
