

import { Route, Routes, useNavigate } from "react-router-dom";
import Movie from "./Pages/Movie";
import Main from "./Pages/main";
import Footer from "./components/Foter";
import Header from "./components/header";
import React from "react";
import { useTranslation } from 'react-i18next'

function App() {
	const { t } = useTranslation()
	return (
		<div className="layout">
				<Header />
			<main className="main-content">
				<Routes>
					<Route path="/" element={<Main />} />
					<Route path="/movie/:id" element={<Movie />} />
					<Route path="/*" element={<h1>{t('notFound')}</h1>} />
				</Routes>
			</main>
			<Footer />
		</div>
	);
}

export default App
