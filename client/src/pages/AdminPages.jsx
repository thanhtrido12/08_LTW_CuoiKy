import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Shell from '../components/Shell'
import StatCard from '../components/StatCard'
import { apiRequest } from '../function/api/apiClient'

function AdminStatsNav() {
  const [counts, setCounts] = useState({ students: null, teachers: null, subjects: null, exams: null })
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      apiRequest('/api/users?role=student&page=1&limit=1'),
      apiRequest('/api/users?role=teacher&page=1&limit=1'),
      apiRequest('/api/subjects?page=1&limit=1'),
      apiRequest('/api/exams'),
    ])
      .then(([students, teachers, subjects, exams]) => {
        if (active) {
          setCounts({
            students: students.pagination.total,
            teachers: teachers.pagination.total,
            subjects: subjects.pagination.total,
            exams: exams.length,
          })
        }
      })
      .catch(requestError => { if (active) setError(requestError.message) })
    return () => { active = false }
  }, [])

  return (
    <>
      {error && <p className="login-error" role="alert">{error}</p>}
      <section className="stats-grid admin-stats-grid">
        <Link className="admin-stat-link" to="/admin/users?role=student">
          <StatCard icon="♙" value={counts.students ?? '…'} label="Sinh viên" tone="blue" />
        </Link>
        <Link className="admin-stat-link" to="/admin/users?role=teacher">
          <StatCard icon="♜" value={counts.teachers ?? '…'} label="Giảng viên" tone="purple" />
        </Link>
        <Link className="admin-stat-link" to="/admin/subjects">
          <StatCard icon="▦" value={counts.subjects ?? '…'} label="Môn học" tone="green" />
        </Link>
        <Link className="admin-stat-link" to="/admin/exams">
          <StatCard icon="▣" value={counts.exams ?? '…'} label="Đề thi" tone="orange" />
        </Link>
      </section>
    </>
  )
}

export default function AdminDashboard() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedRole = searchParams.get('role')
  const selectedRole = ['student', 'teacher'].includes(requestedRole) ? requestedRole : ''
  const [accountList, setAccountList] = useState([])
  const [accountLoading, setAccountLoading] = useState(true)
  const [accountError, setAccountError] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 })
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      setAccountLoading(true)
      setAccountError('')
      const query = new URLSearchParams({ page: String(page), limit: '10', search })
      if (selectedRole) query.set('role', selectedRole)
      apiRequest(`/api/users?${query}`)
        .then(users => {
          if (!active) return
          setAccountList(users.data)
          setPagination(users.pagination)
        })
        .catch(error => { if (active) setAccountError(error.message) })
        .finally(() => { if (active) setAccountLoading(false) })
    }, 250)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [page, refresh, search, selectedRole])

  async function toggleStatus(account) {
    const status = account.status === 'locked' ? 'active' : 'locked'
    setAccountError('')
    try {
      const updated = await apiRequest(`/api/users/${account._id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      })
      setAccountList(current => current.map(item => item._id === updated._id ? updated : item))
    } catch (error) {
      setAccountError(error.message)
    }
  }

  async function deleteAccount(account) {
    if (!window.confirm(`Xóa tài khoản "${account.username}"?`)) return
    setAccountError('')
    try {
      await apiRequest(`/api/users/${account._id}`, { method: 'DELETE' })
      if (accountList.length === 1 && page > 1) setPage(value => value - 1)
      setRefresh(value => value + 1)
    } catch (error) {
      setAccountError(error.message)
    }
  }

  function changeRole(role) {
    setPage(1)
    setSearchParams(role ? { role } : {})
  }

  const totalPages = Math.max(1, Math.ceil(pagination.total / pagination.limit))

  return (
    <Shell title={selectedRole === 'student' ? 'Quản lý sinh viên' : selectedRole === 'teacher' ? 'Quản lý giảng viên' : 'Quản trị hệ thống'}>
      <AdminStatsNav />
      {!selectedRole && (
        <>
          <section className="admin-catalog-link">
            <div><p className="eyebrow">PHÂN LOẠI THEO MÔN</p><h2>Kho đề thi</h2><p>Xem các đề Toán cao cấp và Triết học được nhóm theo môn học.</p></div>
            <Link className="primary" to="/admin/exams">Xem đề thi <span aria-hidden="true">→</span></Link>
          </section>
        </>
      )}
      <div className="table-card">
        <div className="section-head">
          <div><p className="eyebrow">QUẢN LÝ</p><h2>{selectedRole === 'student' ? 'Danh sách sinh viên' : selectedRole === 'teacher' ? 'Danh sách giảng viên' : 'Tài khoản người dùng'}</h2></div>
          {selectedRole && <Link className="secondary small" to="/admin">← Quay lại tổng quan</Link>}
        </div>
        <div className="subject-toolbar-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', margin: '12px 0' }}>
          <input className="search" value={search} onChange={event => { setSearch(event.target.value); setPage(1) }} placeholder="Tìm theo tên tài khoản..." aria-label="Tìm tài khoản" />
          <select value={selectedRole} onChange={event => changeRole(event.target.value)} aria-label="Lọc theo vai trò">
            <option value="">Tất cả vai trò</option>
            <option value="student">Sinh viên</option>
            <option value="teacher">Giảng viên</option>
          </select>
        </div>
        {accountError && <p className="login-error" role="alert">{accountError}</p>}
        <table>
          <thead><tr><th>Người dùng</th><th>Vai trò</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
          <tbody>{accountLoading
            ? <tr><td colSpan="4">Đang tải tài khoản...</td></tr>
            : accountList.length
              ? accountList.map(account => (
              <tr key={account._id}>
                <td><strong>{account.username}</strong></td>
                <td>{account.role === 'student' ? 'Sinh viên' : account.role === 'teacher' ? 'Giảng viên' : 'Quản trị'}</td>
                <td><span className={`status ${account.status === 'locked' ? 'closed' : 'active'}`}>{account.status === 'locked' ? 'Bị khóa' : 'Hoạt động'}</span></td>
                <td>
                  {account.role !== 'admin' && (
                    <>
                      <button className="secondary small" onClick={() => toggleStatus(account)}>{account.status === 'locked' ? 'Mở khóa' : 'Khóa'}</button>
                      {' '}
                      <button className="secondary small danger-text" onClick={() => deleteAccount(account)}>Xóa</button>
                    </>
                  )}
                </td>
              </tr>
              ))
              : <tr><td colSpan="4">{search ? 'Không tìm thấy tài khoản phù hợp.' : `Không có ${selectedRole === 'student' ? 'sinh viên' : selectedRole === 'teacher' ? 'giảng viên' : 'tài khoản'} nào.`}</td></tr>}</tbody>
        </table>
        <div className="pagination-controls">
          <span>{pagination.total} tài khoản</span>
          <div><button className="secondary small" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Trước</button><span>Trang {page}/{totalPages}</span><button className="secondary small" disabled={page >= totalPages} onClick={() => setPage(value => value + 1)}>Sau</button></div>
        </div>
      </div>
    </Shell>
  )
}

export function SubjectManager() {
  const [subjects, setSubjects] = useState([])
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState('')
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ subjectCode: '', subjectName: '', description: '' })
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      setLoading(true)
      setError('')
      apiRequest(`/api/subjects?page=${page}&limit=10&search=${encodeURIComponent(search)}`)
        .then(result => {
          if (!active) return
          setSubjects(result.data)
          setPagination(result.pagination)
        })
        .catch(requestError => { if (active) setError(requestError.message) })
        .finally(() => { if (active) setLoading(false) })
    }, 250)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [page, refresh, search])

  function openForm(subject) {
    setEditingId(subject?._id || '')
    setForm(subject
      ? { subjectCode: subject.subjectCode, subjectName: subject.subjectName, description: subject.description || '' }
      : { subjectCode: '', subjectName: '', description: '' })
    setFormError('')
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  async function saveSubject(event) {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      await apiRequest(editingId ? `/api/subjects/${editingId}` : '/api/subjects', {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(form),
      })
      setShowForm(false)
      setSuccess(editingId ? 'Đã cập nhật môn học.' : 'Đã thêm môn học.')
      if (!editingId) setPage(1)
      setRefresh(value => value + 1)
    } catch (requestError) {
      setFormError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  async function deleteSubject(subject) {
    if (!window.confirm(`Xóa môn học "${subject.subjectName}"?`)) return
    setError('')
    setSuccess('')
    try {
      await apiRequest(`/api/subjects/${subject._id}`, { method: 'DELETE' })
      setSuccess('Đã xóa môn học.')
      setPage(1)
      setRefresh(value => value + 1)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const totalPages = Math.max(1, Math.ceil(pagination.total / pagination.limit))

  return (
    <Shell title="Quản lý môn học">
      <AdminStatsNav />
      <section className="toolbar subject-toolbar">
        <div><p className="eyebrow">DANH MỤC</p><h2>Môn học</h2><p>Thêm, cập nhật và tìm kiếm môn học trong hệ thống.</p></div>
        <div className="subject-toolbar-actions">
          <input className="search" value={search} onChange={event => { setSearch(event.target.value); setPage(1) }} placeholder="Tìm theo mã hoặc tên môn..." aria-label="Tìm môn học" />
          <button className="primary" onClick={() => openForm(null)}>+ Thêm môn học</button>
        </div>
      </section>
      {error && <p className="login-error" role="alert">{error}</p>}
      {success && <p className="success-message" role="status">{success}</p>}
      <div className="table-card subject-table">
        <table>
          <thead><tr><th>Mã môn</th><th>Tên môn</th><th>Mô tả</th><th>Ngày tạo</th><th>Thao tác</th></tr></thead>
          <tbody>
            {loading
              ? <tr><td colSpan="5">Đang tải danh mục môn học...</td></tr>
              : subjects.length
                ? subjects.map(subject => (
                  <tr key={subject._id}>
                    <td><span className="subject-code">{subject.subjectCode}</span></td>
                    <td><strong>{subject.subjectName}</strong></td>
                    <td>{subject.description || '—'}</td>
                    <td>{new Date(subject.createdAt).toLocaleDateString('vi-VN')}</td>
                    <td><div className="subject-row-actions"><button className="secondary small" onClick={() => openForm(subject)}>Sửa</button><button className="secondary small danger-text" onClick={() => deleteSubject(subject)}>Xóa</button></div></td>
                  </tr>
                ))
                : <tr><td colSpan="5" className="empty-subjects">{search ? 'Không tìm thấy môn học phù hợp.' : 'Chưa có môn học nào. Hãy thêm môn học đầu tiên.'}</td></tr>}
          </tbody>
        </table>
        <div className="pagination-controls">
          <span>{pagination.total} môn học</span>
          <div><button className="secondary small" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Trước</button><span>Trang {page}/{totalPages}</span><button className="secondary small" disabled={page >= totalPages} onClick={() => setPage(value => value + 1)}>Sau</button></div>
        </div>
      </div>
      {showForm && (
        <div className="modal-backdrop">
          <form className="modal subject-modal" onSubmit={saveSubject}>
            <p className="eyebrow">DANH MỤC MÔN HỌC</p>
            <h2>{editingId ? 'Cập nhật môn học' : 'Thêm môn học'}</h2>
            <label>Mã môn học<input value={form.subjectCode} onChange={event => setForm({ ...form, subjectCode: event.target.value })} maxLength="32" required /></label>
            <label>Tên môn học<input value={form.subjectName} onChange={event => setForm({ ...form, subjectName: event.target.value })} maxLength="120" required /></label>
            <label>Mô tả<textarea value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} maxLength="500" rows="4" /></label>
            {formError && <p className="login-error" role="alert">{formError}</p>}
            <div className="modal-actions"><button type="button" className="secondary" onClick={() => setShowForm(false)}>Hủy</button><button className="primary" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu môn học'}</button></div>
          </form>
        </div>
      )}
    </Shell>
  )
}

export function TrashManager() {
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function loadTrash() {
    setLoading(true)
    setError('')
    try {
      setGroups(await apiRequest('/api/trash'))
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    apiRequest('/api/trash')
      .then(data => { if (active) setGroups(data) })
      .catch(requestError => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function restore(group) {
    setError('')
    setSuccess('')
    try {
      await apiRequest(`/api/trash/${group.id}/restore`, { method: 'POST' })
      setSuccess('Đã khôi phục dữ liệu.')
      await loadTrash()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  async function permanentlyDelete(group) {
    const name = group.subjects[0]?.name
      || group.exams[0]?.title
      || group.questions[0]?.content
      || 'dữ liệu này'
    if (!window.confirm(`Xóa vĩnh viễn "${name}" và dữ liệu liên quan? Thao tác này không thể hoàn tác.`)) return
    setError('')
    setSuccess('')
    try {
      await apiRequest(`/api/trash/${group.id}`, { method: 'DELETE' })
      setSuccess('Đã xóa vĩnh viễn dữ liệu.')
      await loadTrash()
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  function getGroupName(group) {
    if (group.subjects.length) return group.subjects[0].name
    if (group.exams.length) return group.exams.map(exam => exam.title).join(', ')
    return group.questions.map(question => question.content).join(', ')
  }

  return (
    <Shell title="Thùng rác">
      <AdminStatsNav />
      <section className="toolbar">
        <div><p className="eyebrow">DỮ LIỆU ĐÃ XÓA</p><h2>Thùng rác</h2><p>Dữ liệu tự xóa vĩnh viễn sau 30 ngày kể từ ngày chuyển vào đây.</p></div>
      </section>
      {error && <p className="login-error" role="alert">{error}</p>}
      {success && <p className="success-message" role="status">{success}</p>}
      {loading && <p>Đang tải Thùng rác...</p>}
      {!loading && !groups.length && <div className="table-card">Thùng rác đang trống.</div>}
      <div className="table-card">
        <table>
          <thead><tr><th>Mục đã xóa</th><th>Dữ liệu liên quan</th><th>Ngày xóa</th><th>Thao tác</th></tr></thead>
          <tbody>{groups.map(group => {
            const deletedAt = new Date(group.deletedAt)
            const relatedCount = group.exams.length + group.questions.length
            return (
              <tr key={group.id}>
                <td>
                  <strong>{getGroupName(group)}</strong>
                  {group.subjects.length > 0 && <small>Môn học · {group.subjects[0].code}</small>}
                  {!group.subjects.length && group.exams.length > 0 && <small>Đề thi</small>}
                  {!group.subjects.length && !group.exams.length && <small>Câu hỏi</small>}
                </td>
                <td>
                  {group.subjects.length
                    ? `${group.exams.length} đề thi, ${group.questions.length} câu hỏi`
                    : `${relatedCount} mục`}
                </td>
                <td>{deletedAt.toLocaleDateString('vi-VN')}<small>Còn {group.daysRemaining} ngày</small></td>
                <td>
                  <button className="secondary small" onClick={() => restore(group)}>Khôi phục</button>
                  {' '}
                  <button className="secondary small danger-text" onClick={() => permanentlyDelete(group)}>Xóa vĩnh viễn</button>
                </td>
              </tr>
            )
          })}</tbody>
        </table>
      </div>
    </Shell>
  )
}

const MAX_EXCEL_SIZE = 10 * 1024 * 1024

export function AdminExamCatalog() {
  const [exams, setExams] = useState([])
  const [subjects, setSubjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [importSubjectId, setImportSubjectId] = useState('')
  const [importTitle, setImportTitle] = useState('')
  const [importFile, setImportFile] = useState(null)
  const [fileInputKey, setFileInputKey] = useState(0)
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState('')
  const [importSuccess, setImportSuccess] = useState('')
  const [deleteSuccess, setDeleteSuccess] = useState('')
  const [deletingId, setDeletingId] = useState('')

  async function deleteExam(exam) {
    if (!window.confirm(`Xóa đề thi "${exam.title}" (${exam.examCode})? Đề sẽ được chuyển vào Thùng rác và có thể khôi phục trong 30 ngày.`)) return
    setError('')
    setDeleteSuccess('')
    setDeletingId(exam._id)
    try {
      await apiRequest(`/api/exams/${exam._id}`, { method: 'DELETE' })
      setDeleteSuccess(`Đã chuyển đề "${exam.title}" vào Thùng rác.`)
      setRefresh(value => value + 1)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setDeletingId('')
    }
  }

  async function importExam(event) {
    event.preventDefault()
    setImportError('')
    setImportSuccess('')
    if (!importSubjectId) return setImportError('Vui lòng chọn môn học.')
    if (!importTitle.trim()) return setImportError('Vui lòng nhập tên đề thi.')
    if (!importFile) return setImportError('Vui lòng chọn file Excel (.xlsx).')
    if (!importFile.name.toLowerCase().endsWith('.xlsx')) return setImportError('Chỉ nhận file .xlsx.')
    if (importFile.size > MAX_EXCEL_SIZE) return setImportError('File Excel tối đa 10 MB.')
    setImporting(true)
    try {
      const query = new URLSearchParams({ subjectId: importSubjectId, title: importTitle.trim() })
      const result = await apiRequest(`/api/exams/import?${query}`, {
        method: 'POST',
        body: importFile,
        headers: { 'Content-Type': 'application/octet-stream' },
      })
      setImportSuccess(`Đã nhập đề "${result.exam.title}" với ${result.imported} câu hỏi.`)
      setImportTitle('')
      setImportFile(null)
      setFileInputKey(value => value + 1)
      setRefresh(value => value + 1)
    } catch (requestError) {
      setImportError(requestError.message)
    } finally {
      setImporting(false)
    }
  }

  useEffect(() => {
    let active = true
    Promise.all([
      apiRequest('/api/exams'),
      apiRequest('/api/subjects?page=1&limit=100'),
    ])
      .then(([examData, subjectData]) => {
        if (!active) return
        setExams(examData)
        setSubjects(subjectData.data)
      })
      .catch(requestError => { if (active) setError(requestError.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [refresh])

  const groupedExams = new Map(subjects.map(subject => [
    subject._id,
    { id: subject._id, subjectName: subject.subjectName, exams: [] },
  ]))
  exams.forEach(exam => {
    const subjectId = exam.subjectId?._id || exam.subjectId
    const groupId = subjectId || 'unassigned'
    if (!groupedExams.has(groupId)) {
      groupedExams.set(groupId, {
        id: groupId,
        subjectName: exam.subjectId?.subjectName || 'Chưa phân môn',
        exams: [],
      })
    }
    groupedExams.get(groupId).exams.push(exam)
  })

  return (
    <Shell title="Đề thi theo môn">
      <AdminStatsNav />
      <section className="toolbar">
        <div><p className="eyebrow">NGÂN HÀNG ĐỀ THI</p><h2>Danh sách đề thi</h2><p>Đề thi được phân nhóm theo môn học.</p></div>
      </section>
      <form className="table-card" onSubmit={importExam}>
        <div className="section-head"><div><p className="eyebrow">NHẬP ĐỀ HÀNG LOẠT</p><h2>Nhập đề thi từ Excel</h2></div></div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
          <select value={importSubjectId} onChange={event => setImportSubjectId(event.target.value)} aria-label="Môn học của đề thi">
            <option value="">— Chọn môn học —</option>
            {subjects.map(subject => <option key={subject._id} value={subject._id}>{subject.subjectCode} · {subject.subjectName}</option>)}
          </select>
          <input className="search" value={importTitle} onChange={event => setImportTitle(event.target.value)} placeholder="Tên đề thi" maxLength="150" aria-label="Tên đề thi" />
          <input key={fileInputKey} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={event => setImportFile(event.target.files?.[0] || null)} aria-label="File Excel đề thi" />
          <button className="primary" disabled={importing}>{importing ? 'Đang nhập...' : 'Nhập đề'}</button>
        </div>
        <small>File .xlsx tối đa 10 MB, có sheet “Câu hỏi” theo mẫu Toán/Triết. Nếu tạo đề thất bại, các câu hỏi vừa nhập sẽ được xóa.</small>
        {importError && <p className="login-error" role="alert">{importError}</p>}
        {importSuccess && <p className="success-message" role="status">{importSuccess}</p>}
      </form>
      {error && <p className="login-error" role="alert">{error}</p>}
      {deleteSuccess && <p className="success-message" role="status">{deleteSuccess}</p>}
      {loading && <p>Đang tải danh sách đề thi...</p>}
      {!loading && !error && !groupedExams.size && <div className="table-card empty-exam-catalog">Chưa có môn học nào trong hệ thống.</div>}
      <div className="subject-exam-groups">
        {[...groupedExams.values()].map(({ id, subjectName, exams: subjectExams }) => (
          <section className="subject-exam-group" key={id}>
            <div className="section-head"><div><p className="eyebrow">MÔN HỌC</p><h2>{subjectName}</h2></div><span className="subject-exam-count">{subjectExams.length} đề</span></div>
            {subjectExams.length
              ? <div className="admin-exam-grid">
                {subjectExams.map(exam => (
                  <article className="admin-exam-card" key={exam._id}>
                    <div><span className="subject-code">{exam.examCode}</span><span className="exam-question-count">{exam.totalQuestions} câu</span></div>
                    <h3>{exam.title}</h3>
                    <p>{exam.durationMinutes} phút <span>•</span> Tối đa {exam.maxAttempts} lượt</p>
                    <small>{new Date(exam.startTime).toLocaleDateString('vi-VN')} – {new Date(exam.endTime).toLocaleDateString('vi-VN')}</small>
                    <div className="admin-exam-actions">
                      <button
                        type="button"
                        className="secondary small danger-text"
                        disabled={deletingId === exam._id}
                        onClick={() => deleteExam(exam)}
                      >
                        {deletingId === exam._id ? 'Đang xóa...' : 'Xóa đề'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              : <div className="table-card empty-exam-catalog">Môn học này chưa có đề thi.</div>}
          </section>
        ))}
      </div>
    </Shell>
  )
}
