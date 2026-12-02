import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { Buffer } from 'node:buffer'
import { timingSafeEqual } from 'node:crypto'
import { rateLimit } from 'express-rate-limit'
import User from '../models/User.js'
import { JWT_SECRET, OWNER_ACCESS_KEY } from '../config/env.js'

const router = Router()
const ownerLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { message: 'Quá nhiều lần thử khóa chủ sở hữu. Vui lòng thử lại sau 15 phút.' },
})

function hasValidOwnerKey(value) {
  if (typeof value !== 'string' || !OWNER_ACCESS_KEY) return false
  const provided = Buffer.from(value)
  const expected = Buffer.from(OWNER_ACCESS_KEY)
  return provided.length === expected.length && timingSafeEqual(provided, expected)
}

function validRegistrationPassword(password) {
  return typeof password === 'string'
    && password.length >= 8
    && /\p{N}/u.test(password)
    && /[^\p{L}\p{N}]/u.test(password)
}

router.post('/register', async (req, res, next) => {
  try {
    const { username, password, role } = req.body
    const accountName = typeof username === 'string' ? username.trim() : ''
    if (accountName.length < 8) {
      return res.status(400).json({ message: 'Tên tài khoản phải có ít nhất 8 ký tự' })
    }
    if (!validRegistrationPassword(password)) {
      return res.status(400).json({ message: 'Mật khẩu cần ít nhất 8 ký tự, gồm số và ký tự đặc biệt' })
    }
    if (!['student', 'teacher'].includes(role)) {
      return res.status(400).json({ message: 'Vai trò không hợp lệ' })
    }
    if (await User.exists({ username: accountName })) {
      return res.status(409).json({ message: 'Tên tài khoản đã được sử dụng' })
    }

    const user = await User.create({
      username: accountName,
      password: await bcrypt.hash(password, 12),
      role,
    })
    const token = jwt.sign(
      { sub: user._id, role: user.role, isOwner: false },
      JWT_SECRET,
      { expiresIn: '30m' },
    )
    return res.status(201).json({
      token,
      user: { id: user._id, username: user.username, role: user.role, isOwner: false },
    })
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: 'Tên tài khoản đã được sử dụng' })
    }
    return next(error)
  }
})

router.post('/login', async (req, res, next) => {
  try {
    const { username, password, ownerKey, expectedRole } = req.body
    const accountName = typeof username === 'string' ? username.trim() : ''
    const user = await User.findOne({ username: accountName })
    if (user?.status === 'locked') {
      return res.status(403).json({ message: 'Tài khoản đã bị khóa' })
    }
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Tên đăng nhập hoặc mật khẩu không đúng' })
    }
    if (expectedRole && (!['student', 'teacher'].includes(expectedRole) || user.role !== expectedRole)) {
      return res.status(403).json({
        message: expectedRole === 'teacher'
          ? 'Tài khoản này không thuộc vai trò giảng viên.'
          : 'Tài khoản này không thuộc vai trò học sinh.',
      })
    }
    const isOwner = user.role === 'admin'
    if (isOwner && !hasValidOwnerKey(ownerKey)) {
      return res.status(401).json({ message: 'Tên đăng nhập hoặc mật khẩu không đúng' })
    }
    const token = jwt.sign({ sub: user._id, role: user.role, isOwner }, JWT_SECRET, {
      expiresIn: '30m',
    })
    res.json({
      token,
      user: { id: user._id, username: user.username, role: user.role, isOwner },
    })
  } catch (error) {
    next(error)
  }
})

router.post('/owner-login', ownerLoginLimiter, (req, res) => {
  if (!hasValidOwnerKey(req.body?.ownerKey)) {
    return res.status(401).json({ message: 'Khóa chủ sở hữu không đúng' })
  }

  const user = {
    id: 'owner',
    username: 'Chủ sở hữu',
    name: 'Chủ sở hữu',
    initials: 'CSH',
    role: 'admin',
    isOwner: true,
  }
  const token = jwt.sign({ sub: user.id, role: user.role, isOwner: true }, JWT_SECRET, { expiresIn: '30m' })
  res.json({ token, user })
})

export default router
