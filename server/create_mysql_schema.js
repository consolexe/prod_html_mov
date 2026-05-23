const fs = require('fs')
const path = require('path')
const mysql = require('mysql2/promise')

const {
  MYSQL_HOST = '127.0.0.1',
  MYSQL_PORT = 3306,
  MYSQL_USER = 'root',
  MYSQL_PASSWORD = '',
  MYSQL_DATABASE = 'movies_app'
} = process.env

async function run() {
  const sqlPath = path.join(__dirname, 'mysql_init.sql')
  if (!fs.existsSync(sqlPath)) {
    console.error('mysql_init.sql not found in server directory')
    process.exit(1)
  }
  const sql = fs.readFileSync(sqlPath, 'utf8')

  const conn = await mysql.createConnection({
    host: MYSQL_HOST,
    port: MYSQL_PORT,
    user: MYSQL_USER,
    password: MYSQL_PASSWORD,
    multipleStatements: true
  })

  try {
    console.log('Connecting to MySQL at', MYSQL_HOST + ':' + MYSQL_PORT)
    await conn.query(sql)
    console.log('MySQL migration completed. Database and tables created/checked.')
  } catch (err) {
    console.error('MySQL migration error:', err.message || err)
    process.exitCode = 1
  } finally {
    await conn.end()
  }
}

run()
