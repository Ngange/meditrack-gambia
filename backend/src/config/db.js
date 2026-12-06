const { Pool } = require("pg");
const env = require("./env");

const pool = new Pool({
  connectionString: env.databaseUrl,
  // Hosted databases reached from outside their own network need an encrypted connection.
  ...(env.databaseSsl ? { ssl: { rejectUnauthorized: false } } : {}),
});

pool.on("error", (err) => {
  // eslint-disable-next-line no-console
  // A dropped idle connection (the host restarted the database) is not fatal: the pool opens a new one when needed.
  console.error("Unexpected error on idle PostgreSQL client", err.message);
});

module.exports = pool;
