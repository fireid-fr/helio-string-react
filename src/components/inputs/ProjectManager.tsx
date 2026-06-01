import { useState } from 'react'
import { useApp } from '../../hooks/useCalculator'

export default function ProjectManager() {
  const { projects, saveProject, loadProject, selectedProject, recalculate } = useApp()
  const [name, setName] = useState('')
  const [showSaved, setShowSaved] = useState(false)

  const handleSave = () => {
    if (!name.trim()) return
    saveProject(name.trim())
    setName('')
  }

  const handleLoad = (id: string) => {
    loadProject(id)
    setShowSaved(false)
    setTimeout(recalculate, 50)
  }

  return (
    <section className="config-card">
      <div className="card-header">
        <div className="card-icon">💾</div>
        <h2>AI: Project Manager</h2>
      </div>
      <div className="card-content">
        <div className="form-group">
          <label>Save current configuration</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Project name..."
              style={{ flex: 1 }}
              onKeyDown={e => {
                if (e.key === 'Enter') handleSave()
              }}
            />
            <button className="btn btn-secondary" onClick={handleSave} disabled={!name.trim()}>
              Save
            </button>
          </div>
        </div>

        <div style={{ marginTop: 12, borderTop: '1px solid var(--border-color)', paddingTop: 12 }}>
          <button
            className="btn btn-secondary"
            style={{ width: '100%', justifyContent: 'center' }}
            onClick={() => setShowSaved(!showSaved)}
          >
            {showSaved ? 'Hide Saved Projects' : `Show Saved Projects (${projects.length})`}
          </button>
        </div>

        {showSaved && projects.length > 0 && (
          <div style={{ marginTop: 12, maxHeight: 280, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {projects.map(p => (
              <div
                key={p.id}
                onClick={() => handleLoad(p.id)}
                style={{
                  padding: '10px 14px',
                  background: selectedProject === p.id ? 'rgba(245,158,11,0.1)' : 'rgba(255,255,255,0.02)',
                  border: `1px solid ${selectedProject === p.id ? 'var(--accent-solar-glow)' : 'var(--border-color)'}`,
                  borderRadius: 'var(--border-radius-sm)',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  transition: 'all var(--transition-fast)'
                }}
              >
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{p.name}</div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                    {new Date(p.date).toLocaleDateString()} - {p.config.module.name} × {p.config.inverter.name}
                  </div>
                </div>
                <div style={{ fontSize: 11, color: 'var(--accent-cyan)', fontWeight: 700 }}>
                  Ns {Math.max(...p.config.string.mpptNs)} · {p.config.string.mpptStrings.reduce((a,b)=>a+b,0)} strings · {p.config.string.mpptNs.length} MPPT
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
