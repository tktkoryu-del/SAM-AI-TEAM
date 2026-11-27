import { Pool, type PoolClient } from "pg";

let pool: Pool | undefined;

export function getPool(): Pool {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_NOT_CONFIGURED");
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
      ssl: process.env.DATABASE_SSL === "disable"
        ? false
        : process.env.DATABASE_SSL === "require"
          ? { rejectUnauthorized: false }
          : { rejectUnauthorized: true },
    });
  }
  return pool;
}

export async function withTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    // Preserve the original failure if BEGIN failed or ROLLBACK itself errors.
    try {
      await client.query("ROLLBACK");
    } catch {
      // The connection is still released in finally; the original error is more useful.
    }
    throw error;
  } finally {
    client.release();
  }
}

export interface AppUserRow {
  id: string;
  email: string;
  role: "user" | "admin";
  status: "active" | "suspended" | "deleted";
}

export async function resolveAppUser(subject: string, email: string): Promise<AppUserRow> {
  return withTransaction(async client => {
    const result = await client.query<AppUserRow>(
      `INSERT INTO app_users (auth_subject, email)
       VALUES ($1, $2)
       ON CONFLICT (auth_subject) DO UPDATE SET email = EXCLUDED.email
       RETURNING id, email, role, status`,
      [subject, email.toLowerCase()],
    );
    const user = result.rows[0];
    if (!user) throw new Error("USER_RESOLUTION_FAILED");
    await client.query(
      "INSERT INTO wallets (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING",
      [user.id],
    );
    return user;
  });
}
