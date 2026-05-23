import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function AuthModal({ open, onClose, onAuth }) {
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { t } = useTranslation()
  const [error, setError] = useState(null)

  if (!open) return null

  async function submit(e) {
    e.preventDefault()
    setError(null)
    try {
      const body = mode === 'login' ? { username, password } : { username, email, password }
      const res = await fetch(`/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })

      // безопасно распарсим JSON или вернём пустой объект
      let text = null
      try {
        text = await res.text()
      } catch (e) {
        text = ''
      }
      let data = {}
      if (text) {
        try { data = JSON.parse(text) } catch (e) { data = {} }
      }

      if (!res.ok) {
        const msg = (data && data.error) ? data.error : t('authError')
        throw new Error(msg)
      }

      // ожидаем, что ответ содержит id, username, token
      const token = data.token
      const uname = data.username || username
      if (!token) throw new Error(t('tokenMissing'))
      localStorage.setItem('token', token)
      localStorage.setItem('username', uname)
      onAuth({ id: data.id, username: uname }, token)
      onClose()
    } catch (err) {
      setError(err.message || t('networkError'))
    }
  }

  return (
    <div className="auth-modal-overlay">
      <div className="auth-modal">
        <button className="auth-close" onClick={onClose}>×</button>
        <h3>{mode === 'login' ? t('loginTitle') : t('registerTitle')}</h3>
        <form onSubmit={submit} className="auth-form">
          <label>{t('usernameLabel')}
            <input value={username} onChange={e => setUsername(e.target.value)} required />
          </label>
          {mode === 'register' && (
            <label>{t('emailLabel')}
              <input value={email} onChange={e => setEmail(e.target.value)} type="email" required />
            </label>
          )}
          <label>{t('passwordLabel')}
            <input value={password} onChange={e => setPassword(e.target.value)} type="password" required />
          </label>
          {error && <div className="auth-error">{error}</div>}
          <div className="auth-actions">
            <button type="submit">{mode === 'login' ? t('authSubmitLogin') : t('authSubmitRegister')}</button>
            <button type="button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
              {mode === 'login' ? t('authToggleToRegister') : t('authToggleToLogin')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
