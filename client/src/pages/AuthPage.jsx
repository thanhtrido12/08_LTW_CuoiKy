import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import useAuth from '../function/hooks/useAuth'
import { apiRequest } from '../function/api/apiClient'

export default function AuthPage({ ownerAccess = false }) {
  const { login } = useAuth()
  const [username, setUsername] = useState(() => localStorage.getItem('exam-remembered-username') || '')
  const [password, setPassword] = useState('')
  const [ownerKey, setOwnerKey] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [rememberMe, setRememberMe] = useState(() => Boolean(localStorage.getItem('exam-remembered-username')))
  const [isRegister, setIsRegister] = useState(false)
  const [confirmPassword, setConfirmPassword] = useState('')
  const [role, setRole] = useState('student')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const navigate = useNavigate()

  const submit = async event => {
    event.preventDefault()
    setError('')
    if (isRegister && username.trim().length < 8) {
      setError('Tên tài khoản phải có ít nhất 8 ký tự')
      return
    }
    if (isRegister && (password.length < 8 || !/\p{N}/u.test(password) || !/[^\p{L}\p{N}]/u.test(password))) {
      setError('Mật khẩu cần ít nhất 8 ký tự, gồm số và ký tự đặc biệt')
      return
    }
    if (isRegister && password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp')
      return
    }
    setSubmitting(true)
    try {
      const path = ownerAccess
        ? '/api/auth/owner-login'
        : isRegister ? '/api/auth/register' : '/api/auth/login'
      const body = ownerAccess
        ? { ownerKey }
        : isRegister ? { username, password, role, rememberMe } : { username, password, expectedRole: role, rememberMe }
      const result = await apiRequest(path, {
        method: 'POST',
        body: JSON.stringify(body),
      })
      if (!ownerAccess) {
        if (rememberMe) localStorage.setItem('exam-remembered-username', username.trim())
        else localStorage.removeItem('exam-remembered-username')
      }
      login(result.user, result.token, rememberMe)
      setOwnerKey('')
      navigate(`/${result.user.role}`)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-visual">
        <div className="login-brand"><Logo /></div>
        <div className="login-quote">
          <span>“</span>
          <h2>Học tập là hành trình<br />của cả đời người.</h2>
          <p>Thiết lập mục tiêu, ôn luyện đều đặn và tự tin bước vào phòng thi.</p>
        </div>
        <div className="visual-orbit"><i /><i /><i /></div>
      </section>
      <section className="login-form-wrap">
        <form className="login-form" onSubmit={submit}>
          <p className="eyebrow">{ownerAccess ? 'KHU VỰC CHỦ SỞ HỮU' : isRegister ? 'TẠO TÀI KHOẢN' : 'CHÀO MỪNG TRỞ LẠI'}</p>
          <h1>{ownerAccess ? 'Quản trị hệ thống' : isRegister ? 'Đăng ký' : 'Đăng nhập'}</h1>
          <p className="login-subtitle">
            {ownerAccess ? 'Nhập khóa chủ sở hữu để tiếp tục.' : isRegister ? 'Tạo tài khoản học sinh hoặc giáo viên.' : 'Đăng nhập bằng tên tài khoản và mật khẩu.'}
          </p>
          {ownerAccess ? (
            <label>Khóa chủ sở hữu<input type="password" value={ownerKey} onChange={event => setOwnerKey(event.target.value)} autoComplete="off" required /></label>
          ) : (
            <>
              <label>Tên tài khoản<input name="username" autoComplete="username" minLength={isRegister ? 8 : undefined} value={username} onChange={event => setUsername(event.target.value)} required /></label>
              <div className="role-tabs" role="group" aria-label="Chọn vai trò">
                <button type="button" className={role === 'student' ? 'active' : ''} aria-pressed={role === 'student'} onClick={() => setRole('student')}>Học sinh</button>
                <button type="button" className={role === 'teacher' ? 'active' : ''} aria-pressed={role === 'teacher'} onClick={() => setRole('teacher')}>Giảng viên</button>
              </div>
              <label>Mật khẩu
                <div className="password-field">
                  <input name="password" type={showPassword ? 'text' : 'password'} autoComplete={isRegister ? 'new-password' : 'current-password'} minLength={isRegister ? 8 : undefined} value={password} onChange={event => setPassword(event.target.value)} required />
                  <button className="password-toggle" type="button" aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>
                    <EyeIcon crossed={showPassword} />
                  </button>
                </div>
              </label>
              {isRegister && (
                <>
                  <small className="password-requirement">Ít nhất 8 ký tự, gồm ít nhất 1 số và 1 ký tự đặc biệt.</small>
                  <label>Xác nhận mật khẩu
                    <div className="password-field">
                      <input type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required />
                      <button className="password-toggle" type="button" aria-label={showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'} aria-pressed={showConfirmPassword} onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
                        <EyeIcon crossed={showConfirmPassword} />
                      </button>
                    </div>
                  </label>
                </>
              )}
              <div className="login-options">
                <label><input type="checkbox" checked={rememberMe} onChange={event => setRememberMe(event.target.checked)} /> Ghi nhớ đăng nhập</label>
              </div>
            </>
          )}
          {error && <p className="login-error" role="alert">{error}</p>}
          <button className="primary login-button" disabled={submitting}>
            {submitting ? 'Đang xử lý...' : ownerAccess ? 'Vào quản trị' : isRegister ? 'Tạo tài khoản' : 'Đăng nhập'} <b>→</b>
          </button>
          {!ownerAccess && (
            <p className="auth-switch">
              {isRegister ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}
              <button type="button" onClick={() => { setIsRegister(!isRegister); setError('') }}>
                {isRegister ? 'Đăng nhập' : 'Đăng ký'}
              </button>
            </p>
          )}
          <div className="login-footer">Bản quyền © 2026 ExamHub</div>
        </form>
      </section>
    </main>
  )
}

function EyeIcon({ crossed }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {crossed ? (
        <>
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a2 2 0 002.8 2.8" />
          <path d="M9.9 5.2A10.7 10.7 0 0112 5c6.5 0 10 7 10 7a14 14 0 01-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.5 7 10 7a10.7 10.7 0 004.1-.8" />
        </>
      ) : (
        <>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  )
}
