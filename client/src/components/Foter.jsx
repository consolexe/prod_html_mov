
import React from "react";
import { useTranslation } from 'react-i18next'

export default function Footer() {
	const { t } = useTranslation()
	return (
		<footer style={{ color: "#1976d2", textAlign: "center", padding: "18px 0 12px 0", marginTop: 32, fontSize: "1rem" }}>
			{t('footerCopy', { year: new Date().getFullYear() })}
		</footer>
	);
}
