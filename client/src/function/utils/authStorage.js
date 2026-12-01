const AUTH_KEYS = ['exam-user', 'exam-token']

export function getStoredAuth() {
  const storage = localStorage.getItem('exam-token')
    ? localStorage
    : sessionStorage.getItem('exam-token')
      ? sessionStorage
      : null

  if (!storage) return null

  return {
    user: JSON.parse(storage.getItem('exam-user') || 'null'),
    token: storage.getItem('exam-token'),
  }
}

export function storeAuth(user, token, rememberMe) {
  clearStoredAuth()
  const storage = rememberMe ? localStorage : sessionStorage
  storage.setItem('exam-user', JSON.stringify(user))
  storage.setItem('exam-token', token)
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
