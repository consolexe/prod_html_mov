const mysql = require('mysql2/promise')

const {
  MYSQL_HOST = '127.0.0.1',
  MYSQL_PORT = 3306,
  MYSQL_USER = 'root',
  MYSQL_PASSWORD = '',
  MYSQL_DATABASE = 'movies_app'
} = process.env

const pool = mysql.createPool({
  host: MYSQL_HOST,
  port: MYSQL_PORT,
  user: MYSQL_USER,
  password: MYSQL_PASSWORD,
  database: MYSQL_DATABASE,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
})

async function createUser(username, email, password_hash) {
  const sql = 'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)'
  const [res] = await pool.execute(sql, [username, email, password_hash])
  return res.insertId
}

async function getUserByUsername(username) {
  const [rows] = await pool.execute('SELECT * FROM users WHERE username = ?', [username])
  return rows[0]
}

async function getUserByEmail(email) {
  const [rows] = await pool.execute('SELECT * FROM users WHERE email = ?', [email])
  return rows[0]
}

async function getUserById(id) {
  const [rows] = await pool.execute('SELECT id, username, email, created_at FROM users WHERE id = ?', [id])
  return rows[0]
}

async function createComment(user_id, movie_id, text, parent_comment_id = null) {
  const sql = 'INSERT INTO comments (user_id, movie_id, parent_comment_id, text) VALUES (?, ?, ?, ?)'
  const [res] = await pool.execute(sql, [user_id, movie_id, parent_comment_id, text])
  const insertId = res.insertId
  const [rows] = await pool.execute(
    'SELECT c.*, u.username FROM comments c JOIN users u ON c.user_id = u.id WHERE c.id = ?',
    [insertId]
  )
  return rows[0]
}

async function getCommentsByMovie(movie_id) {
  const sql = `SELECT c.id, c.user_id, u.username, c.movie_id, c.parent_comment_id, c.text, c.created_at
               FROM comments c
               JOIN users u ON c.user_id = u.id
               WHERE c.movie_id = ?
               ORDER BY c.created_at ASC`;
  const [rows] = await pool.execute(sql, [movie_id])
  return rows
}

async function addLike(user_id, movie_id = null, comment_id = null) {
  const sql = 'INSERT IGNORE INTO likes (user_id, movie_id, comment_id) VALUES (?, ?, ?)'
  const [res] = await pool.execute(sql, [user_id, movie_id, comment_id])
  return res.insertId
}

async function removeLike(user_id, movie_id = null, comment_id = null) {
  const sql = 'DELETE FROM likes WHERE user_id = ? AND ((movie_id IS NULL AND ? IS NULL) OR movie_id = ?) AND ((comment_id IS NULL AND ? IS NULL) OR comment_id = ?)'
  const [res] = await pool.execute(sql, [user_id, movie_id, movie_id, comment_id, comment_id])
  return res.affectedRows
}

async function hasUserLiked(user_id, movie_id = null, comment_id = null) {
  const sql = 'SELECT id FROM likes WHERE user_id = ? AND movie_id <=> ? AND comment_id <=> ? LIMIT 1'
  const [rows] = await pool.execute(sql, [user_id, movie_id, comment_id])
  return !!rows.length
}

async function countLikes(movie_id = null, comment_id = null) {
  const sql = 'SELECT COUNT(*) as cnt FROM likes WHERE movie_id <=> ? AND comment_id <=> ?'
  const [rows] = await pool.execute(sql, [movie_id, comment_id])
  return rows[0] ? rows[0].cnt : 0
}

// Tags
async function getTagByName(name) {
  const [rows] = await pool.execute('SELECT * FROM tags WHERE name = ?', [name])
  return rows[0]
}

async function createTag(name) {
  const [res] = await pool.execute('INSERT IGNORE INTO tags (name) VALUES (?)', [name])
  if (res.insertId) return getTagByName(name)
  return getTagByName(name)
}

async function addTagToMovie(movie_id, tag_id) {
  const [res] = await pool.execute('INSERT IGNORE INTO movie_tags (movie_id, tag_id) VALUES (?, ?)', [movie_id, tag_id])
  return res.insertId
}

async function removeTagFromMovie(movie_id, tag_id) {
  const [res] = await pool.execute('DELETE FROM movie_tags WHERE movie_id = ? AND tag_id = ?', [movie_id, tag_id])
  return res.affectedRows
}

async function getTagsForMovie(movie_id) {
  const sql = `SELECT t.id, t.name FROM tags t JOIN movie_tags mt ON t.id = mt.tag_id WHERE mt.movie_id = ? ORDER BY t.name`;
  const [rows] = await pool.execute(sql, [movie_id])
  return rows
}

async function getMovieById(id) {
  const [rows] = await pool.execute('SELECT * FROM movies WHERE id = ?', [id])
  return rows[0]
}

async function insertMovieIfNotExists(movie) {
  // movie can be {id, title, filename, poster_url}
  if (!movie) return null
  // try insert with explicit id to keep parity with sqlite ids
  const sql = 'INSERT IGNORE INTO movies (id, title, filename, poster_url) VALUES (?, ?, ?, ?)'
  await pool.execute(sql, [movie.id || null, movie.title || null, movie.filename || null, movie.poster_url || null])
  return getMovieById(movie.id)
}

module.exports = {
  createUser,
  getUserByUsername,
  getUserByEmail,
  getUserById,
  createComment,
  getCommentsByMovie,
  addLike,
  removeLike,
  hasUserLiked,
  countLikes,
  getMovieById,
  insertMovieIfNotExists,
  getTagByName,
  createTag,
  addTagToMovie,
  removeTagFromMovie,
  getTagsForMovie,
  pool
}
