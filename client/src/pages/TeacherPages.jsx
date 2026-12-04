import { useEffect, useRef, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Shell from '../components/Shell'
import StatCard from '../components/StatCard'
import { apiRequest } from '../function/api/apiClient'

export function TeacherDashboard() {
  const [stats, setStats] = useState({
    questionCount: 0,
    examCount: 0,
    studentCount: 0,
    average: 0,
    distribution: [],
    recent: [],
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    apiRequest('/api/submissions/summary')
      .then(result => { if (active) setStats(result) })
      .catch(requestError => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return (
    <Shell title="Bảng điều khiển">
      {error && <p className="login-error" role="alert">{error}</p>}
      <section className="stats-grid">
        <StatCard icon="▦" value={loading ? '…' : stats.questionCount} label="Câu hỏi trong ngân hàng" tone="blue" />
        <StatCard icon="▣" value={loading ? '…' : stats.examCount} label="Đề thi đã tạo" tone="purple" />
        <StatCard icon="♙" value={loading ? '…' : stats.studentCount} label="Sinh viên tham gia" tone="green" />
        <StatCard icon="★" value={loading ? '…' : stats.average.toFixed(1)} label="Điểm trung bình" tone="orange" />
      </section>
      <div className="teacher-grid">
        <section className="chart-card wide">
          <div className="section-head"><div><p className="eyebrow">PHỔ ĐIỂM</p><h2>Thống kê kết quả kỳ thi</h2></div></div>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={stats.distribution}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="range" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="count" fill="#2864ff" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </section>
        <section className="table-card">
          <h3>Thí sinh mới nộp bài</h3>
          {!stats.recent.length && !loading && <p>Chưa có bài nộp.</p>}
          {stats.recent.map(submission => (
            <div className="student-row" key={submission._id}>
              <div className="avatar">{submission.username.slice(0, 1).toUpperCase()}</div>
              <div><strong>{submission.username}</strong><span>{submission.examTitle}</span></div>
              <b>{Number(submission.score).toFixed(1)}</b>
            </div>
          ))}
        </section>
      </div>
    </Shell>
  )
}

export function TeacherResults() {
  const [exams, setExams] = useState([])
  const [examId, setExamId] = useState('')
  const [results, setResults] = useState([])
  const [summary, setSummary] = useState({ count: 0, average: 0, highest: 0, lowest: 0 })
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 })
  const [page, setPage] = useState(1)
  const [sortBy, setSortBy] = useState('submittedAt')
  const [sortOrder, setSortOrder] = useState('desc')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    apiRequest('/api/exams')
      .then(examData => { if (active) setExams(examData) })
      .catch(requestError => { if (active) setError(requestError.message) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({
      page: String(page),
      limit: String(pagination.limit),
      sortBy,
      sortOrder,
    })
    if (examId) params.set('examId', examId)
    apiRequest(`/api/submissions/results?${params}`)
      .then(resultData => {
        if (!active) return
        setResults(resultData.data)
        setSummary(resultData.summary)
        setPagination(resultData.pagination)
      })
      .catch(requestError => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [examId, page, pagination.limit, sortBy, sortOrder])

  function changeSort(field) {
    setLoading(true)
    setError('')
    if (sortBy === field) setSortOrder(current => current === 'asc' ? 'desc' : 'asc')
    else {
      setSortBy(field)
      setSortOrder(field === 'submittedAt' ? 'desc' : 'asc')
    }
    setPage(1)
  }

  function changePage(nextPage) {
    setLoading(true)
    setError('')
    setPage(nextPage)
  }

  return (
    <Shell title="Bảng điểm & thống kê">
      {error && <p className="login-error" role="alert">{error}</p>}
      <section className="stats-grid">
        <StatCard icon="♙" value={summary.count} label="Bài đã nộp" tone="blue" />
        <StatCard icon="★" value={Number(summary.average).toFixed(1)} label="Điểm trung bình" tone="green" />
        <StatCard icon="↑" value={Number(summary.highest).toFixed(1)} label="Điểm cao nhất" tone="orange" />
        <StatCard icon="↓" value={Number(summary.lowest).toFixed(1)} label="Điểm thấp nhất" tone="purple" />
      </section>
      <section className="toolbar">
        <div><p className="eyebrow">KẾT QUẢ THÍ SINH</p><h2>Bảng điểm chi tiết</h2></div>
        <select className="search" value={examId} onChange={event => { setLoading(true); setError(''); setExamId(event.target.value); setPage(1) }}>
          <option value="">Tất cả đề thi</option>
          {exams.map(exam => <option key={exam._id} value={exam._id}>{exam.examCode} - {exam.title}</option>)}
        </select>
      </section>
      <div className="table-card">
        <table>
          <thead><tr>
            <th>Thí sinh</th><th>Mã đề</th><th>Đề thi</th>
            <th><button type="button" className="table-sort" onClick={() => changeSort('score')}>Điểm {sortBy === 'score' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}</button></th>
            <th>Đúng</th>
            <th><button type="button" className="table-sort" onClick={() => changeSort('submittedAt')}>Thời gian nộp {sortBy === 'submittedAt' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}</button></th>
            <th>Hình thức</th>
          </tr></thead>
          <tbody>
            {loading
              ? <tr><td colSpan="7">Đang tải kết quả...</td></tr>
              : results.length
                ? results.map(item => (
                  <tr key={item._id}>
                    <td><strong>{item.username}</strong></td>
                    <td>{item.examCode}</td>
                    <td>{item.examTitle}</td>
                    <td><b className="score-badge">{Number(item.score).toFixed(1)}</b></td>
                    <td>{item.totalCorrect}/{item.totalQuestions}</td>
                    <td>{item.submittedAt ? new Date(item.submittedAt).toLocaleString('vi-VN') : '-'}</td>
                    <td>{item.isAutoSubmitted ? 'Tự động nộp' : 'Nộp thủ công'}</td>
                  </tr>
                ))
                : <tr><td colSpan="7">Chưa có bài nộp phù hợp.</td></tr>}
          </tbody>
        </table>
        <div className="pagination">
          <span>{pagination.total} kết quả · Trang {pagination.page}/{pagination.pages}</span>
          <div>
            <button type="button" className="secondary small" disabled={loading || page <= 1} onClick={() => changePage(page - 1)}>Trước</button>
            <button type="button" className="secondary small" disabled={loading || page >= pagination.pages} onClick={() => changePage(page + 1)}>Sau</button>
          </div>
        </div>
      </div>
    </Shell>
  )
}

export function QuestionManager() {
  const [list, setList] = useState([])
  const [subjects, setSubjects] = useState([])
  const [questionSearch, setQuestionSearch] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [difficultyFilter, setDifficultyFilter] = useState('')
  const [importSubjectId, setImportSubjectId] = useState('')
  const [questionFile, setQuestionFile] = useState(null)
  const [importing, setImporting] = useState(false)
  const [showSubjectForm, setShowSubjectForm] = useState(false)
  const [subjectForm, setSubjectForm] = useState({ subjectCode: '', subjectName: '', description: '' })
  const [subjectFormError, setSubjectFormError] = useState('')
  const [savingSubject, setSavingSubject] = useState(false)
  const [notice, setNotice] = useState('')
  const [questionRefresh, setQuestionRefresh] = useState(0)
  const fileInputRef = useRef(null)
  const [show, setShow] = useState(false)
  const [editingId, setEditingId] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({
    text: '',
    subjectId: '',
    difficulty: 'easy',
    type: 'single',
    explanation: '',
    options: ['Đáp án A', 'Đáp án B', 'Đáp án C', 'Đáp án D'],
    correctAnswers: [0],
  })

  useEffect(() => {
    let active = true
    apiRequest('/api/subjects?page=1&limit=100')
      .then(subjectsResult => {
        if (!active) return
        setSubjects(subjectsResult.data)
        setImportSubjectId(subjectsResult.data[0]?._id || '')
      })
      .catch(requestError => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({ limit: '250' })
    if (subjectFilter) params.set('subjectId', subjectFilter)
    if (difficultyFilter) params.set('difficulty', difficultyFilter)
    apiRequest(`/api/questions?${params.toString()}`)
      .then(result => { if (active) setList(result.data) })
      .catch(requestError => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [subjectFilter, difficultyFilter, questionRefresh])

  function openForm(question = null) {
    setEditingId(question?._id || '')
    setForm(question ? {
      text: question.content,
      subjectId: question.subjectId?._id || question.subjectId || '',
      difficulty: question.difficulty || 'easy',
      type: question.type || 'single',
      explanation: question.explanation || '',
      options: question.options?.length === 4 ? question.options : ['Đáp án A', 'Đáp án B', 'Đáp án C', 'Đáp án D'],
      correctAnswers: question.correctAnswers?.length ? question.correctAnswers : [0],
    } : {
      text: '',
      subjectId: subjects[0]?._id || '',
      difficulty: 'easy',
      type: 'single',
      explanation: '',
      options: ['Đáp án A', 'Đáp án B', 'Đáp án C', 'Đáp án D'],
      correctAnswers: [0],
    })
    setError('')
    setShow(true)
  }

  async function saveQuestion(event) {
    event.preventDefault()
    if (!form.text.trim() || !form.subjectId) {
      setError('Vui lòng chọn môn học và nhập nội dung câu hỏi.')
      return
    }
    if (form.type === 'multiple' && !form.correctAnswers.length) {
      setError('Câu hỏi nhiều đáp án phải có ít nhất một đáp án đúng.')
      return
    }
    setError('')
    try {
      const question = await apiRequest(editingId ? `/api/questions/${editingId}` : '/api/questions', {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify({
          content: form.text,
          subjectId: form.subjectId,
          options: form.options,
          correctAnswers: form.type === 'multiple'
            ? form.correctAnswers.map(Number)
            : [Number(form.correctAnswers[0] ?? 0)],
          difficulty: form.difficulty,
          type: form.type,
          explanation: form.explanation,
        }),
      })
      setList(current => editingId
        ? current.map(item => item._id === question._id ? question : item)
        : [question, ...current])
      setShow(false)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function deleteQuestion(question) {
    if (!window.confirm('Xóa câu hỏi này?')) return
    setError('')
    try {
      await apiRequest(`/api/questions/${question._id}`, { method: 'DELETE' })
      setList(current => current.filter(item => item._id !== question._id))
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function importQuestions(event) {
    event.preventDefault()
    setNotice('')
    if (!questionFile || !importSubjectId) {
      setError('Vui lòng chọn môn học và file câu hỏi.')
      return
    }
    const fileName = questionFile.name.toLowerCase()
    const isExcel = fileName.endsWith('.xlsx')
    if (!isExcel && !fileName.endsWith('.csv')) {
      setError('Chỉ nhận file .csv hoặc .xlsx.')
      return
    }
    if (questionFile.size > 10 * 1024 * 1024) {
      setError('File không được vượt quá 10 MB.')
      return
    }

    setImporting(true)
    setError('')
    try {
      const result = await apiRequest(`/api/questions/import-${isExcel ? 'excel' : 'csv'}?subjectId=${encodeURIComponent(importSubjectId)}`, {
        method: 'POST',
        body: isExcel ? questionFile : await questionFile.text(),
        headers: { 'Content-Type': isExcel ? 'application/octet-stream' : 'text/csv' },
      })
      setNotice(`Đã nhập ${result.imported} câu hỏi.`)
      setQuestionFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      setLoading(true)
      setQuestionRefresh(value => value + 1)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setImporting(false)
    }
  }

  async function saveSubject(event) {
    event.preventDefault()
    setSavingSubject(true)
    setSubjectFormError('')
    try {
      const subject = await apiRequest('/api/subjects', {
        method: 'POST',
        body: JSON.stringify(subjectForm),
      })
      setSubjects(current => [...current, subject].sort((first, second) => first.subjectName.localeCompare(second.subjectName)))
      setImportSubjectId(subject._id)
      setLoading(true)
      setSubjectFilter(subject._id)
      setForm(current => ({ ...current, subjectId: subject._id }))
      setSubjectForm({ subjectCode: '', subjectName: '', description: '' })
      setShowSubjectForm(false)
      setNotice(`Đã thêm môn học "${subject.subjectName}".`)
    } catch (requestError) {
      setSubjectFormError(requestError.message)
    } finally {
      setSavingSubject(false)
    }
  }

  const visibleQuestions = list.filter(question => {
    const subjectId = question.subjectId?._id || question.subjectId
    return (!subjectFilter || subjectId === subjectFilter)
      && (!difficultyFilter || question.difficulty === difficultyFilter)
      && (question.content || '').toLowerCase().includes(questionSearch.toLowerCase())
  })

  return (
    <Shell title="Ngân hàng câu hỏi">
      <section className="toolbar">
        <div><p className="eyebrow">QUẢN LÝ</p><h2>Câu hỏi</h2></div>
        <button className="primary" onClick={() => openForm()}>+ Thêm câu hỏi</button>
      </section>
      <form className="question-tools" onSubmit={importQuestions}>
        <div className="question-filters">
          <input className="search" value={questionSearch} onChange={event => setQuestionSearch(event.target.value)} placeholder="Tìm câu hỏi..." />
          <select value={subjectFilter} onChange={event => {
            setLoading(true)
            setSubjectFilter(event.target.value)
          }}>
            <option value="">Tất cả môn học</option>
            {subjects.map(subject => <option key={subject._id} value={subject._id}>{subject.subjectName}</option>)}
          </select>
          <select value={difficultyFilter} onChange={event => {
            setLoading(true)
            setDifficultyFilter(event.target.value)
          }}>
            <option value="">Mọi độ khó</option><option value="easy">Dễ</option><option value="medium">Trung bình</option><option value="hard">Khó</option>
          </select>
        </div>
        <div className="question-import">
          <select aria-label="Môn học để nhập CSV" value={importSubjectId} onChange={event => {
            const subjectId = event.target.value
            setImportSubjectId(subjectId)
            setLoading(true)
            setSubjectFilter(subjectId)
          }} required>
            <option value="">Chọn môn nhập CSV</option>
            {subjects.map(subject => <option key={subject._id} value={subject._id}>{subject.subjectName}</option>)}
          </select>
          <button type="button" className="secondary" onClick={() => {
            setSubjectForm({ subjectCode: '', subjectName: '', description: '' })
            setSubjectFormError('')
            setShowSubjectForm(true)
          }}>+ Thêm môn học</button>
          <input ref={fileInputRef} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={event => setQuestionFile(event.target.files?.[0] || null)} />
          <button className="secondary" disabled={importing || !questionFile}>{importing ? 'Đang nhập...' : 'Nhập câu hỏi'}</button>
        </div>
        <small>Hỗ trợ CSV UTF-8 hoặc Excel (.xlsx). Excel cần sheet “Câu hỏi” theo mẫu Toán/Triết; CSV dùng các cột Câu hỏi, A, B, C, D, Đáp án đúng.</small>
      </form>
      {error && <p className="login-error" role="alert">{error}</p>}
      {notice && <p className="success-message" role="status">{notice}</p>}
      {loading && <p>Đang tải câu hỏi...</p>}
      <div className="table-card">
        <table>
          <thead><tr><th>Nội dung</th><th>Loại</th><th>Độ khó</th><th>Thao tác</th></tr></thead>
          <tbody>{visibleQuestions.map(question => (
            <tr key={question._id}>
              <td><strong>{question.content}</strong></td>
              <td>{question.type === 'multiple' ? 'Nhiều đáp án' : 'Một đáp án'}</td>
              <td><span className={`difficulty ${question.difficulty}`}>{({ easy: 'Dễ', medium: 'Trung bình', hard: 'Khó' })[question.difficulty]}</span></td>
              <td>
                <button className="icon-button" title="Chỉnh sửa" onClick={() => openForm(question)}>✎</button>
                {' '}
                <button className="icon-button" title="Xóa" onClick={() => deleteQuestion(question)}>×</button>
              </td>
            </tr>
          ))}</tbody>
        </table>
        {!loading && !visibleQuestions.length && <p>Không có câu hỏi phù hợp.</p>}
      </div>
      {show && (
        <div className="modal-backdrop">
          <form className="modal question-modal" onSubmit={saveQuestion}>
            <div className="question-modal-header">
              <h2>{editingId ? 'Cập nhật câu hỏi' : 'Thêm câu hỏi'}</h2>
              <button
                type="button"
                className="question-modal-close"
                aria-label="Đóng biểu mẫu"
                title="Đóng"
                onClick={() => setShow(false)}
              >
                ×
              </button>
            </div>
            <label>Môn học
              <select value={form.subjectId} onChange={event => setForm({ ...form, subjectId: event.target.value })} required>
                <option value="">Chọn môn học</option>
                {subjects.map(subject => <option key={subject._id} value={subject._id}>{subject.subjectName}</option>)}
              </select>
            </label>
            <label>Nội dung<textarea value={form.text} onChange={event => setForm({ ...form, text: event.target.value })} required /></label>
            {form.options.map((option, index) => (
              <label key={index}>Đáp án {String.fromCharCode(65 + index)}
                <input value={option} onChange={event => setForm({
                  ...form,
                  options: form.options.map((item, itemIndex) => itemIndex === index ? event.target.value : item),
                })} required />
              </label>
            ))}
            <div className="form-row">
              <label>Độ khó<select value={form.difficulty} onChange={event => setForm({ ...form, difficulty: event.target.value })}><option value="easy">Dễ</option><option value="medium">Trung bình</option><option value="hard">Khó</option></select></label>
              <label>Loại<select value={form.type} onChange={event => setForm({ ...form, type: event.target.value })}><option value="single">Một đáp án</option><option value="multiple">Nhiều đáp án</option></select></label>
            </div>
            {form.type === 'multiple'
              ? <label>Đáp án đúng (chọn nhiều)<div className="multiple-answer-options">{form.options.map((option, index) => (
                <label key={index}>
                  <input type="checkbox" checked={form.correctAnswers.includes(index)} onChange={event => setForm(current => ({
                    ...current,
                    correctAnswers: event.target.checked
                      ? [...current.correctAnswers, index].sort((a, b) => a - b)
                      : current.correctAnswers.filter(value => value !== index),
                  }))} />
                  {String.fromCharCode(65 + index)}
                </label>
              ))}</div></label>
              : <label>Đáp án đúng
                <select value={form.correctAnswers[0] ?? 0} onChange={event => setForm({ ...form, correctAnswers: [Number(event.target.value)] })}>
                  {form.options.map((option, index) => <option key={index} value={index}>{String.fromCharCode(65 + index)}</option>)}
                </select>
              </label>}
            <label>Giải thích<textarea value={form.explanation} onChange={event => setForm({ ...form, explanation: event.target.value })} /></label>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setShow(false)}>Hủy</button>
              <button className="primary">Lưu câu hỏi</button>
            </div>
          </form>
        </div>
      )}
      {showSubjectForm && (
        <div className="modal-backdrop">
          <form className="modal subject-modal" onSubmit={saveSubject}>
            <h2>Thêm môn học</h2>
            <label>Mã môn học<input value={subjectForm.subjectCode} onChange={event => setSubjectForm({ ...subjectForm, subjectCode: event.target.value })} maxLength="32" required /></label>
            <label>Tên môn học<input value={subjectForm.subjectName} onChange={event => setSubjectForm({ ...subjectForm, subjectName: event.target.value })} maxLength="120" required /></label>
            <label>Mô tả<textarea value={subjectForm.description} onChange={event => setSubjectForm({ ...subjectForm, description: event.target.value })} maxLength="500" rows="4" /></label>
            {subjectFormError && <p className="login-error" role="alert">{subjectFormError}</p>}
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setShowSubjectForm(false)}>Hủy</button>
              <button className="primary" disabled={savingSubject}>{savingSubject ? 'Đang lưu...' : 'Lưu môn học'}</button>
            </div>
          </form>
        </div>
      )}
    </Shell>
  )
}

export function ExamManager() {
  const [exams, setExams] = useState([])
  const [subjects, setSubjects] = useState([])
  const [questions, setQuestions] = useState([])
  const [show, setShow] = useState(false)
  const [editingId, setEditingId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    title: '',
    examCode: '',
    subjectId: '',
    durationMinutes: 60,
    startTime: '',
    endTime: '',
    maxAttempts: 1,
    isShuffled: true,
    questionIds: [],
    randomDistribution: { easy: 0, medium: 0, hard: 0 },
  })

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [examData, subjectData, questionData] = await Promise.all([
        apiRequest('/api/exams'),
        apiRequest('/api/subjects?page=1&limit=100'),
        apiRequest('/api/questions?limit=250'),
      ])
      setExams(examData)
      setSubjects(subjectData.data)
      setQuestions(questionData.data)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    Promise.all([
      apiRequest('/api/exams'),
      apiRequest('/api/subjects?page=1&limit=100'),
      apiRequest('/api/questions?limit=250'),
    ])
      .then(([examData, subjectData, questionData]) => {
        if (!active) return
        setExams(examData)
        setSubjects(subjectData.data)
        setQuestions(questionData.data)
      })
      .catch(requestError => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  function openForm(exam = null) {
    setEditingId(exam?._id || '')
    setForm(exam ? {
      title: exam.title,
      examCode: exam.examCode,
      subjectId: exam.subjectId?._id || exam.subjectId || '',
      durationMinutes: exam.durationMinutes,
      startTime: exam.startTime ? new Date(exam.startTime).toISOString().slice(0, 16) : '',
      endTime: exam.endTime ? new Date(exam.endTime).toISOString().slice(0, 16) : '',
      maxAttempts: exam.maxAttempts,
      isShuffled: exam.isShuffled,
      questionIds: exam.questions?.map(question => typeof question === 'string' ? question : question._id) || [],
      randomDistribution: { easy: 0, medium: 0, hard: 0 },
    } : {
      title: '',
      examCode: '',
      subjectId: subjects[0]?._id || '',
      durationMinutes: 60,
      startTime: '',
      endTime: '',
      maxAttempts: 1,
      isShuffled: true,
      questionIds: [],
      randomDistribution: { easy: 0, medium: 0, hard: 0 },
    })
    setError('')
    setShow(true)
  }

  async function saveExam(event) {
    event.preventDefault()
    if (!form.title.trim() || !form.examCode.trim() || !form.subjectId) {
      setError('Vui lòng nhập đủ tên, mã đề và môn học.')
      return
    }
    if (form.startTime && form.endTime && new Date(form.endTime) <= new Date(form.startTime)) {
      setError('Thời gian đóng đề phải sau thời gian mở đề.')
      return
    }
    if (Number(form.durationMinutes) < 1 || Number(form.maxAttempts) < 1) {
      setError('Thời lượng và số lượt thi phải lớn hơn 0.')
      return
    }
    setError('')
    try {
      await apiRequest(editingId ? `/api/exams/${editingId}` : '/api/exams', {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify({
          title: form.title,
          examCode: form.examCode,
          subjectId: form.subjectId,
          durationMinutes: Number(form.durationMinutes),
          startTime: form.startTime,
          endTime: form.endTime,
          maxAttempts: Number(form.maxAttempts),
          isShuffled: form.isShuffled,
          questions: form.questionIds,
          randomDistribution: form.randomDistribution,
        }),
      })
      setShow(false)
      await load()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function deleteExam(exam) {
    if (!window.confirm(`Xóa đề thi "${exam.title}"?`)) return
    setError('')
    try {
      await apiRequest(`/api/exams/${exam._id}`, { method: 'DELETE' })
      await load()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  function toggleQuestion(questionId) {
    setForm(current => ({
      ...current,
      questionIds: current.questionIds.includes(questionId)
        ? current.questionIds.filter(id => id !== questionId)
        : [...current.questionIds, questionId],
    }))
  }

  function randomizeQuestions() {
    const available = questions.filter(question =>
      question.subjectId === form.subjectId || question.subjectId?._id === form.subjectId)
    const selected = []
    for (const difficulty of ['easy', 'medium', 'hard']) {
      const pool = available
        .filter(question => question.difficulty === difficulty)
        .map(question => question._id)
      const count = Math.min(Number(form.randomDistribution[difficulty] || 0), pool.length)
      for (let index = pool.length - 1; index > 0; index--) {
        const randomIndex = Math.floor(Math.random() * (index + 1))
        ;[pool[index], pool[randomIndex]] = [pool[randomIndex], pool[index]]
      }
      selected.push(...pool.slice(0, count))
    }
    const requested = ['easy', 'medium', 'hard'].reduce(
      (total, difficulty) => total + Number(form.randomDistribution[difficulty] || 0),
      0,
    )
    if (selected.length !== requested) {
      setError('Số câu bốc ngẫu nhiên vượt quá số câu có trong ngân hàng.')
      return
    }
    setError('')
    setForm(current => ({ ...current, questionIds: selected }))
  }

  const availableQuestions = questions.filter(question =>
    !form.subjectId || question.subjectId === form.subjectId || question.subjectId?._id === form.subjectId)

  return (
    <Shell title="Quản lý đề thi">
      <section className="toolbar">
        <div><p className="eyebrow">ĐỀ THI</p><h2>Quản lý đề thi</h2></div>
        <button className="primary" onClick={() => openForm()}>+ Thêm đề thi</button>
      </section>
      {error && <p className="login-error" role="alert">{error}</p>}
      {loading && <p>Đang tải đề thi...</p>}
      <div className="table-card">
        <table>
          <thead><tr><th>Mã đề</th><th>Tên đề</th><th>Môn học</th><th>Thời gian</th><th>Thao tác</th></tr></thead>
          <tbody>{exams.map(exam => (
            <tr key={exam._id}>
              <td><strong>{exam.examCode}</strong></td>
              <td>{exam.title}</td>
              <td>{exam.subjectId?.subjectName || 'Chưa phân môn'}</td>
              <td>{exam.durationMinutes} phút</td>
              <td>
                <button className="secondary small" onClick={() => openForm(exam)}>Sửa</button>
                {' '}
                <button className="secondary small danger-text" onClick={() => deleteExam(exam)}>Xóa</button>
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {show && (
        <div className="modal-backdrop">
          <form className="modal exam-form-modal" onSubmit={saveExam}>
            <h2>{editingId ? 'Cập nhật đề thi' : 'Thêm đề thi'}</h2>
            <label>Tên đề thi<input value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} required /></label>
            <label>Mã đề<input value={form.examCode} onChange={event => setForm({ ...form, examCode: event.target.value })} required /></label>
            <label>Môn học
              <select value={form.subjectId} onChange={event => setForm({ ...form, subjectId: event.target.value, questionIds: [] })} required>
                <option value="">Chọn môn học</option>
                {subjects.map(subject => <option key={subject._id} value={subject._id}>{subject.subjectName}</option>)}
              </select>
            </label>
            <div className="form-row">
              <label>Thời lượng (phút)<input type="number" min="1" value={form.durationMinutes} onChange={event => setForm({ ...form, durationMinutes: event.target.value })} required /></label>
              <label>Số lượt<input type="number" min="1" value={form.maxAttempts} onChange={event => setForm({ ...form, maxAttempts: event.target.value })} required /></label>
            </div>
            <div className="form-row">
              <label>Thời gian mở<input type="datetime-local" value={form.startTime} onChange={event => setForm({ ...form, startTime: event.target.value })} required /></label>
              <label>Thời gian đóng<input type="datetime-local" value={form.endTime} onChange={event => setForm({ ...form, endTime: event.target.value })} required /></label>
            </div>
            <label><input type="checkbox" checked={form.isShuffled} onChange={event => setForm({ ...form, isShuffled: event.target.checked })} /> Đảo thứ tự câu hỏi</label>
            <div className="random-question-box">
              <strong>Bốc câu ngẫu nhiên theo độ khó</strong>
              <div className="form-row">
                {[
                  ['easy', 'Dễ'],
                  ['medium', 'Trung bình'],
                  ['hard', 'Khó'],
                ].map(([difficulty, label]) => (
                  <label key={difficulty}>{label}
                    <input type="number" min="0" value={form.randomDistribution[difficulty]} onChange={event => setForm(current => ({
                      ...current,
                      randomDistribution: { ...current.randomDistribution, [difficulty]: event.target.value },
                    }))} />
                  </label>
                ))}
              </div>
              <button type="button" className="secondary" onClick={randomizeQuestions}>Bốc ngẫu nhiên</button>
            </div>
            <label>Câu hỏi đã chọn ({form.questionIds.length})</label>
            <div className="table-card" style={{ maxHeight: '220px', overflow: 'auto' }}>
              {availableQuestions.map(question => (
                <label key={question._id} style={{ display: 'block', padding: '8px' }}>
                  <input type="checkbox" checked={form.questionIds.includes(question._id)} onChange={() => toggleQuestion(question._id)} /> {question.content}
                </label>
              ))}
              {!availableQuestions.length && <p>Chưa có câu hỏi cho môn này.</p>}
            </div>
            <div className="modal-actions">
              <button type="button" className="secondary" onClick={() => setShow(false)}>Hủy</button>
              <button className="primary">Lưu đề thi</button>
            </div>
          </form>
        </div>
      )}
    </Shell>
  )
}
