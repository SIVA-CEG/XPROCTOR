const fs = require('fs');
const path = require('path');
const { pool } = require('./db');

async function runMigrations() {
  const migrationsDir = path.join(__dirname, 'migrations');

  try {
    // Get list of migration files
    const migrationFiles = fs.readdirSync(migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort(); // Sort to ensure proper order

    console.log('Found migration files:', migrationFiles);

    for (const file of migrationFiles) {
      console.log(`\nRunning migration: ${file}`);

      const filePath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(filePath, 'utf8');

      // Split SQL file by statements (basic approach)
      const statements = sql
        .split(';')
        .map(stmt => stmt.trim())
        .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'));

      for (const statement of statements) {
        if (statement.trim()) {
          try {
            await pool.query(statement);
            console.log('✓ Executed statement successfully');
          } catch (err) {
            console.error('✗ Error executing statement:', err.message);
            throw err;
          }
        }
      }

      console.log(`✓ Migration ${file} completed successfully`);
    }

    console.log('\n🎉 All migrations completed successfully!');
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run migrations if this script is executed directly
if (require.main === module) {
  runMigrations();
}

module.exports = { runMigrations };
