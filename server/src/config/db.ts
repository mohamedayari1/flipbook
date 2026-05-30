import sql from 'mssql';
import { env } from './env.js';

/**
 * SQL Server connection configuration
 */
const config: sql.config = {
  server: env.db.server,
  port: env.db.port,
  database: env.db.database,
  user: env.db.user,
  password: env.db.password,
  options: {
    encrypt: false, // Set to true for Azure
    trustServerCertificate: true, // Dev only
    enableArithAbort: true,
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
};

let pool: sql.ConnectionPool | null = null;

/**
 * Get or create database connection pool
 */
export async function getPool(): Promise<sql.ConnectionPool> {
  if (pool && pool.connected) {
    return pool;
  }

  pool = await sql.connect(config);
  console.log('Database connected');
  return pool;
}

/**
 * Execute a parameterized query
 */
export async function query<T = sql.IRecordSet<any>>(
  queryText: string,
  params?: Record<string, any>
): Promise<sql.IResult<T>> {
  const poolConnection = await getPool();
  const request = poolConnection.request();

  // Add parameters
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      request.input(key, value);
    }
  }

  return request.query<T>(queryText);
}

/**
 * Execute a query and return first record or null
 */
export async function queryOne<T>(
  queryText: string,
  params?: Record<string, any>
): Promise<T | null> {
  const result = await query<T>(queryText, params);
  return result.recordset[0] ?? null;
}

/**
 * Close database connection
 */
export async function closePool(): Promise<void> {
  if (pool) {
    await pool.close();
    pool = null;
    console.log('Database connection closed');
  }
}

export { sql };
