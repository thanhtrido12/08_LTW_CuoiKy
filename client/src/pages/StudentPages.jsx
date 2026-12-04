import { useEffect, useReducer, useState } from 'react'
import { NavLink, useNavigate, useParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ExamCard from '../components/ExamCard'
import Logo from '../components/Logo'
import Shell from '../components/Shell'
import StatCard from '../components/StatCard'
import { apiRequest } from '../function/api/apiClient'
import useActiveExams from '../function/hooks/useActiveExams'
import useAuth from '../function/hooks/useAuth'
import examReducer from '../function/reducers/examReducer'
import useTimer from '../function/hooks/useTimer'
import formatTime from '../function/utils/formatTime'

function loadDraft(attemptId, questions) {
  try {
    const saved = JSON.parse(localStorage.getItem(`exam-draft-${attemptId}`) || '{}')
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {}
    const questionById = new Map(questions.map(question => [String(question._id), question]))
    return Object.fromEntries(Object.entries(saved).filter(([questionId, answer]) => {
      const question = questionById.get(questionId)
      if (!question) return false
      const isValidOption = option => Number.isInteger(option) && option >= 0 && option < question.options.length
      return question.type === 'multiple'
        ? Array.isArray(answer) && answer.every(isValidOption) && new Set(answer).size === answer.length
        : isValidOption(answer)
    }))
  } catch {
    return {}
  }
}

export function StudentDashboard() {
  const { exams, loading, error } = useActiveExams()
  const { user } = useAuth()
  const [summary, setSummary] = useState({ completed: 0, average: 0, totalMinutes: 0 })
  const [summaryLoading, setSummaryLoading] = useState(true)
  const [summaryError, setSummaryError] = useState('')

  useEffect(() => {
    let active = true
    apiRequest('/api/submissions/mine/summary')
      .then(result => { if (active) setSummary(result) })
      .catch(requestError => { if (active) setSummaryError(requestError.message) })
      .finally(() => { if (active) setSummaryLoading(false) })
    return () => { active = false }
  }, [])

  return (
    <Shell title="Tổng quan">
      <section className="dashboard-hero">
        <div>
          <p className="eyebrow">KHÔNG GIAN HỌC TẬP CỦA BẠN</p>
          <h2>Sẵn sàng cho kỳ thi tiếp theo{user?.username ? `, ${user.username}` : ''}?</h2>
          <p>Theo dõi kỳ thi đang mở, luyện tập tập trung và xem lại kết quả của bạn tại một nơi.</p>
          <NavLink to="/student/exams" className="primary hero-cta">Khám phá kỳ thi <span aria-hidden="true">→</span></NavLink>
        </div>
        <div className="hero-art" aria-hidden="true"><span>EH</span><i /><i /><i /></div>
      </section>
      <section className="stats-grid">
        <StatCard icon="▣" value={loading ? '…' : exams.length} label="Kỳ thi đang mở" tone="blue" />
        <StatCard icon="✓" value={summaryLoading ? '…' : summaryError ? '—' : summary.completed} label="Bài đã hoàn thành" tone="green" />
        <StatCard icon="★" value={summaryLoading ? '…' : summaryError ? '—' : summary.average.toFixed(1)} label="Điểm trung bình" tone="orange" />
        <StatCard icon="◷" value={summaryLoading ? '…' : summaryError ? '—' : `${summary.totalMinutes} phút`} label="Tổng thời gian thi" tone="purple" />
      </section>
      {summaryError && <p className="login-error" role="alert">Không thể tải thống kê cá nhân: {summaryError}</p>}
      <section className="section-head">
        <div><p className="eyebrow">DÀNH CHO BẠN</p><h2>Kỳ thi sắp diễn ra</h2></div>
        <NavLink to="/student/exams">Xem tất cả →</NavLink>
      </section>
      {error && <p className="login-error" role="alert">{error}</p>}
      {!loading && !error && !exams.length && <p>Hiện chưa có kỳ thi nào đang mở.</p>}
      <div className="exam-grid">{exams.map(exam => <ExamCard key={exam.id} exam={exam} />)}</div>
    </Shell>
  )
}

export function ExamList() {
  const [query, setQuery] = useState('')
  const [examCode, setExamCode] = useState('')
  const [codeError, setCodeError] = useState('')
  const [codeLoading, setCodeLoading] = useState(false)
  const { exams, loading, error } = useActiveExams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const filtered = exams.filter(exam => `${exam.title} ${exam.subject}`.toLowerCase().includes(query.toLowerCase()))

  async function enterByCode(event) {
    event.preventDefault()
    setCodeError('')
    setCodeLoading(true)
    try {
      const exam = await apiRequest(`/api/exams/by-code/${encodeURIComponent(examCode.trim())}`)
      navigate(`/student/exam/${exam.id}`)
    } catch (requestError) {
      setCodeError(requestError.message)
    } finally {
      setCodeLoading(false)
    }
  }

  return (
    <Shell title="Kỳ thi của tôi">
      <section className="toolbar">
        <div><p className="eyebrow">DANH SÁCH</p><h2>Tất cả kỳ thi</h2></div>
        <input className="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Tìm theo tên hoặc môn học..." />
      </section>
      {user.role === 'student' && (
        <form className="exam-code-form" onSubmit={enterByCode}>
          <label htmlFor="exam-code">Vào thi bằng mã đề</label>
          <input id="exam-code" value={examCode} onChange={event => setExamCode(event.target.value)} placeholder="Nhập mã đề" required />
          <button className="primary" disabled={codeLoading}>{codeLoading ? 'Đang tìm...' : 'Vào thi'}</button>
        </form>
      )}
      {codeError && <p className="login-error" role="alert">{codeError}</p>}
      {error && <p className="login-error" role="alert">{error}</p>}
      {loading && <p>Đang tải kỳ thi...</p>}
      {!loading && !error && !filtered.length && <p>Không tìm thấy kỳ thi phù hợp.</p>}
      <div className="exam-grid">{filtered.map(exam => <ExamCard key={exam.id} exam={exam} canStart={user.role === 'student'} />)}</div>
    </Shell>
  )
}

export function ExamRoom() {
  const { id } = useParams()
  const [session, setSession] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    apiRequest(`/api/exams/${id}/start`, { method: 'POST' })
      .then(data => { if (active) setSession(data) })
      .catch(requestError => { if (active) setError(requestError.message) })
    return () => { active = false }
  }, [id])

  if (error) return <div className="result-page"><div className="result-card"><h1>Không thể vào thi</h1><p>{error}</p><button className="primary" onClick={() => window.location.assign('/student/exams')}>Quay lại</button></div></div>
  if (!session) return <div className="result-page"><p>Đang tải đề thi...</p></div>
  return <ExamSession key={session.attemptId} id={id} session={session} />
}

function ExamSession({ id, session }) {
  const { exam: rawExam, startTime } = session
  const exam = {
    ...rawExam,
    duration: rawExam.durationMinutes,
    questions: rawExam.questions,
  }
  const questions = exam.questions
  const draftKey = `exam-draft-${session.attemptId}`
  const reviewKey = `exam-review-${session.attemptId}`
  const [answers, dispatch] = useReducer(examReducer, session.attemptId, key => loadDraft(key, questions))
  const [markedQuestions, setMarkedQuestions] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(reviewKey) || '[]')
      const questionIds = new Set(questions.map(question => String(question._id)))
      return Array.isArray(saved) ? saved.filter(questionId => questionIds.has(String(questionId))) : []
    } catch {
      return []
    }
  })
  const [index, setIndex] = useState(0)
  const [tabCount, setTabCount] = useState(0)
  const [tabWarning, setTabWarning] = useState('')
  const [result, setResult] = useState(null)
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()
  const durationDeadline = new Date(startTime).getTime() + exam.duration * 60 * 1000
  const examEndTime = new Date(exam.endTime).getTime()
  const deadline = Number.isFinite(examEndTime) ? Math.min(durationDeadline, examEndTime) : durationDeadline
  const seconds = useTimer(
    deadline,
    () => { void submit(true) },
    !result && !submitting,
  )

  useEffect(() => { localStorage.setItem(draftKey, JSON.stringify(answers)) }, [answers, draftKey])
  useEffect(() => { localStorage.setItem(reviewKey, JSON.stringify(markedQuestions)) }, [markedQuestions, reviewKey])

  useEffect(() => {
    const visibility = () => {
      if (document.hidden) {
        setTabCount(value => value + 1)
        setTabWarning('Bạn vừa rời khỏi phòng thi. Hãy quay lại bài thi và tiếp tục làm bài.')
      }
    }
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [])

  async function submit(isAutoSubmitted = false) {
    if (submitting || result) return
    setSubmitting(true)
    setSubmitError('')
    const startedAtMs = new Date(startTime).getTime()
    const elapsedSeconds = Math.floor((Date.now() - startedAtMs) / 1000)
    const allowedSeconds = Math.floor((deadline - startedAtMs) / 1000)
    const clientDurationSeconds = Math.max(0, Math.min(elapsedSeconds, allowedSeconds))
    try {
      const response = await apiRequest(`/api/exams/${id}/submit`, {
        method: 'POST',
        body: JSON.stringify({
          isAutoSubmitted,
          answers: Object.entries(answers).map(([questionId, selected]) => ({
            questionId,
            selectedOptions: Array.isArray(selected) ? selected : [selected],
          })),
        }),
      })
      setResult({
        ...response,
        durationSeconds: Number.isFinite(response.durationSeconds)
          ? response.durationSeconds
          : clientDurationSeconds,
      })
      localStorage.removeItem(draftKey)
      localStorage.removeItem(reviewKey)
    } catch (requestError) {
      setSubmitError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (result) {
    return (
      <div className="result-page">
        <div className="result-card">
          <span className="success-ring">✓</span>
          <p className="eyebrow">NỘP BÀI THÀNH CÔNG</p><h1>Kết quả bài thi</h1><h2>{exam.title}</h2>
          <div className="score"><strong>{result.score}</strong><span>/10</span></div>
          <div className="result-stats">
            <div><span>Đúng</span><b>{result.totalCorrect}/{result.totalQuestions}</b></div>
            <div><span>Thời gian</span><b>{formatTime(result.durationSeconds)}</b></div>
            <div><span>Chuyển tab</span><b>{tabCount}</b></div>
          </div>
          <p>Đáp án và giải thích sẽ được công bố sau khi kỳ thi kết thúc.</p>
          <button className="primary" onClick={() => navigate('/student/history')}>Xem lịch sử thi</button>
        </div>
      </div>
    )
  }

  const question = questions[index]
  return (
    <div className="exam-room">
      <header className="exam-room-header">
      <Logo /><div className="room-title"><p>Mã đề: {exam.examCode}</p><h2>{exam.title}</h2></div>
        <div className={`countdown ${seconds < 300 ? 'danger' : ''}`}><span>THỜI GIAN CÒN LẠI</span><strong>{formatTime(seconds)}</strong></div>
      </header>
      <div className="room-layout">
        <aside className="question-nav">
          <h3>Câu hỏi</h3>
          <div className="question-grid">{questions.map((item, itemIndex) => <button key={item._id} className={`${index === itemIndex ? 'current' : ''} ${answers[item._id] !== undefined ? 'answered' : ''} ${markedQuestions.includes(item._id) ? 'marked' : ''}`} onClick={() => setIndex(itemIndex)}>{itemIndex + 1}</button>)}</div>
          <div className="legend"><span><i className="dot answered-dot" />Đã làm</span><span><i className="dot" />Chưa làm</span><span><i className="dot marked-dot" />Xem lại</span></div>
        </aside>
        <main className="question-pane">
          {tabWarning && <p className="login-error" role="status">{tabWarning}</p>}
          <div className="question-toolbar">
            <span>Câu {index + 1} / {questions.length}</span>
            <button type="button" onClick={() => dispatch({ type: 'clear', questionId: question._id })}>Xóa lựa chọn</button>
          </div>
          <label className="question-review-toggle">
            <input
              type="checkbox"
              checked={markedQuestions.includes(question._id)}
              onChange={() => setMarkedQuestions(current => current.includes(question._id)
                ? current.filter(id => id !== question._id)
                : [...current, question._id])}
            />
            <span>Đánh dấu xem lại</span>
          </label>
          <h2>{question.content}</h2>
          <div className="options">{question.options.map((option, optionIndex) => {
            const selected = question.type === 'multiple'
              ? (answers[question._id] || []).includes(optionIndex)
              : answers[question._id] === optionIndex
            return (
            <label key={option} className={selected ? 'selected' : ''}>
              <input
                type={question.type === 'multiple' ? 'checkbox' : 'radio'}
                name={`q-${question._id}`}
                checked={selected}
                onChange={() => dispatch({
                  type: question.type === 'multiple' ? 'toggle' : 'set',
                  questionId: question._id,
                  optionIndex,
                })}
              />
              <span className="option-letter">{String.fromCharCode(65 + optionIndex)}</span><span>{option}</span>
            </label>
            )
          })}</div>
          <div className="question-actions"><button className="secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>← Câu trước</button><button className="primary" disabled={index === questions.length - 1} onClick={() => setIndex(index + 1)}>Câu tiếp theo →</button></div>
        </main>
        <aside className="submit-panel">
          <div className="progress-ring" style={{ '--progress': `${Object.keys(answers).length / questions.length * 360}deg` }}><strong>{Object.keys(answers).length}</strong><span>/{questions.length}</span></div>
          <p>câu đã hoàn thành</p><button className="submit-button" disabled={submitting} onClick={() => submit()}>{submitting ? 'Đang nộp...' : 'Nộp bài thi'}</button><small>Đã lưu nháp tự động</small>
          {submitError && <p className="login-error" role="alert">{submitError}</p>}
        </aside>
      </div>
    </div>
  )
}

export function History() {
  const [submissions, setSubmissions] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [selectedReview, setSelectedReview] = useState(null)
  const [reviewError, setReviewError] = useState('')

  useEffect(() => {
    let active = true
    apiRequest('/api/submissions/mine')
      .then(result => { if (active) setSubmissions(result.data) })
      .catch(requestError => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  const data = submissions.slice(0, 5).reverse().map((submission, index) => ({ name: String(index + 1), score: submission.score }))

  async function loadReview(submissionId) {
    setReviewError('')
    try {
      setSelectedReview(await apiRequest(`/api/submissions/${submissionId}/review`))
    } catch (requestError) {
      setReviewError(requestError.message)
    }
  }

  return (
    <Shell title="Lịch sử thi">
      <section className="toolbar"><div><p className="eyebrow">KẾT QUẢ CỦA TÔI</p><h2>Lịch sử bài thi</h2></div></section>
      {error && <p className="login-error" role="alert">{error}</p>}
      {loading && <p>Đang tải lịch sử...</p>}
      <div className="history-layout">
        <div className="table-card"><table><thead><tr><th>Bài thi</th><th>Ngày thi</th><th>Điểm</th><th>Trạng thái</th><th>Đáp án</th></tr></thead>
          <tbody>{submissions.map(submission => <tr key={submission._id}><td><strong>{submission.examId?.title || 'Bài thi'}</strong><small>{submission.examId?.examCode}</small></td><td>{new Date(submission.submittedAt).toLocaleString('vi-VN')}</td><td><b className="score-badge">{submission.score.toFixed(1)}</b></td><td><span className="status active">Đã nộp</span></td><td>{submission.examId?.endTime && new Date() >= new Date(submission.examId.endTime) ? <button className="secondary" onClick={() => loadReview(submission._id)}>Xem đáp án</button> : 'Chưa công bố'}</td></tr>)}</tbody>
        </table></div>
        <div className="chart-card"><h3>Điểm số gần đây</h3>{data.length ? <ResponsiveContainer width="100%" height={220}><BarChart data={data}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" /><YAxis domain={[0, 10]} /><Tooltip /><Bar dataKey="score" fill="#2864ff" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer> : <p>Chưa có kết quả thi.</p>}</div>
      </div>
      {reviewError && <p className="login-error" role="alert">{reviewError}</p>}
      {selectedReview && <section className="table-card"><div className="section-head"><h2>Đáp án và giải thích</h2><button className="secondary" onClick={() => setSelectedReview(null)}>Đóng</button></div>
        {selectedReview.details.map((detail, index) => <p key={detail.questionId}><strong>Câu {index + 1}:</strong> {detail.content}<br />Đáp án của bạn: {detail.selectedOptions.map(option => detail.options[option]).join(', ') || 'Chưa trả lời'}<br />Đáp án đúng: {detail.correctAnswers.map(option => detail.options[option]).join(', ')} — {detail.correct ? 'Đúng' : 'Sai'}{detail.explanation && <small>{detail.explanation}</small>}</p>)}
      </section>}
    </Shell>
  )
}
