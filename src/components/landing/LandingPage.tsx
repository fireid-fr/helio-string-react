import { useState, useEffect } from 'react'
import '../../styles/landing.css'

interface ToolCard {
  id: string
  icon: string
  title: string
  subtitle: string
  description: string
  features: string[]
  ctaLabel: string
  color: string           // accent color for hover glow
  gradient: string        // card gradient
}

const TOOLS: ToolCard[] = [
  {
    id: 'string-calc',
    icon: '☀️',
    title: 'PV String Configurator',
    subtitle: 'Perhitungan String Lengkap',
    description: 'Konfigurasi PV string end-to-end — modul, inverter, suhu, kabel, MPPT assignment, IV curve, dan safety check. Tool utama untuk desain PV array.',
    features: ['Module & Inverter selector', 'MPPT String Assignment', 'I-V Curve visual', 'Safety checklist', 'PDF Export'],
    ctaLabel: 'Open String Configurator',
    color: '#f97316',
    gradient: 'linear-gradient(135deg, #f97316 0%, #eab308 100%)',
  },
  {
    id: 'cable-breaker',
    icon: '⚡',
    title: 'Cable & Breaker Sizing',
    subtitle: 'Kabel AC/DC, MCB, MCCB, gPV & Trafo',
    description: 'Sizing kabel AC (LV/MV) & DC PV (1000V/1500V, Cu/Al), proteksi IEC 60947-2 & gPV IEC 60269-6, serta trafo SPLN. Lengkap dengan voltage drop, derating, dan ekspor PDF/XLSX.',
    features: ['AC LV/MV & DC PV 1000V/1500V', 'Voltage drop & multi-core auto', 'MCB/MCCB/gPV Fuse & Trafo', 'Derating suhu & instalasi', 'PDF & Excel Export'],
    ctaLabel: 'Open Cable & Breaker',
    color: '#3b82f6',
    gradient: 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)',
  },
  {
    id: 'cable-tray',
    icon: '📐',
    title: 'Cable Tray Sizing',
    subtitle: 'Perbandingan Luasan Kabel vs Tray',
    description: 'Kalkulator fill ratio cable tray dengan katalog lengkap kabel Solar PV (4/6/10 mm² EN 50618), NYY, N2XY, NYFGbY, FRC, kontrol & data serta semua ukuran tray standar.',
    features: ['Fill ratio π/4·D² & D²', 'Katalog kabel PV, Power & Data', 'Perforated, Ladder, Wiremesh, Duct', 'Visualisasi penampang SVG', 'Rekomendasi tray otomatis & CSV'],
    ctaLabel: 'Open Cable Tray',
    color: '#f59e0b',
    gradient: 'linear-gradient(135deg, #f59e0b 0%, #06b6d4 100%)',
  },
  {
    id: 'pfc',
    icon: '🔋',
    title: 'Power Factor Correction',
    subtitle: 'Perbaikan Faktor Daya Kapasitor Bank',
    description: 'Menghitung kebutuhan kapasitor bank untuk koreksi faktor daya berdasarkan IEEE 1036 & IEC 60871-1. Analisis power triangle dan current reduction.',
    features: ['PFC kVAR calculation', 'Power Triangle analysis', 'Standard bank sizing', 'Current reduction', 'IEC/IEEE compliant'],
    ctaLabel: 'Open PFC Calculator',
    color: '#8b5cf6',
    gradient: 'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
  },
  {
    id: 'string-sizing',
    icon: '⚙️',
    title: 'String Sizing Quick Check',
    subtitle: 'Cek Cepat Range Ns Valid',
    description: 'Quick calculator untuk validasi jumlah modul per string (Ns) berdasarkan modul, inverter, dan suhu ekstrem. Hasil instan tanpa konfigurasi panjang.',
    features: ['Module-inverter matching', 'Temperature compensation', 'Valid Ns range', 'Ns options table', 'Instant results'],
    ctaLabel: 'Open Quick Check',
    color: '#14b8a6',
    gradient: 'linear-gradient(135deg, #14b8a6 0%, #06b6d4 100%)',
  },
  {
    id: 'ded-review',
    icon: '📋',
    title: 'DED QC Review',
    subtitle: 'Xurya — FORM_ENG_DED QC Checklist V.3.5',
    description: 'Review DED drawing terhadap RFP Xurya v3.3 dengan 406 checklist items (35 kategori). Mendukung status interaktif, catatan reviewer, serta JSON & XLSX import/export.',
    features: ['406 checklist items (35 categories)', 'RFP v3.3 reference', 'Interactive status & reviewer notes', 'Category filtering & search', 'JSON & XLSX import/export'],
    ctaLabel: 'Open DED Review',
    color: '#2ecc71',
    gradient: 'linear-gradient(135deg, #2ecc71 0%, #3498db 100%)',
  },
  {
    id: 'pdc-verify',
    icon: '🔌',
    title: 'PDC Verification',
    subtitle: 'Verifikasi Performa DC String',
    description: 'Verifikasi PDC (DC Power) di lapangan berdasarkan formula PDC Base. Hitung Adjusted PDC dari iradians & suhu, bandingkan dengan PDC terukur untuk validasi performa string saat commissioning.',
    features: ['Module STC reference', 'Formula Tc = a+bG+cG²+Ta', 'Adjusted PDC calculation', '% diff analysis', 'Per-MPPT & total summary'],
    ctaLabel: 'Open PDC Verify',
    color: '#06b6d4',
    gradient: 'linear-gradient(135deg, #06b6d4 0%, #8b5cf6 100%)',
  },
  {
    id: 'annual-yield',
    icon: '📊',
    title: 'Annual PV Yield (Solargis)',
    subtitle: 'Estimasi P50, P75, P90 — Input kWp, GHI, PR & Degradasi',
    description: 'Kalkulator estimasi cepat produksi energi tahunan (kWh/tahun) berbasis GHI Solargis dengan input kWp, GHI, PR, dan degradasi tahunan. Ketidakpastian RSS P50/P75/P90 dikunci standar Solargis.',
    features: ['Input fokus: kWp, GHI, PR & Degradasi', 'Ketidakpastian RSS P50/P75/P90 standar Solargis', 'Proyeksi degradasi 25 tahun + grafik', 'Perbandingan multi-lokasi interaktif', 'Export Excel (.xlsx) 3 sheet'],
    ctaLabel: 'Open Annual Yield',
    color: '#10b981',
    gradient: 'linear-gradient(135deg, #10b981 0%, #06b6d4 100%)',
  },
]

/* ──────────────────── Particle / star bg effect ──────────────────── */
function Stars() {
  useEffect(() => {
    const canvas = document.getElementById('stars-canvas') as HTMLCanvasElement
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight }
    resize(); window.addEventListener('resize', resize)

    const stars = Array.from({ length: 120 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 1.5 + 0.3,
      a: Math.random() * 0.8 + 0.2,
      s: Math.random() * 0.3 + 0.05,
    }))

    let frame: number
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      for (const st of stars) {
        st.a += Math.sin(st.s * Date.now() / 1000 + st.x) * 0.003
        st.a = Math.max(0.1, Math.min(1, st.a))
        ctx.beginPath()
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255, 255, 255, ${st.a})`
        ctx.fill()
      }
      frame = requestAnimationFrame(draw)
    }
    draw()
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', resize) }
  }, [])
  return <canvas id="stars-canvas" className="landing-stars" />
}

/* ──────────────────── Main Landing Component ──────────────────── */
export default function LandingPage({ onNavigate }: { onNavigate: (id: string) => void }) {
  const [hovered, setHovered] = useState<string | null>(null)

  return (
    <div className="landing-page">
      <Stars />

      {/* ───── Hero ───── */}
      <section className="landing-hero">
        <div className="landing-hero-badge">
          <span className="landing-hero-dot" />
          PV Engineering Suite v2.0
        </div>
        <h1 className="landing-hero-title">
          <span className="landing-hero-title-main">HelioString</span>
          <span className="landing-hero-title-sub">Solar PV Design Toolkit</span>
        </h1>
        <p className="landing-hero-desc">
          Seperangkat alat desain PV yang saling terintegrasi — dari konfigurasi string,
          sizing kabel dan breaker, koreksi faktor daya, hingga quick check string sizing.
          Dibangun khusus untuk workflow PV engineer di Indonesia dengan standar PUIL, IEC, dan IEEE.
        </p>
      </section>

      {/* ───── Tools Grid ───── */}
      <section className="landing-tools-section">
        <h2 className="landing-section-title">Explore Tools</h2>
        <div className="landing-tools-grid">
          {TOOLS.map(tool => (
            <div
              key={tool.id}
              className={`landing-card ${hovered === tool.id ? 'landing-card-hovered' : ''}`}
              onMouseEnter={() => setHovered(tool.id)}
              onMouseLeave={() => setHovered(null)}
              style={{
                ['--card-accent' as string]: tool.color,
                ['--card-gradient' as string]: tool.gradient,
              }}
            >
              {/* Glow overlay */}
              <div className="landing-card-glow" style={{ background: tool.color }} />

              {/* Header */}
              <div className="landing-card-header">
                <div className="landing-card-icon-wrap" style={{ background: tool.gradient }}>
                  <span className="landing-card-icon">{tool.icon}</span>
                </div>
                <div className="landing-card-titles">
                  <h3 className="landing-card-title">{tool.title}</h3>
                  <span className="landing-card-subtitle">{tool.subtitle}</span>
                </div>
              </div>

              {/* Description */}
              <p className="landing-card-desc">{tool.description}</p>

              {/* Features */}
              <ul className="landing-card-features">
                {tool.features.map((f, i) => (
                  <li key={i} className="landing-card-feature">
                    <svg viewBox="0 0 20 20" fill="currentColor" width="12" height="12" className="landing-check-icon">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    {f}
                  </li>
                ))}
              </ul>

              {/* Button */}
              <button
                className="landing-card-btn"
                onClick={() => onNavigate(tool.id)}
                style={{
                  '--btn-accent': tool.color,
                  '--btn-gradient': tool.gradient,
                } as React.CSSProperties}
              >
                {tool.ctaLabel}
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* ───── Footer ───── */}
      <footer className="landing-footer">
        <p>HelioString — PV Engineering Suite</p>
        <p className="landing-footer-standards">PUIL 2011 · IEC 60269 · IEC 60947 · IEEE 1036 · IEC 60871</p>
      </footer>
    </div>
  )
}
