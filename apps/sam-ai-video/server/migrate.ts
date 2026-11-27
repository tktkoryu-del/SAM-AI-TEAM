import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { getPool } from "./db";

/**
 * Apply ordered SQL migrations once per database. A PostgreSQL advisory lock
 * prevents two preview instances from applying the same migration together.
 */
export async function runMigrations(): Promise<void> {
  const directory = path.join(process.cwd(), "database", "migrations");
  const files = (await readdir(directory))
    .filter(name => /^\d+_[a-z0-9_]+\.sql$/i.test(name))
    .sort();

  if (files.length === 0) {
    throw new Error("NO_DATABASE_MIGRATIONS_FOUND");
  }

  const client = await getPool().connect();
  let locked = false;

  try {
    await client.query("SELECT pg_advisory_lock($1)", ["72194001"]);
    locked = true;

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    for (const file of files) {
      const alreadyApplied = await client.query(
        "SELECT 1 FROM schema_migrations WHERE version = $1",
        [file],
      );
      if (alreadyApplied.rowCount) continue;

      const sql = await readFile(path.join(directory, file), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (version) VALUES ($1)",
          [file],
        );
        await client.query("COMMIT");
        console.log(`SAM AI VIDEO applied database migration: ${file}`);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }
  } finally {
    if (locked) {
      try {
        await client.query("SELECT pg_advisory_unlock($1)", ["72194001"]);
      } catch {
        // Releasing the connection also releases any session advisory lock.
      }
    }
    client.release();
  }
}
