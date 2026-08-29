import fs from 'fs';
import path from 'path';
import sql from 'mssql';
import { config } from '../src/config';

async function main() {
  console.log(config.db, 'Initializing database... with DB Data');
  const master = await new sql.ConnectionPool({
    server: config.db.server,
    port: config.db.port,
    database: 'master',
    user: config.db.user,
    password: config.db.password,
    options: { encrypt: config.db.encrypt, trustServerCertificate: config.db.trustServerCertificate },
    connectionTimeout: config.db.connectionTimeout
  }).connect();

  await master.request().query(`
    IF DB_ID(N'${config.db.database.replace(/'/g, "''")}') IS NULL
    BEGIN
      CREATE DATABASE [${config.db.database.replace(/]/g, ']]')}]
    END
  `);
  await master.close();

  const db = await new sql.ConnectionPool({
    server: config.db.server,
    port: config.db.port,
    database: config.db.database,
    user: config.db.user,
    password: config.db.password,
    options: { encrypt: config.db.encrypt, trustServerCertificate: config.db.trustServerCertificate }
  }).connect();

  const schema = fs.readFileSync(path.join(process.cwd(), 'schema.sql'), 'utf8');
  // mssql does not understand GO batches directly; split them.
  for (const batch of schema.split(/^GO\s*$/gim).map(s => s.trim()).filter(Boolean)) {
    await db.request().batch(batch);
  }
  await db.close();
  console.log(`Database initialized: ${config.db.database}`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
