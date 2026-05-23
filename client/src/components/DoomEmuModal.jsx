import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

// This component embeds js-dos emulator and attempts to load Doom zip from archive.org.
export default function DoomEmuModal({ open, onClose }) {
  const { t } = useTranslation()
  const mountRef = useRef(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!open) return
    let canceled = false
    setError(null)
    setLoading(true)

    const load = async () => {
      try {
        // load js-dos script if not present
        if (!window.Dos) {
          await new Promise((resolve, reject) => {
            const s = document.createElement('script')
            s.src = 'https://js-dos.com/6.22/jsdos.min.js'
            s.onload = () => resolve()
            s.onerror = () => reject(new Error('Failed to load js-dos'))
            document.head.appendChild(s)
          })
        }

        // prepare container
        const el = mountRef.current
        if (!el) throw new Error('Mount element not found')
        el.innerHTML = ''

        // attempt to run Doom zip via local proxy to avoid CORS
        const zipUrl = '/doom.zip'
        // Dos constructor comes from js-dos
        const dos = await window.Dos(el)
        await dos.run(zipUrl)
        if (!canceled) setLoading(false)
      } catch (err) {
        console.error(err)
        if (!canceled) {
          setError(t('emulatorError'))
          setLoading(false)
        }
      }
    }

    load()

    return () => { canceled = true }
  }, [open])

  if (!open) return null

  return (
    <div className="auth-modal-overlay doom-modal-overlay">
      <div className="auth-modal doom-modal" style={{padding:12}}>
        <button className="auth-close" onClick={onClose}>×</button>
        <h3>{t('playDoomTitle')}</h3>
        {loading && <div style={{color:'#666', marginBottom:8}}>{t('emulatorLoading')}</div>}
        {error && <div style={{color:'#c33', marginBottom:8}}>{error}</div>}
        <div ref={mountRef} style={{width:'100%', height:'64vh', background:'#000'}} />
        <div style={{marginTop:8, display:'flex', justifyContent:'space-between', alignItems:'center'}}>
          <a href="https://archive.org/details/msdos_Doom_1993" target="_blank" rel="noopener noreferrer">{t('openInNewTabFallback')}</a>
          <button onClick={onClose}>{t('close')}</button>
        </div>
      </div>
    </div>
  )
}
