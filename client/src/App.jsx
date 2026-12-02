import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import AuthProvider from './context/AuthProvider'
import AuthPage from './pages/AuthPage'
import AdminDashboard, { AdminExamCatalog, SubjectManager, TrashManager } from './pages/AdminPages'
import NotFound from './pages/NotFound'
import { ExamList, ExamRoom, History, StudentDashboard } from './pages/StudentPages'
import { ExamManager, QuestionManager, TeacherDashboard, TeacherResults } from './pages/TeacherPages'
import './App.css'
import './styles/ux-refresh.css'
import { getStoredAuth } from './function/utils/authStorage'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<AuthGate />} />
          <Route path="/owner-access" element={<OwnerAccessGate />} />
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/student" element={<ProtectedRoute role="student"><StudentDashboard /></ProtectedRoute>} />
          <Route path="/student/exams" element={<ProtectedRoute role="student"><ExamList /></ProtectedRoute>} />
          <Route path="/student/history" element={<ProtectedRoute role="student"><History /></ProtectedRoute>} />
          <Route path="/student/exam/:id" element={<ProtectedRoute role="student"><ExamRoom /></ProtectedRoute>} />
          <Route path="/teacher" element={<ProtectedRoute role="teacher"><TeacherDashboard /></ProtectedRoute>} />
          <Route path="/teacher/questions" element={<ProtectedRoute role="teacher"><QuestionManager /></ProtectedRoute>} />
          <Route path="/teacher/exams" element={<ProtectedRoute role="teacher"><ExamManager /></ProtectedRoute>} />
          <Route path="/teacher/results" element={<ProtectedRoute role="teacher"><TeacherResults /></ProtectedRoute>} />
          <Route path="/admin" element={<ProtectedRoute role="admin"><AdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/users" element={<ProtectedRoute role="admin"><AdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/subjects" element={<ProtectedRoute role="admin"><SubjectManager /></ProtectedRoute>} />
          <Route path="/admin/trash" element={<ProtectedRoute role="admin"><TrashManager /></ProtectedRoute>} />
          <Route path="/admin/exams" element={<ProtectedRoute role="admin"><AdminExamCatalog /></ProtectedRoute>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

function AuthGate() {
  const { user, token } = getStoredAuth() || {}
  const canEnter = user && token && (user.role !== 'admin' || user.isOwner === true)
  return canEnter ? <Navigate to={`/${user.role}`} replace /> : <AuthPage />
}

function OwnerAccessGate() {
  const { user, token } = getStoredAuth() || {}
  const canEnter = user?.role === 'admin' && user.isOwner === true && token
  return canEnter ? <Navigate to="/admin" replace /> : <AuthPage ownerAccess />
}

function HomeRedirect() {
  const { user, token } = getStoredAuth() || {}
  const canEnter = user && token && (user.role !== 'admin' || user.isOwner === true)
  return <Navigate to={canEnter ? `/${user.role}` : '/login'} replace />
}
