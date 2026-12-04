import { getStoredToken } from '../utils/authStorage'

export async function apiRequest(path, options = {}) {
  const token = getStoredToken()
  const apiBaseUrl = import.meta.env.VITE_API_URL || ''
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })

  const responseText = response.status === 204 ? '' : await response.text()
  let payload = null
  if (responseText) {
    try {
      payload = JSON.parse(responseText)
    } catch {
      if (response.ok) throw new Error('Máy chủ trả về dữ liệu không hợp lệ')
    }
  }
  if (!response.ok) {
    const message = payload?.message
      || (response.status >= 500
        ? 'Không kết nối được máy chủ API. Hãy kiểm tra tiến trình npm run server.'
        : `Yêu cầu thất bại (${response.status})`)
    throw new Error(message)
  }
  return payload
}

export function mapExam(exam, index = 0) {
  const start = new Date(exam.startTime)
  return {
    id: exam._id,
    code: exam.examCode,
    title: exam.title,
    subject: exam.subjectId?.subjectName || 'Môn học',
    duration: exam.durationMinutes,
    questions: exam.totalQuestions,
    attempts: exam.maxAttempts,
    status: 'active',
    date: start.toLocaleDateString('vi-VN'),
    time: start.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    color: ['blue', 'purple', 'orange', 'green', 'blue'][index % 5],
  }
}
