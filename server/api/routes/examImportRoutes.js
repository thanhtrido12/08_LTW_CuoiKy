import express, { Router } from 'express'
import { Buffer } from 'node:buffer'
import mongoose from 'mongoose'
import Exam from '../models/Exam.js'
import Question from '../models/Question.js'
import Subject from '../models/Subject.js'
import auth from '../middleware/auth.js'
import readExamWorkbook from '../utils/readExamWorkbook.js'

const router = Router()

// POST /api/exams/import?subjectId=...&title=...[&examCode=...&durationMinutes=...&maxAttempts=...]
// Body: file .xlsx (tối đa 10 MB, sheet "Câu hỏi"). Chỉ admin.
router.post(
  '/',
  auth('admin'),
  express.raw({
    type: ['application/octet-stream', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    limit: '10mb',
  }),
  async (req, res, next) => {
    let importedIds = []
    try {
      if (!Buffer.isBuffer(req.body)) {
        return res.status(400).json({ message: 'Không nhận được file Excel hợp lệ.' })
      }
      if (!mongoose.isValidObjectId(req.query.subjectId)) {
        return res.status(400).json({ message: 'Vui lòng chọn môn học hợp lệ.' })
      }
      const title = String(req.query.title || '').trim()
      if (!title) return res.status(400).json({ message: 'Tên đề thi là bắt buộc.' })

      const subject = await Subject.findOne({ _id: req.query.subjectId, deletedAt: null })
      if (!subject) return res.status(400).json({ message: 'Môn học không tồn tại hoặc đang ở Thùng rác.' })

      const examCode = String(req.query.examCode || '').trim().toUpperCase()
        || `${subject.subjectCode}-${Date.now().toString(36).toUpperCase()}`
      if (await Exam.exists({ examCode })) {
        return res.status(409).json({ message: 'Mã đề thi đã tồn tại.' })
      }

      let questions
      try {
        questions = await readExamWorkbook(req.body, subject.subjectName)
      } catch (error) {
        return res.status(400).json({ message: error.message || 'Không thể đọc file Excel.' })
      }

      const inserted = await Question.insertMany(
        questions.map(question => ({ ...question, subjectId: subject._id })),
      )
      importedIds = inserted.map(question => question._id)

      const durationMinutes = Math.max(1, Number.parseInt(req.query.durationMinutes, 10) || 60)
      const maxAttempts = Math.max(1, Number.parseInt(req.query.maxAttempts, 10) || 1)
      const exam = await Exam.create({
        title,
        subjectId: subject._id,
        examCode,
        durationMinutes,
        maxAttempts,
        isShuffled: false,
        questions: importedIds,
        totalQuestions: importedIds.length,
        startTime: new Date(),
        endTime: new Date(Date.now() + 60 * 60 * 1000),
      })
      return res.status(201).json({ exam, imported: importedIds.length })
    } catch (error) {
      // Tạo đề thất bại -> xóa các câu hỏi vừa nhập để không để lại dữ liệu rác.
      if (importedIds.length) {
        await Question.deleteMany({ _id: { $in: importedIds } }).catch(() => {})
      }
      return next(error)
    }
  },
)

export default router
