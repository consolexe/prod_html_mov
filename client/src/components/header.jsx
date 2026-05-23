import React, { useEffect, useState } from "react";
import { useTranslation } from 'react-i18next'
import { useTheme } from '../ThemeContext'
import AuthModal from './AuthModal'
import DoomEmuModal from './DoomEmuModal'
import { Link } from "react-router";

export default function Header() {
    const { theme, toggleTheme } = useTheme()
    const { i18n, t } = useTranslation()
    const [langOpen, setLangOpen] = useState(false)
    const [authOpen, setAuthOpen] = useState(false)
    const [doomOpen, setDoomOpen] = useState(false)
    const [user, setUser] = useState(() => {
        try {
            const name = localStorage.getItem('username')
            const token = localStorage.getItem('token')
            return token ? { username: name, token } : null
        } catch (e) { return null }
    })

    useEffect(() => {
      if (user && user.token) localStorage.setItem('token', user.token)
    }, [user])

    function handleAuth(u, token) {
      setUser({ ...u, token })
    }

    function logout() {
      localStorage.removeItem('token')
      localStorage.removeItem('username')
      setUser(null)
    }

    return (
        <header>
            <div className="header-content">
             <Link to="/" style={{ textDecoration: 'none', color: 'inherit' }}>  <span className="logo">RoboMovies</span></Link>
                <form className="search-form" onSubmit={(e) => {
                    e.preventDefault()
                    const value = (e.target.search && e.target.search.value) ? e.target.search.value.trim() : ''
                    if (!value) return
                    if (value === 'play_doom') {
                        // open Doom in embedded modal (fallback link provided inside modal)
                        setDoomOpen(true)
                        const inp = e.target.search
                        inp.classList.add('search-activate')
                        setTimeout(() => inp.classList.remove('search-activate'), 900)
                        e.target.reset()
                        return
                    }
                    // default: navigate to root with query param
                    const q = encodeURIComponent(value)
                    window.location.href = `/?q=${q}`
                }}>
                    <input name="search" className="search-input" placeholder={t('searchPlaceholder')} />
                    <button type="submit" className="search-btn">{t('searchButton')}</button>
                </form>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', position: 'relative' }}>
                    <button className="theme-toggle" onClick={toggleTheme} aria-label="Toggle theme">
                        {theme === 'dark' ? '🌙' : '🔆'}
                    </button>
                    <button type="button" onClick={() => setLangOpen((prev) => !prev)}>{t('languages')}</button>
                    {langOpen && (
                      <ul style={{ margin: 0, paddingLeft: 16 }}>
                        <li>
                          <button type="button" onClick={() => { i18n.changeLanguage('ru'); setLangOpen(false) }}>
                            Русский{ i18n.language === 'ru' ? ' ✓' : '' }
                          </button>
                        </li>
                        <li>
                          <button type="button" onClick={() => { i18n.changeLanguage('en'); setLangOpen(false) }}>
                            English{ i18n.language === 'en' ? ' ✓' : '' }
                          </button>
                        </li>
                        <li>
                          <button type="button" onClick={() => { i18n.changeLanguage('es'); setLangOpen(false) }}>
                            Español{ i18n.language === 'es' ? ' ✓' : '' }
                          </button>
                        </li>
                        <li>
                          <button type="button" onClick={() => { i18n.changeLanguage('fr'); setLangOpen(false) }}>
                            Français{ i18n.language === 'fr' ? ' ✓' : '' }
                          </button>
                        </li>
                      </ul>
                    )}
                    {user ? (
                        <>
                          <span style={{marginRight:8}}>{t('helloUser', { username: user.username })}</span>
                          <button onClick={logout}>{t('logout')}</button>
                        </>
                    ) : (
                        <button onClick={() => setAuthOpen(true)}>{t('loginRegister')}</button>
                    )}
                </div>
            </div>
            <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onAuth={handleAuth} />
            <DoomEmuModal open={doomOpen} onClose={() => setDoomOpen(false)} />
        </header>
    );
}
