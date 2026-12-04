const AUTH_KEYS = ['exam-user', 'exam-token']

export function getStoredAuth() {
  for (const key of AUTH_KEYS) {
    localStorage.removeItem(key)
  }

  const token = sessionStorage.getItem('exam-token')
  if (!token) return null

  return {
    user: JSON.parse(sessionStorage.getItem('exam-user') || 'null'),
    token,
  }
}

export function storeAuth(user, token) {
  clearStoredAuth()
  sessionStorage.setItem('exam-user', JSON.stringify(user))
  sessionStorage.setItem('exam-token', token)
}

export function clearStoredAuth() {
  for (const key of AUTH_KEYS) {
    localStorage.removeItem(key)
    sessionStorage.removeItem(key)
  }
}

export function getStoredToken() {
  return getStoredAuth()?.token || null
}
