import 'dotenv/config';
import pg from 'pg';

const useUrl = Boolean(process.env.DATABASE_URL);

const pool = new pg.Pool(
  useUrl
    ? {
        connectionString: process.env.DATABASE_URL,
        // Only needed when connecting through the External URL
        ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
      }
    : {
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
      }
);

export default pool;