


import React, { useState, useEffect } from "react";
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from "react-router-dom";

export default function Main() {
	const { t } = useTranslation()
	const [movies, setMovies] = useState([])
	const [loading, setLoading] = useState(true)
	const [query, setQuery] = useState('')
	const location = useLocation()

	useEffect(() => {
		const params = new URLSearchParams(location.search)
		const q = params.get('q') || ''
		setQuery(q)
		fetchList(q)
	}, [location.search])

	function fetchList(q = '') {
		setLoading(true)
		const url = q ? `http://localhost:3000/movies?q=${encodeURIComponent(q)}` : 'http://localhost:3000/movies'
		fetch(url)
			.then(res => res.json())
			.then(data => {
				setMovies(data)
				setLoading(false)
			}).catch(err => {
				console.error(err)
				setLoading(false)
			})
	}

	if (loading) return <div style={{ textAlign: 'center', padding: 20 }}>{t('loading')}</div>

	return (
		<div>
			{/* Search is handled in header — removed duplicate search here */}

			<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16 }}>
				{movies.map(movie => (
					<div key={movie.id} style={{ border: '1px solid #eee', borderRadius: 6, overflow: 'hidden' }}>
						<Link to={`/movie/${movie.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
							<div style={{ height: 140, background: '#f5f5f5' }}>
								{movie.poster_url ? (
									<img src={`http://localhost:3000/posters/${encodeURIComponent(movie.poster_url)}`} alt={movie.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
								) : null}
							</div>
							<div style={{ padding: 10 }}>
								<div style={{ fontWeight: 600, marginBottom: 8 }}>{movie.title}</div>
								<div style={{ display: 'flex', gap: 8 }}>
									<button style={{ flex: 1, padding: '8px 10px', borderRadius: 4, border: 'none', background: '#1976d2', color: '#fff' }}>{t('watch')}</button>
								</div>
							</div>
						</Link>
					</div>
				))}
			</div>
		</div>
	)
}
