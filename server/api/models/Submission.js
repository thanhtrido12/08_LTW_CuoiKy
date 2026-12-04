import mongoose from 'mongoose'

const submissionSchema = new mongoose.Schema({
  examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam' },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  questionOrder: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
  optionOrder: [{
    questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question' },
    optionOrder: [Number],
  }],
  answers: [{ questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question' }, selectedOptions: [Number] }],
  score: Number,
  totalCorrect: Number,
  durationSeconds: Number,
  startedAt: Date,
  submittedAt: Date,
  isAutoSubmitted: Boolean,
  status: { type: String, enum: ['in_progress', 'submitted'], default: 'submitted' },
}, { timestamps: true })

export default mongoose.models.Submission || mongoose.model('Submission', submissionSchema)
