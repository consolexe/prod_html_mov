const path = require('path')
const fs = require('fs')
const sqlite3 = require('sqlite3').verbose()

const DB_PATH = path.resolve(__dirname, 'movies.sqlite')

const db = new sqlite3.Database(DB_PATH)

function init() {
    return new Promise((resolve, reject) => {
        db.run(
            `CREATE TABLE IF NOT EXISTS movies (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                filename TEXT NOT NULL UNIQUE,
                poster_url TEXT
            )`,
            (err) => {
                if (err) return reject(err)
                resolve()
            }
        )
    })
}

function all(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) return reject(err)
            resolve(rows)
        })
    })
}

function get(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) return reject(err)
            resolve(row)
        })
    })
}

function run(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err) return reject(err)
            resolve(this)
        })
    })
}

async function insertMovie(title, filename, poster_url = null) {
    try {
        const res = await run(
            'INSERT OR IGNORE INTO movies (title, filename, poster_url) VALUES (?, ?, ?)',
            [title, filename, poster_url]
        )
        return res.lastID
    } catch (err) {
        throw err
    }
}

async function findByFilename(filename) {
    return get('SELECT * FROM movies WHERE filename = ?', [filename])
}

async function findById(id) {
    return get('SELECT * FROM movies WHERE id = ?', [id])
}

async function updatePosterByFilename(filename, poster_url) {
    return run('UPDATE movies SET poster_url = ? WHERE filename = ?', [poster_url, filename])
}

async function getAllMovies(q) {
    if (q) {
        const like = `%${q.toLowerCase()}%`
        return all('SELECT * FROM movies WHERE LOWER(title) LIKE ? ORDER BY id', [like])
    }
    return all('SELECT * FROM movies ORDER BY id')
}

async function syncFromFolder(folderPath) {
    const files = fs.readdirSync(folderPath)
    let added = 0
    for (const f of files) {
        const full = path.join(folderPath, f)
        const st = fs.statSync(full)
        if (st.isFile()) {
            const filename = f
            const title = path.parse(f).name
            const exists = await findByFilename(filename)
            if (!exists) {
                await insertMovie(title, filename, null)
                added++
            }
        }
    }
    return { added }
}

module.exports = {
    init,
    all,
    get,
    run,
    insertMovie,
    findByFilename,
    findById,
    updatePosterByFilename,
    getAllMovies,
    syncFromFolder,
    _raw: db
}