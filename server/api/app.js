/* global process */
import express from 'express'
import cors from 'cors'
import authRoutes from './routes/authRoutes.js'
import questionRoutes from './routes/questionRoutes.js'
import examRoutes from './routes/examRoutes.js'
import examImportRoutes from './routes/examImportRoutes.js'
import submissionRoutes from './routes/submissionRoutes.js'
import subjectRoutes from './routes/subjectRoutes.js'
import userRoutes from './routes/userRoutes.js'
import trashRoutes from './routes/trashRoutes.js'
import mongoose from 'mongoose'

const app = express()
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1)
const configuredOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map(origin => origin.trim()).filter(Boolean)
  : []
const localDevelopmentOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
]
const allowedOrigins = process.env.NODE_ENV === 'production'
  ? configuredOrigins
  : [...new Set([...localDevelopmentOrigins, ...configuredOrigins])]

if (process.env.NODE_ENV === 'production' && configuredOrigins.length === 0) {
  throw new Error('CORS_ORIGIN phải được cấu hình trong môi trường production')
}

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
    return callback(new Error('Origin không được phép truy cập API'))
  },
}))
app.use(express.json())
app.get('/api/health', (req, res) => {
  res.json({ api: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' })
})
app.use('/api/auth', authRoutes)
app.use('/api/questions', questionRoutes)
app.use('/api/exams/import', examImportRoutes)
app.use('/api/exams', examRoutes)
app.use('/api/submissions', submissionRoutes)
app.use('/api/subjects', subjectRoutes)
app.use('/api/users', userRoutes)
app.use('/api/trash', trashRoutes)

app.use((error, req, res, next) => {
  console.error(error)
  void req
  void next
  res.status(error.status || 500).json({ message: error.message || 'Lỗi máy chủ' })
})

export default app
