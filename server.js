const pool = require('./db/pool');
const app = require('./app');

const port = process.env.PORT || 3000;

const server = app.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});

let stopping = false;

function stop() {
  if (stopping) {
    return;
  }

  stopping = true;

  server.close(async () => {
    try {
      await pool.end();
      console.log('Database connection closed');
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  });
}

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
