const fs = require('fs/promises');
const path = require('path');
const pool = require('./pool');

async function setup() {
  let client;

  try {
    const schema = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');
    const seed = await fs.readFile(path.join(__dirname, 'seed.sql'), 'utf8');

    client = await pool.connect();
    await client.query('BEGIN');
    await client.query(schema);
    await client.query(seed);
    await client.query('COMMIT');

    console.log('Database setup completed');
  } catch (error) {
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error(rollbackError.message);
      }
    }

    console.error('Database setup failed:', error.message);
    process.exitCode = 1;
  } finally {
    if (client) {
      client.release();
    }

    await pool.end();
  }
}

setup();
