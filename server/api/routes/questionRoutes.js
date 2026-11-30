import express, { Router } from 'express'
import { Buffer } from 'node:buffer'
import mongoose from 'mongoose'
import Exam from '../models/Exam.js'
import Question from '../models/Question.js'
import Subject from '../models/Subject.js'
import auth from '../middleware/auth.js'
import readExamWorkbook from '../utils/readExamWorkbook.js'
import readQuestionCsv from '../utils/readQuestionCsv.js'

const router = Router()

function normalizeQuestion(body) {
  return {
    content: String(body.content || '').trim(),
    subjectId: body.subjectId,
    options: Array.isArray(body.options)
      ? body.options.map(option => String(option || '').trim())
      : [],
    correctAnswers: Array.isArray(body.correctAnswers)
      ? body.correctAnswers.map(Number)
      : [],
    difficulty: body.difficulty,
    type: body.type,
    explanation: String(body.explanation || '').trim(),
  }
}

function validateQuestion(question) {
  if (!question.content) return 'Nội dung câu hỏi là bắt buộc'
  if (!mongoose.isValidObjectId(question.subjectId)) return 'Môn học không hợp lệ'
  if (question.options.length < 2 || question.options.some(option => !option)) {
    return 'Câu hỏi phải có ít nhất hai đáp án và không để trống đáp án'
  }
  if (!['easy', 'medium', 'hard'].includes(question.difficulty)) return 'Độ khó không hợp lệ'
  if (!['single', 'multiple'].includes(question.type)) return 'Loại câu hỏi không hợp lệ'
  if (!question.correctAnswers.length || question.correctAnswers.some(answer =>
    !Number.isInteger(answer) || answer < 0 || answer >= question.options.length
  )) return 'Danh sách đáp án đúng không hợp lệ'
  if (new Set(question.correctAnswers).size !== question.correctAnswers.length) {
    return 'Danh sách đáp án đúng không được trùng lặp'
  }
  if (question.type === 'single' && question.correctAnswers.length !== 1) {
    return 'Câu hỏi một đáp án chỉ được có một đáp án đúng'
  }
  return ''
}

router.post('/import-csv', auth(['teacher', 'admin']), express.text({ type: ['text/csv', 'text/plain'], limit: '10mb' }), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.query.subjectId)) {
      return res.status(400).json({ message: 'Vui lòng chọn môn học hợp lệ.' })
    }
    const subject = await Subject.findOne({ _id: req.query.subjectId, deletedAt: null })
    if (!subject) return res.status(400).json({ message: 'Môn học không tồn tại hoặc đang ở Thùng rác.' })
    let questions
    try {
      questions = readQuestionCsv(req.body, subject._id)
    } catch (error) {
      return res.status(400).json({ message: error.message })
    }
    const imported = await Question.insertMany(questions)
    res.status(201).json({ imported: imported.length })
  } catch (error) {
    return next(error)
  }
})

router.post(
  '/import-excel',
  auth(['teacher', 'admin']),
  express.raw({
    type: ['application/octet-stream', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    limit: '10mb',
  }),
  async (req, res, next) => {
    try {
      if (!Buffer.isBuffer(req.body)) {
        return res.status(400).json({ message: 'Không nhận được file Excel hợp lệ.' })
      }
      if (!mongoose.isValidObjectId(req.query.subjectId)) {
        return res.status(400).json({ message: 'Vui lòng chọn môn học hợp lệ.' })
      }
      const subject = await Subject.findOne({ _id: req.query.subjectId, deletedAt: null })
      if (!subject) return res.status(400).json({ message: 'Môn học không tồn tại hoặc đang ở Thùng rác.' })

      let questions
      try {
        questions = await readExamWorkbook(req.body, subject.subjectName)
      } catch (error) {
        return res.status(400).json({ message: error.message || 'Không thể đọc file Excel.' })
      }
      const imported = await Question.insertMany(
        questions.map(question => ({ ...question, subjectId: subject._id })),
      )
      return res.status(201).json({ imported: imported.length })
    } catch (error) {
      return next(error)
    }
  },
)

router.get('/', auth(['teacher', 'admin']), async (req, res, next) => {
  try {
    const { subjectId, difficulty, search, page = 1, limit = 20 } = req.query
    const filter = { deletedAt: null }
    if (subjectId) filter.subjectId = subjectId
    if (difficulty) filter.difficulty = difficulty
    if (search) filter.content = { $regex: search, $options: 'i' }
    const data = await Question.find(filter).sort({ createdAt: -1 }).skip((Number(page) - 1) * Number(limit)).limit(Number(limit))
    const total = await Question.countDocuments(filter)
    res.json({ data, pagination: { page: Number(page), limit: Number(limit), total } })
  } catch (error) {
    next(error)
  }
})

router.post('/', auth(['teacher', 'admin']), async (req, res, next) => {
  try {
    const questionData = normalizeQuestion(req.body)
    const validationError = validateQuestion(questionData)
    if (validationError) return res.status(400).json({ message: validationError })
    if (!await Subject.exists({ _id: questionData.subjectId, deletedAt: null })) {
      return res.status(400).json({ message: 'Môn học không tồn tại hoặc đang ở Thùng rác' })
    }
    const question = await Question.create(questionData)
    res.status(201).json(question)
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'Câu hỏi đã tồn tại' })
    next(error)
  }
})

router.put('/:id', auth(['teacher', 'admin']), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'ID câu hỏi không hợp lệ' })
    }
    const existing = await Question.findOne({ _id: req.params.id, deletedAt: null })
    if (!existing) return res.status(404).json({ message: 'Không tìm thấy câu hỏi' })
    const merged = {
      content: existing.content,
      subjectId: existing.subjectId,
      options: existing.options,
      correctAnswers: existing.correctAnswers,
      difficulty: existing.difficulty,
      type: existing.type,
      explanation: existing.explanation,
      ...req.body,
    }
    const questionData = normalizeQuestion(merged)
    const validationError = validateQuestion(questionData)
    if (validationError) return res.status(400).json({ message: validationError })
    if (!await Subject.exists({ _id: questionData.subjectId, deletedAt: null })) {
      return res.status(400).json({ message: 'Môn học không tồn tại hoặc đang ở Thùng rác' })
    }
    const question = await Question.findOneAndUpdate(
      { _id: req.params.id, deletedAt: null },
      questionData,
      { new: true, runValidators: true },
    )
    if (!question) return res.status(404).json({ message: 'Không tìm thấy câu hỏi' })
    res.json(question)
  } catch (error) {
    next(error)
  }
})

router.delete('/:id', auth(['teacher', 'admin']), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'ID câu hỏi không hợp lệ' })
    }
    const question = await Question.findOne({ _id: req.params.id, deletedAt: null })
    if (!question) return res.status(404).json({ message: 'Không tìm thấy câu hỏi' })
    const isUsed = await Exam.exists({ questions: question._id, deletedAt: null })
    if (isUsed) {
      return res.status(409).json({ message: 'Câu hỏi đang được đề thi sử dụng; hãy chuyển đề thi vào Thùng rác trước' })
    }
    question.deletedAt = new Date()
    question.deletionBatchId = new mongoose.Types.ObjectId()
    await question.save()
    res.status(204).send()
  } catch (error) {
    next(error)
  }
})

export default router
