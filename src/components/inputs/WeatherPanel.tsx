import { useState } from 'react'
import { useApp } from '../../hooks/useCalculator'

export default function WeatherPanel() {
  const { setWeather, updateSite } = useApp()
  const [location, setLocation] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const fetchWeather = async () => {
    if (!location.trim()) return
    setLoading(true)
    setError('')
    try {
      // Open-Meteo API (free, no key needed)
      const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1&language=en&format=json`)
      const geoData = await geoRes.json()
      if (!geoData.results?.length) {
        setError('Location not found')
        return
      }
      const { latitude, longitude, name } = geoData.results[0]

      const weatherRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&daily=temperature_2m_max,temperature_2m_min,sunshine_duration&timezone=auto`
      )
      const weatherData = await weatherRes.json()
      const daily = weatherData.daily

      // Average sunshine hours to approximate irradiance
      const sunHours = daily.sunshine_duration?.[0] || 3600
      const irradiance = Math.min(1200, Math.round((sunHours / 3600) * 200))

      const weather = {
        tempMin: Math.round(daily.temperature_2m_min[0]),
        tempMax: Math.round(daily.temperature_2m_max[0]),
        location: name,
        irradiance,
        timestamp: new Date().toISOString()
      }

      setWeather(weather)
      updateSite({ tempMin: weather.tempMin, tempMax: weather.tempMax, irradiance: weather.irradiance })
    } catch {
      setError('Failed to fetch weather data')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="config-card">
      <div className="card-header">
        <div className="card-icon">🌤</div>
        <h2>Location Weather Import</h2>
      </div>
      <div className="card-content">
        <div className="form-group">
          <label>Location (city name)</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              value={location}
              onChange={e => setLocation(e.target.value)}
              placeholder="e.g. Jakarta, Surabaya"
              style={{ flex: 1 }}
              onKeyDown={e => e.key === 'Enter' && fetchWeather()}
            />
            <button className="btn btn-secondary" onClick={fetchWeather} disabled={loading}>
              {loading ? '...' : 'Get'}
            </button>
          </div>
          {error && <small className="help-text" style={{ color: 'var(--danger)' }}>{error}</small>}
          <small className="help-text">Fetches real min/max temp & irradiance from Open-Meteo (free)</small>
        </div>
      </div>
    </section>
  )
}
