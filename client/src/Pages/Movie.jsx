import React, { useEffect, useState } from "react"
import { useTranslation } from 'react-i18next'
import { Plyr } from "plyr-react"
import "plyr-react/plyr.css"
import { useParams } from "react-router-dom"
import { styled } from '@mui/material/styles';
import Rating from '@mui/material/Rating';
import SentimentVeryDissatisfiedIcon from '@mui/icons-material/SentimentVeryDissatisfied';
import SentimentDissatisfiedIcon from '@mui/icons-material/SentimentDissatisfied';
import SentimentSatisfiedIcon from '@mui/icons-material/SentimentSatisfied';
import SentimentSatisfiedAltIcon from '@mui/icons-material/SentimentSatisfiedAltOutlined';
import SentimentVerySatisfiedIcon from '@mui/icons-material/SentimentVerySatisfied';

// (moved inside component)
const StyledRating = styled(Rating)(({ theme }) => ({
  '& .MuiRating-iconEmpty .MuiSvgIcon-root': {
    color: (theme.vars || theme).palette.action.disabled,
  },
}));
const customIcons = {
  1: {
    icon: <SentimentVeryDissatisfiedIcon color="error" />,
    label: 'Very Dissatisfied',
  },
  2: {
    icon: <SentimentDissatisfiedIcon color="error" />,
    label: 'Dissatisfied',
  },
  3: {
    icon: <SentimentSatisfiedIcon color="warning" />,
    label: 'Neutral',
  },
  4: {
    icon: <SentimentSatisfiedAltIcon color="success" />,
    label: 'Satisfied',
  },
  5: {
    icon: <SentimentVerySatisfiedIcon color="success" />,
    label: 'Very Satisfied',
  },
};

function IconContainer(props) {
  const { value, ...other } = props;
  return <span {...other}>{customIcons[value].icon}</span>;
}

export default function Movie() {
    const { t } = useTranslation()
    const { id } = useParams()
    const [poster, setPoster] = useState(null)
    const [comments, setComments] = useState([])
    const [movieLikes, setMovieLikes] = useState({ count: 0, userLiked: false })
    const [commentLikes, setCommentLikes] = useState({})
    const [animatingLikes, setAnimatingLikes] = useState({})
    const [text, setText] = useState('')
    const [error, setError] = useState(null)
    const [loading, setLoading] = useState(false)
    const [username, setUsername] = useState(() => localStorage.getItem('username'))
    const token = localStorage.getItem('token')



    useEffect(() => {
        fetch(`/movie-info/${id}`)
            .then(res => res.json())
            .then(data => {
                if (data && data.poster_url) setPoster(encodeURIComponent(data.poster_url))
            }).catch(err => console.error(err))

        // load comments
        fetch(`/movies/${id}/comments`)
            .then(res => res.json())
            .then(data => setComments(Array.isArray(data) ? data : []))
            .catch(err => console.error(err))

        // load likes for movie
        fetch(`/movies/${id}/likes`, { headers: { 'Accept': 'application/json' } })
            .then(r => r.json())
            .then(d => {
                if (d && typeof d.count === 'number') setMovieLikes({ count: d.count, userLiked: !!d.userLiked })
            }).catch(e => console.error('likes fetch', e))
    }, [id])

    // fetch likes for comments whenever comments change
    useEffect(() => {
        if (!comments || !comments.length) return
        const fetches = comments.map(c => fetch(`/movies/${id}/likes?comment_id=${c.id}`).then(r => r.json()).then(d => ({ id: c.id, data: d })).catch(() => ({ id: c.id, data: null })))
        Promise.all(fetches).then(results => {
            const map = {}
            for (const r of results) {
                if (r && r.data) map[r.id] = { count: r.data.count || 0, userLiked: !!r.data.userLiked }
            }
            setCommentLikes(map)
        })
    }, [comments, id])

    return (
        <div style={{width: "880px", margin: "0 auto"}}>
            <Plyr
                source={{
                  type: "video",
                  sources: [
                    {
                        src: `http://localhost:3000/movies/${id}`
                    }
                  ],
                  poster: poster ? `http://localhost:3000/posters/${poster}` : undefined
                }}
                options={{
                    controls: ["play", "progress", "current-time", "mute", "volume", "fullscreen", "settings"]
                }}
            />
            <section style={{marginTop:20}}>
                <h3>{t('comments')}</h3>
                {comments.length === 0 && <div>{t('noComments')}</div>}
                <ul style={{listStyle:'none', padding:0}}>
                    {comments.map(c => (
                        <li key={c.id} style={{padding:'8px 0', borderBottom:'1px solid #eee'}}>
                            <div style={{fontSize:'.9rem', color:'#333'}}><strong>{c.username}</strong> <span style={{color:'#777', fontSize:'.8rem'}}>{new Date(c.created_at).toLocaleString()}</span></div>
                            <div style={{marginTop:6}}>{c.text}</div>
                        </li>
                    ))}
                </ul>

                {token ? (
                    <form onSubmit={async (e) => {
                        e.preventDefault(); setError(null); setLoading(true)
                        try {
                            const res = await fetch(`/movies/${id}/comments`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                                body: JSON.stringify({ text })
                            })
                            const txt = await res.text()
                            let data = {}
                            try { data = txt ? JSON.parse(txt) : {} } catch (e) { data = {} }
                            if (!res.ok) throw new Error(data.error || t('errorSending'))
                            setText('')
                            // reload comments
                            const newComments = await fetch(`/movies/${id}/comments`).then(r=>r.json())
                            setComments(Array.isArray(newComments) ? newComments : [])
                            // refresh movie likes
                            try {
                                const lk = await fetch(`/movies/${id}/likes`, { headers: { 'Accept': 'application/json', 'Authorization': `Bearer ${token}` } }).then(r => r.json())
                                if (lk) setMovieLikes({ count: lk.count || 0, userLiked: !!lk.userLiked })
                            } catch (e) { }
                        } catch (err) {
                            setError(err.message || t('networkError'))
                        } finally { setLoading(false) }
                    }}>
                        <textarea value={text} onChange={e=>setText(e.target.value)} rows={3} placeholder={t('leaveComment', { username: username || t('user') })} style={{width:'100%', padding:8}} />
                        {error && <div style={{color:'red', marginTop:6}}>{error}</div>}
                        <div style={{marginTop:8}}>
                            <button type="submit" disabled={loading || !text.trim()} style={{padding:'8px 12px'}}>{loading ? t('sending') : t('send')}</button>
                        </div>
                    </form>
                ) : (
                    <div>{t('loginToComment')}</div>
                )}
                        </section>
                      <StyledRating
      name="highlight-selected-only"
      defaultValue={2}
      getLabelText={(value) => customIcons[value].label}
      slotProps={{ icon: { component: IconContainer } }}
      highlightSelectedOnly
    />
                        <section style={{marginTop:12}}>
                <h4>{t('likes')}</h4>
                <div style={{display:'flex', alignItems:'center', gap:8}}>
                    <button className={`like-btn ${animatingLikes.movie ? 'like-anim' : ''}`} onClick={async () => {
                        setAnimatingLikes(prev => ({ ...prev, movie: true }))
                        setTimeout(() => setAnimatingLikes(prev => ({ ...prev, movie: false })), 380)
                        
                        try {
                            if (!token) return setError(t('loginToLike'))
                            const res = await fetch(`/movies/${id}/like`, { method: 'POST', headers: { 'Content-Type':'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify({}) })
                            const data = await res.json()
                            if (!res.ok) throw new Error(data && data.error ? data.error : t('errorGeneric'))
                            // update UI
                            setMovieLikes(prev => ({ count: prev.userLiked && data.liked === false ? Math.max(0, prev.count-1) : (!prev.userLiked && data.liked ? prev.count+1 : prev.count), userLiked: !!data.liked }))
                        } catch (e) {
                            setError(e.message || t('errorLike'))
                        }
                    }} style={{padding:'6px 10px'}}>{movieLikes.userLiked ? '♥' : '♡'} {movieLikes.count}</button>
                    
                    <div style={{color:'#666'}}>{t('likeHint')}</div>
                </div>
                <div style={{marginTop:10}}>
                    <h5>{t('commentLikesHeading')}</h5>
                    <ul style={{listStyle:'none', padding:0}}>
                        {comments.map(c => (
                            <li key={`like-${c.id}`} style={{display:'flex', alignItems:'center', gap:8, padding:'6px 0'}}>
                                <div style={{flex:1}}></div>
                                <button className={`like-btn ${animatingLikes[c.id] ? 'like-anim' : ''}`} onClick={async () => {
                                    setAnimatingLikes(prev => ({ ...prev, [c.id]: true }))
                                    setTimeout(() => setAnimatingLikes(prev => ({ ...prev, [c.id]: false })), 380)
                                    try {
                                        if (!token) return setError(t('loginToLike'))
                                        const res = await fetch(`/movies/${id}/like`, { method: 'POST', headers: { 'Content-Type':'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify({ comment_id: c.id }) })
                                        const data = await res.json()
                                        if (!res.ok) throw new Error(data && data.error ? data.error : t('errorGeneric'))
                                        // refresh this comment's likes
                                        try {
                                            const lk = await fetch(`/movies/${id}/likes?comment_id=${c.id}`, { headers: { 'Accept':'application/json', 'Authorization': `Bearer ${token}` } }).then(r => r.json())
                                            setCommentLikes(prev => ({ ...prev, [c.id]: { count: lk.count || 0, userLiked: !!lk.userLiked } }))
                                        } catch (e) { }
                                    } catch (e) {
                                        setError(e.message || t('errorLike'))
                                    }
                                }} style={{padding:'4px 8px'}}>{(commentLikes[c.id] && commentLikes[c.id].userLiked) ? '♥' : '♡'} {(commentLikes[c.id] && typeof commentLikes[c.id].count === 'number') ? commentLikes[c.id].count : 0}</button>
                                <div style={{color:'#666'}}>{c.username}: {c.text}</div>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>
        </div>
    )
}