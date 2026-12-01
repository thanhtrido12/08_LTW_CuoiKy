import { useMemo, useState } from 'react'
import { AuthContext } from './AuthContext'
import { clearStoredAuth, getStoredAuth, storeAuth } from '../function/utils/authStorage'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredAuth()?.user || null)
  const login = (nextUser, token, rememberMe) => {
    setUser(nextUser)
    storeAuth(nextUser, token, rememberMe)
  }
  const logout = () => {
    setUser(null)
    clearStoredAuth()
  }
  const value = useMemo(() => ({ user, login, logout }), [user])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
