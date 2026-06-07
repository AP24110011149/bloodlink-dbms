const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'bloodlink.sqlite');
const db = new Database(dbPath);

console.log('--- DBMS Project Setup ---');

// Set WAL mode for concurrency
db.pragma('journal_mode = WAL');

const schemaPath = path.join(__dirname, 'schema.sql');
const schema = fs.readFileSync(schemaPath, 'utf8');

try {
    // Execute schema
    db.exec(schema);
    console.log('✅ Schema updated with Triggers, Views, and Indexes.');
} catch (err) {
    console.error('❌ Schema error:', err.message);
}

db.close();
console.log('--- Setup Complete ---');
