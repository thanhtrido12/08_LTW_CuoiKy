import express, { Router } from 'express'
import mongoose from 'mongoose'
import Exam from '../models/Exam.js'
import Question from '../models/Question.js'
import Subject from '../models/Subject.js'
import Submission from '../models/Submission.js'
import auth from '../middleware/auth.js'

const router = Router()

function normalizeExam(body) {
  const durationMinutes = Number(body.durationMinutes ?? 60)
  const startTime = body.startTime ? new Date(body.startTime) : new Date()
  const endTime = body.endTime
    ? new Date(body.endTime)
    : new Date(startTime.getTime() + (Number.isFinite(durationMinutes) ? durationMinutes : 60) * 60 * 1000)
  return {
    title: String(body.title || '').trim(),
    examCode: String(body.examCode || '').trim().toUpperCase(),
    subjectId: body.subjectId,
    durationMinutes,
    startTime,
    endTime,
    maxAttempts: Number(body.maxAttempts ?? 1),
    isShuffled: body.isShuffled === true,
    questions: Array.isArray(body.questions) ? body.questions : [],
  }
}

function validateExam(exam) {
  if (!exam.title || !exam.examCode) return 'Tên đề và mã đề là bắt buộc'
  if (!mongoose.isValidObjectId(exam.subjectId)) return 'Môn học không hợp lệ'
  if (!Number.isInteger(exam.durationMinutes) || exam.durationMinutes < 1) return 'Thời lượng phải là số nguyên dương'
  if (!Number.isInteger(exam.maxAttempts) || exam.maxAttempts < 1) return 'Số lượt thi phải là số nguyên dương'
  if (!exam.startTime || Number.isNaN(exam.startTime.getTime()) || !exam.endTime || Number.isNaN(exam.endTime.getTime())) {
    return 'Thời gian mở và đóng đề không hợp lệ'
  }
  if (exam.endTime <= exam.startTime) return 'Thời gian đóng đề phải sau thời gian mở đề'
  if (!exam.questions.length) return 'Đề thi phải có ít nhất một câu hỏi'
  if (exam.questions.some(id => !mongoose.isValidObjectId(id))) return 'Danh sách câu hỏi không hợp lệ'
  if (new Set(exam.questions.map(String)).size !== exam.questions.length) return 'Đề thi không được chứa câu hỏi trùng lặp'
  return ''
}

function handleExamError(error, res, next) {
  if (error.code === 11000) return res.status(409).json({ message: 'Mã đề thi đã tồn tại' })
  return next(error)
}

function shuffledIndexes(length) {
  const indexes = Array.from({ length }, (_, index) => index)
  for (let index = indexes.length - 1; index > 0; index--) {
    const randomIndex = Math.floor(Math.random() * (index + 1))
    ;[indexes[index], indexes[randomIndex]] = [indexes[randomIndex], indexes[index]]
  }
  return indexes
}

router.get('/active', auth(['student', 'teacher']), async (req, res, next) => {
  try {
    const now = new Date()
    const exams = await Exam.find({ deletedAt: null, startTime: { $lte: now }, endTime: { $gte: now } })
      .populate({ path: 'subjectId', select: 'subjectName', model: Subject })
      .sort({ startTime: 1 })
    res.json(exams)
  } catch (error) {
    next(error)
  }
})

router.get('/by-code/:examCode', auth('student'), async (req, res, next) => {
  try {
    const now = new Date()
    const exam = await Exam.findOne({
      examCode: String(req.params.examCode).trim().toUpperCase(),
      deletedAt: null,
      startTime: { $lte: now },
      endTime: { $gte: now },
    }).select('_id')
    if (!exam) return res.status(404).json({ message: 'Không tìm thấy kỳ thi đang mở với mã đề này.' })
    res.json({ id: exam._id })
  } catch (error) {
    next(error)
  }
})

router.get('/', auth(['teacher', 'admin']), async (req, res, next) => {
  try {
    const exams = await Exam.find({ deletedAt: null })
      .populate({ path: 'subjectId', select: 'subjectCode subjectName', model: Subject })
      .sort({ subjectId: 1, examCode: 1 })
      .limit(500)
    res.json(exams)
  } catch (error) {
    next(error)
  }
})

router.post('/', auth(['teacher', 'admin']), async (req, res, next) => {
  try {
    const body = req.body
    let questionIds = Array.isArray(body.questions) ? [...body.questions] : []
    if (!questionIds.length && body.randomDistribution) {
      for (const difficulty of ['easy', 'medium', 'hard']) {
        const count = Math.max(0, Number(body.randomDistribution[difficulty] || 0))
        if (!Number.isInteger(count)) {
          return res.status(400).json({ message: 'Số câu bốc ngẫu nhiên phải là số nguyên không âm.' })
        }
        const pool = await Question.find({
          subjectId: body.subjectId,
          difficulty,
          deletedAt: null,
        }).select('_id')
        if (pool.length < count) {
          return res.status(400).json({ message: `Không đủ câu hỏi mức ${difficulty === 'easy' ? 'dễ' : difficulty === 'medium' ? 'trung bình' : 'khó'} trong ngân hàng.` })
        }
        const shuffled = [...pool]
        for (let index = shuffled.length - 1; index > 0; index--) {
          const randomIndex = Math.floor(Math.random() * (index + 1))
          ;[shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]]
        }
        questionIds.push(...shuffled.slice(0, count).map(question => question._id))
      }
    }
    const examData = normalizeExam({ ...body, questions: questionIds })
    const validationError = validateExam(examData)
    if (validationError) return res.status(400).json({ message: validationError })
    const [subject, questionCount] = await Promise.all([
      Subject.exists({ _id: examData.subjectId, deletedAt: null }),
      Question.countDocuments({ _id: { $in: questionIds }, subjectId: examData.subjectId, deletedAt: null }),
    ])
    if (!subject) return res.status(400).json({ message: 'Môn học không tồn tại hoặc đang ở Thùng rác' })
    if (questionCount !== new Set(questionIds.map(String)).size) {
      return res.status(400).json({ message: 'Một số câu hỏi không hợp lệ hoặc không thuộc môn học đã chọn' })
    }
    const exam = await Exam.create({
      ...examData,
      totalQuestions: examData.questions.length,
    })
    res.status(201).json(exam)
  } catch (error) {
    handleExamError(error, res, next)
  }
})

router.put('/:id', auth(['teacher', 'admin']), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'ID đề thi không hợp lệ' })
    }
    const existing = await Exam.findOne({ _id: req.params.id, deletedAt: null })
    if (!existing) return res.status(404).json({ message: 'Không tìm thấy đề thi' })
    const merged = {
      title: existing.title,
      examCode: existing.examCode,
      subjectId: existing.subjectId,
      durationMinutes: existing.durationMinutes,
      startTime: existing.startTime,
      endTime: existing.endTime,
      maxAttempts: existing.maxAttempts,
      isShuffled: existing.isShuffled,
      questions: existing.questions,
      ...req.body,
    }
    const examData = normalizeExam(merged)
    const validationError = validateExam(examData)
    if (validationError) return res.status(400).json({ message: validationError })
    const [subject, questionCount] = await Promise.all([
      Subject.exists({ _id: examData.subjectId, deletedAt: null }),
      Question.countDocuments({ _id: { $in: examData.questions }, subjectId: examData.subjectId, deletedAt: null }),
    ])
    if (!subject) return res.status(400).json({ message: 'Môn học không tồn tại hoặc đang ở Thùng rác' })
    if (questionCount !== examData.questions.length) {
      return res.status(400).json({ message: 'Một số câu hỏi không hợp lệ hoặc không thuộc môn học đã chọn' })
    }
    const exam = await Exam.findOneAndUpdate(
      { _id: req.params.id, deletedAt: null },
      { ...examData, totalQuestions: examData.questions.length },
      {
        new: true,
        runValidators: true,
      })
    res.json(exam)
  } catch (error) {
    handleExamError(error, res, next)
  }
})

router.delete('/:id', auth(['teacher', 'admin']), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'ID đề thi không hợp lệ' })
    }
    const exam = await Exam.findOne({ _id: req.params.id, deletedAt: null })
    if (!exam) return res.status(404).json({ message: 'Không tìm thấy đề thi' })
    exam.deletedAt = new Date()
    exam.deletionBatchId = new mongoose.Types.ObjectId()
    await exam.save()
    res.status(204).send()
  } catch (error) {
    next(error)
  }
})

router.post('/:id/start', auth('student'), async (req, res, next) => {
  try {
    const exam = await Exam.findOne({ _id: req.params.id, deletedAt: null })
    if (!exam) return res.status(404).json({ message: 'Không tìm thấy kỳ thi' })
    const now = new Date()
    if (now < exam.startTime || now > exam.endTime) return res.status(403).json({ message: 'Ngoài thời gian mở đề' })
    let attempt = await Submission.findOne({ examId: exam._id, studentId: req.user.sub, status: 'in_progress' })
    if (!attempt) {
      const attempts = await Submission.countDocuments({ examId: exam._id, studentId: req.user.sub, status: 'submitted' })
      if (attempts >= exam.maxAttempts) return res.status(403).json({ message: 'Đã hết lượt thi' })
      const orderedIds = [...exam.questions]
      if (exam.isShuffled) {
        orderedIds.splice(0, orderedIds.length, ...shuffledIndexes(orderedIds.length).map(index => orderedIds[index]))
      }
      const questionDocuments = await Question.find({ _id: { $in: orderedIds } }).select('_id options')
      attempt = await Submission.create({
        examId: exam._id,
        studentId: req.user.sub,
        questionOrder: orderedIds,
        optionOrder: questionDocuments.map(question => ({
          questionId: question._id,
          optionOrder: exam.isShuffled ? shuffledIndexes(question.options.length) : question.options.map((_, index) => index),
        })),
        answers: [],
        startedAt: now,
        status: 'in_progress',
      })
    }
    const questionDocuments = await Question.find({ _id: { $in: attempt.questionOrder } })
      .select('-correctAnswers -explanation')
    const questions = attempt.questionOrder
      .map(questionId => {
        const question = questionDocuments.find(item => item._id.equals(questionId))
        if (!question) return null
        const optionOrder = (attempt.optionOrder || []).find(item => item.questionId.equals(questionId))?.optionOrder
          || question.options.map((_, index) => index)
        return {
          ...question.toObject(),
          options: optionOrder.map(index => question.options[index]),
        }
      })
      .filter(Boolean)
    res.json({ attemptId: attempt._id, startTime: attempt.startedAt, exam: { ...exam.toObject(), questions } })
  } catch (error) {
    next(error)
  }
})

router.post('/:id/submit', auth('student'), async (req, res, next) => {
  try {
    const exam = await Exam.findById(req.params.id)
    if (!exam) return res.status(404).json({ message: 'Không tìm thấy kỳ thi' })
    const now = new Date()
    const isAutoSubmitted = req.body.isAutoSubmitted === true
    if (now < exam.startTime || now.getTime() > exam.endTime.getTime() + 10000) {
      return res.status(403).json({ message: 'Ngoài thời gian mở đề' })
    }
    const attempt = await Submission.findOne({
      examId: exam._id,
      studentId: req.user.sub,
      status: 'in_progress',
    })
    if (!attempt) return res.status(409).json({ message: 'Không tìm thấy lượt thi đang làm' })
    const startedAt = attempt.startedAt
    if (now - startedAt > exam.durationMinutes * 60000 + 10000) {
      return res.status(403).json({ message: 'Đã vượt quá thời lượng làm bài' })
    }
    const elapsedSeconds = Math.max(0, Math.floor((now.getTime() - startedAt.getTime()) / 1000))
    const examEndSeconds = Math.max(0, Math.floor((exam.endTime.getTime() - startedAt.getTime()) / 1000))
    const durationSeconds = Math.min(elapsedSeconds, exam.durationMinutes * 60, examEndSeconds)
    const questions = await Question.find({ _id: { $in: attempt.questionOrder } })
    if (req.body.answers !== undefined && !Array.isArray(req.body.answers)) {
      return res.status(400).json({ message: 'Danh sách câu trả lời không hợp lệ.' })
    }
    const answers = req.body.answers || []
    if (answers.some(answer => !answer || typeof answer !== 'object' || Array.isArray(answer))) {
      return res.status(400).json({ message: 'Danh sách câu trả lời không hợp lệ.' })
    }
    const answerByQuestionId = new Map(answers.map(answer => [String(answer.questionId), answer]))
    if (answerByQuestionId.size !== answers.length) {
      return res.status(400).json({ message: 'Không thể gửi nhiều câu trả lời cho cùng một câu hỏi.' })
    }
    const allowedQuestionIds = new Set(attempt.questionOrder.map(String))
    for (const [questionId, answer] of answerByQuestionId) {
      if (!allowedQuestionIds.has(questionId) || !Array.isArray(answer.selectedOptions)) {
        return res.status(400).json({ message: 'Câu trả lời không hợp lệ.' })
      }
    }
    let totalCorrect = 0
    const details = attempt.questionOrder.map(questionId => {
      const question = questions.find(item => item._id.equals(questionId))
      const answer = answerByQuestionId.get(String(questionId))
      const optionOrder = (attempt.optionOrder || []).find(item => item.questionId.equals(questionId))?.optionOrder
        || question?.options.map((_, index) => index)
        || []
      const selected = answer ? answer.selectedOptions.map(index => optionOrder[index]) : []
      if (answer && (selected.some(index => !Number.isInteger(index)) || new Set(answer.selectedOptions).size !== answer.selectedOptions.length)) {
        throw Object.assign(new Error('Một hoặc nhiều lựa chọn không hợp lệ.'), { status: 400 })
      }
      const correct = question && question.correctAnswers.length === selected.length
        && question.correctAnswers.every(value => selected.includes(value))
      if (correct) totalCorrect++
      return {
        questionId,
        selectedOptions: selected,
        correct,
        correctAnswers: question?.correctAnswers || [],
        explanation: question?.explanation || '',
      }
    })
    const score = questions.length ? totalCorrect / questions.length * 10 : 0
    attempt.answers = details.map(({ questionId, selectedOptions }) => ({ questionId, selectedOptions }))
    attempt.score = score
    attempt.totalCorrect = totalCorrect
    attempt.durationSeconds = durationSeconds
    attempt.submittedAt = now
    attempt.isAutoSubmitted = isAutoSubmitted
    attempt.status = 'submitted'
    await attempt.save()
    res.json({
      submissionId: attempt._id,
      score: Math.round(score * 100) / 100,
      totalCorrect,
      totalQuestions: questions.length,
      durationSeconds,
    })
  } catch (error) {
    next(error)
  }
})

router.get('/:id/analytics', auth(['teacher', 'admin']), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'ID đề thi không hợp lệ' })
    }
    const examExists = await Exam.exists({ _id: req.params.id, deletedAt: null })
    if (!examExists) return res.status(404).json({ message: 'Không tìm thấy đề thi' })
    const examId = new mongoose.Types.ObjectId(req.params.id)
    const analytics = await Submission.aggregate([
      { $match: { examId, status: 'submitted' } },
      { $group: { _id: null, average: { $avg: '$score' }, highest: { $max: '$score' }, lowest: { $min: '$score' }, count: { $sum: 1 } } },
    ])
    const distribution = await Submission.aggregate([
      { $match: { examId, status: 'submitted' } },
      { $bucket: { groupBy: '$score', boundaries: [0, 5, 7, 8, 9, 11], default: 'other', output: { count: { $sum: 1 } } } },
      { $sort: { _id: 1 } },
    ])
    res.json({ summary: analytics[0] || { average: 0, highest: 0, lowest: 0, count: 0 }, distribution })
  } catch (error) {
    next(error)
  }
})

export default router
