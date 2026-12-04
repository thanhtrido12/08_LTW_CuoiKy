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
          className={user.role === 'teacher' ? 'logout teacher-logout' : 'logout'}
          onClick={logout}
          title={user.role === 'teacher' ? 'Quay lại đăng nhập' : 'Đăng xuất'}
          aria-label={user.role === 'teacher' ? 'Quay lại đăng nhập' : 'Đăng xuất'}
        >
          {user.role === 'teacher' ? 'Quay lại đăng nhập' : '↪'}
        </button>
      </div>
    </header>
  )
}
