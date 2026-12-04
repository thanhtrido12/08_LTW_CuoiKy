import useAuth from '../function/hooks/useAuth'

export default function Header({ title }) {
  const { user, logout } = useAuth()
  const roleLabel = user.role === 'student' ? 'Sinh viên' : user.role === 'teacher' ? 'Giảng viên' : 'Quản trị viên'

  return (
    <header className="topbar">
      <div>
        <p className="eyebrow">HỆ THỐNG THI TRẮC NGHIỆM</p>
        <h1>{title}</h1>
      </div>
      <div className="profile">
        <div className="avatar">{user.initials}</div>
        <div><strong>{user.name}</strong><span>{roleLabel}</span></div>
        <button
          type="button"
          className="logout logout-action"
          onClick={logout}
          title="Quay lại đăng nhập"
          aria-label="Quay lại đăng nhập"
        >
          Quay lại đăng nhập
        </button>
      </div>
    </header>
  )
}
