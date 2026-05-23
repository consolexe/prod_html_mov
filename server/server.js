require('dotenv').config()
const express = require('express')
const path = require('path')
const fs = require('fs')
const cors = require('cors')
const { execFileSync } = require('child_process')
const db = require('./db')
const mysqlDb = require('./mysql_db')
let bcrypt
try {
  bcrypt = require('bcrypt')
} catch (e) {
  // on some environments (Windows) bcrypt native build may fail; fallback to bcryptjs
  bcrypt = require('bcryptjs')
}
const jwt = require('jsonwebtoken')

const JWT_SECRET = process.env.JWT_SECRET || 'change_me'

const app = express()
const port = 3000

app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(express.static('static'))
app.use(cors())

// Serve posters explicitly to avoid path resolution issues
app.use('/posters', express.static(path.join(__dirname, 'static', 'posters')))

app.get('/', (req, res) => {
  res.send('Hello World!')
})

async function getMovie(req, res) {
  try {
    const movie = req.movie
    if (!movie) return res.status(404).send('Movie not found')
    const videoPath = path.resolve(__dirname, 'movies', movie.filename)
    if (!fs.existsSync(videoPath)) return res.status(404).send('File not found')

    const stat = fs.statSync(videoPath)
    const fileSize = stat.size
    const range = req.headers.range

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-')
      const start = parseInt(parts[0], 10)
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1
      if (isNaN(start) || start >= fileSize) {
        res.status(416).send('Range not satisfiable')
        return
      }

      const chunkSize = end - start + 1
      const file = fs.createReadStream(videoPath, { start, end })
      const head = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': 'video/mp4'
      }
      res.writeHead(206, head)
      file.pipe(res)
    } else {
      const head = {
        'Content-Length': fileSize,
        'Content-Type': 'video/mp4'
      }
      res.writeHead(200, head)
      fs.createReadStream(videoPath).pipe(res)
    }
  } catch (err) {
    console.error(err)
    res.status(500).send('Server error')
  }
}

app.get('/movies/:id', async (req, res, next) => {
  const id = req.params.id
  try {
    const movie = await db.findById(id)
    if (!movie) return res.status(404).send('Movie not found')
    req.movie = movie
    next()
  } catch (err) {
    console.error(err)
    res.status(500).send('DB error')
  }
}, getMovie)

app.get('/movies', async (req, res) => {
  const q = req.query.q || ''
  try {
    const movies = await db.getAllMovies(q)
    res.json(movies)
  } catch (err) {
    console.error(err)
    res.status(500).send('DB error')
  }
})

// movie info endpoint (metadata only)
app.get('/movie-info/:id', async (req, res) => {
  try {
    const id = req.params.id
    const movie = await db.findById(id)
    if (!movie) return res.status(404).json({ error: 'not found' })
    res.json(movie)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'db error' })
  }
})

// Auth: register
app.post('/auth/register', async (req, res) => {
  try {
    const { username, email, password } = req.body
    if (!username || !email || !password) return res.status(400).json({ error: 'username, email and password required' })
    const existing = await mysqlDb.getUserByUsername(username) || await mysqlDb.getUserByEmail(email)
    if (existing) return res.status(409).json({ error: 'user exists' })
    const hash = await bcrypt.hash(password, 10)
    const id = await mysqlDb.createUser(username, email, hash)
    const token = jwt.sign({ id, username }, JWT_SECRET, { expiresIn: '7d' })
    res.json({ id, username, token })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'registration failed' })
  }
})

// Auth: login
app.post('/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body
    if (!username || !password) return res.status(400).json({ error: 'username and password required' })
    const user = await mysqlDb.getUserByUsername(username)
    if (!user) return res.status(401).json({ error: 'invalid credentials' })
    const ok = await bcrypt.compare(password, user.password_hash)
    if (!ok) return res.status(401).json({ error: 'invalid credentials' })
    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' })
    res.json({ id: user.id, username: user.username, token })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'login failed' })
  }
})

function authenticateToken(req, res, next) {
  const auth = req.headers.authorization
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ error: 'no token' })
  const token = auth.split(' ')[1]
  try {
    const payload = jwt.verify(token, JWT_SECRET)
    req.user = payload
    next()
  } catch (err) {
    return res.status(401).json({ error: 'invalid token' })
  }
}

// Comments: get comments for movie
app.get('/movies/:id/comments', async (req, res) => {
  try {
    const movieId = parseInt(req.params.id, 10)
    const comments = await mysqlDb.getCommentsByMovie(movieId)
    res.json(comments)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'failed to get comments' })
  }
})

// Comments: post a comment (requires auth)
app.post('/movies/:id/comments', authenticateToken, async (req, res) => {
  try {
    const movieId = parseInt(req.params.id, 10)
    const { text, parent_comment_id } = req.body
    if (!text || text.trim() === '') return res.status(400).json({ error: 'text required' })

    // ensure movie exists in MySQL; if not, try to copy from sqlite
    const mm = await mysqlDb.getMovieById(movieId)
    if (!mm) {
      const sqliteMovie = await db.findById(movieId)
      if (!sqliteMovie) return res.status(404).json({ error: 'movie not found' })
      await mysqlDb.insertMovieIfNotExists(sqliteMovie)
    }

    const created = await mysqlDb.createComment(req.user.id, movieId, text, parent_comment_id || null)
    res.status(201).json(created)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'failed to create comment' })
  }
})

// Likes: toggle like for a movie or comment (requires auth)
app.post('/movies/:id/like', authenticateToken, async (req, res) => {
  try {
    const movieId = parseInt(req.params.id, 10)
    const { comment_id } = req.body
    const commentId = comment_id ? Number(comment_id) : null

    // ensure movie exists in MySQL; if not, copy from sqlite
    const mm = await mysqlDb.getMovieById(movieId)
    if (!mm) {
      const sqliteMovie = await db.findById(movieId)
      if (!sqliteMovie) return res.status(404).json({ error: 'movie not found' })
      await mysqlDb.insertMovieIfNotExists(sqliteMovie)
    }

    const already = await mysqlDb.hasUserLiked(req.user.id, movieId, commentId)
    if (already) {
      await mysqlDb.removeLike(req.user.id, movieId, commentId)
      return res.json({ liked: false })
    } else {
      await mysqlDb.addLike(req.user.id, movieId, commentId)
      return res.json({ liked: true })
    }
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'failed to toggle like' })
  }
})

// Likes: get counts for movie or comment
app.get('/movies/:id/likes', async (req, res) => {
  try {
    const movieId = parseInt(req.params.id, 10)
    const commentId = req.query.comment_id ? Number(req.query.comment_id) : null
    const count = await mysqlDb.countLikes(movieId, commentId)
    let userLiked = false
    const auth = req.headers.authorization
    if (auth && auth.startsWith('Bearer ')) {
      try {
        const payload = jwt.verify(auth.split(' ')[1], JWT_SECRET)
        userLiked = await mysqlDb.hasUserLiked(payload.id, movieId, commentId)
      } catch (e) {}
    }
    res.json({ count, userLiked })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'failed to get likes' })
  }
})

// Tags: list tags for movie (public)
app.get('/movies/:id/tags', async (req, res) => {
  try {
    const movieId = parseInt(req.params.id, 10)
    const tags = await mysqlDb.getTagsForMovie(movieId)
    res.json(tags)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'failed to get tags' })
  }
})

// Tags: add tag to movie (requires auth)
app.post('/movies/:id/tags', authenticateToken, async (req, res) => {
  try {
    const movieId = parseInt(req.params.id, 10)
    const { name } = req.body
    if (!name || !name.trim()) return res.status(400).json({ error: 'tag name required' })
    const tagName = name.trim()

    // ensure movie exists in MySQL; if not, copy
    const mm = await mysqlDb.getMovieById(movieId)
    if (!mm) {
      const sqliteMovie = await db.findById(movieId)
      if (!sqliteMovie) return res.status(404).json({ error: 'movie not found' })
      await mysqlDb.insertMovieIfNotExists(sqliteMovie)
    }

    let tag = await mysqlDb.getTagByName(tagName)
    if (!tag) tag = await mysqlDb.createTag(tagName)
    await mysqlDb.addTagToMovie(movieId, tag.id)
    const tags = await mysqlDb.getTagsForMovie(movieId)
    res.status(201).json(tags)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'failed to add tag' })
  }
})

// Tags: remove tag from movie (requires auth)
app.delete('/movies/:id/tags/:tagId', authenticateToken, async (req, res) => {
  try {
    const movieId = parseInt(req.params.id, 10)
    const tagId = parseInt(req.params.tagId, 10)
    await mysqlDb.removeTagFromMovie(movieId, tagId)
    const tags = await mysqlDb.getTagsForMovie(movieId)
    res.json(tags)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'failed to remove tag' })
  }
})

app.post('/sync-movies', async (req, res) => {
  try {
    const folder = path.resolve(__dirname, 'movies')
    const result = await db.syncFromFolder(folder)
    res.json(result)
  } catch (err) {
    console.error(err)
    res.status(500).send('Sync error')
  }
})

// Serve or proxy Doom ZIP to avoid CORS when embedding emulator
app.get('/doom.zip', async (req, res) => {
  try {
    const localPath = path.join(__dirname, 'static', 'doom.zip')
    if (fs.existsSync(localPath)) {
      res.setHeader('Content-Type', 'application/zip')
      return res.sendFile(localPath)
    }

    const remote = 'https://archive.org/download/msdos_Doom_1993/msdos_Doom_1993.zip'
    const httpModule = remote.startsWith('https') ? require('https') : require('http')
    const { PassThrough } = require('stream')

    httpModule.get(remote, (remoteRes) => {
      if (remoteRes.statusCode >= 400) {
        res.status(502).send('Failed to fetch remote')
        return
      }
      // set headers
      res.setHeader('Content-Type', 'application/zip')
      if (remoteRes.headers['content-length']) res.setHeader('Content-Length', remoteRes.headers['content-length'])

      // stream to client and write to local cache file
      const pass = new PassThrough()
      remoteRes.pipe(pass)
      pass.pipe(res)

      // write to local file for caching
      const fileStream = fs.createWriteStream(localPath)
      pass.pipe(fileStream)

      remoteRes.on('error', (err) => {
        console.error('Remote fetch error', err)
      })
    }).on('error', (err) => {
      console.error('Request error', err)
      res.status(502).send('Proxy error')
    })
  } catch (err) {
    console.error(err)
    res.status(500).send('Server error')
  }
})

// Initialize DB and optionally sync on startup
db.init().then(async () => {
  try {
    // sync existing files into DB on first run
    const syncResult = await db.syncFromFolder(path.resolve(__dirname, 'movies'))
    if (syncResult && syncResult.added) console.log(`Synced ${syncResult.added} new movie(s) into DB`)
    // try to generate posters for movies without posters (if ffmpeg available)
    try {
      await generatePosters()
    } catch (err) {
      console.warn('Poster generation skipped or failed:', err.message || err)
    }
  } catch (err) {
    console.error('Initial sync failed:', err)
  }

  app.listen(port, () => {
    console.log(`Example app listening on port ${port}`)
  })
}).catch(err => {
  console.error('Failed to initialize DB', err)
})

async function generatePosters() {
  const staticPostersDir = path.resolve(__dirname, 'static', 'posters')
  if (!fs.existsSync(staticPostersDir)) fs.mkdirSync(staticPostersDir, { recursive: true })

  // check ffmpeg availability
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' })
  } catch (err) {
    throw new Error('ffmpeg not found on PATH — install ffmpeg to generate posters')
  }

  const movies = await db.getAllMovies()
  let generated = 0
  for (const m of movies) {
    if (m.poster_url) continue
    const videoPath = path.resolve(__dirname, 'movies', m.filename)
    if (!fs.existsSync(videoPath)) continue
    const outName = `${path.parse(m.filename).name}.jpg`
    const outPath = path.join(staticPostersDir, outName)
    try {
      // take a frame at 1 second
      execFileSync('ffmpeg', ['-y', '-ss', '00:00:01', '-i', videoPath, '-frames:v', '1', '-q:v', '2', '-update', '1', outPath])
      await db.updatePosterByFilename(m.filename, outName)
      generated++
    } catch (err) {
      console.warn('Failed to generate poster for', m.filename, err.message || err)
    }
  }
  console.log(`Generated ${generated} poster(s)`)
  return { generated }
}

// Endpoint to trigger poster generation manually
app.post('/generate-posters', async (req, res) => {
  try {
    const result = await generatePosters()
    res.json(result)
  } catch (err) {
    res.status(500).json({ error: err.message || String(err) })
  }
})
