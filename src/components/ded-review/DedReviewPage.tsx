import { useState, useMemo, useCallback, useRef } from 'react'
import * as XLSX from 'xlsx'
import '../../styles/ded-review.css'
import { dedReviewCategories, dedReviewSummary } from '../../presets/dedReviewData'
import {
  ReviewStatus, getStatusColor, getStatusLabel, getStatusBg, getStatusBorder,
  getEffectiveStatus, nextStatus,
  loadReviewSession, saveReviewSession, clearReviewSession,
  loadImportedData, saveImportedData, clearImportedData, validateImportedData,
  ImportedReviewData,
  ReviewSession,
} from '../../engine/dedReviewTypes'

export default function DedReviewPage() {
  const [expandedCats, setExpandedCats] = useState<Set<number>>(new Set([1, 2, 3, 4, 32]))
  const [filter, setFilter] = useState<ReviewStatus | 'all'>('all')
  const [search, setSearch] = useState('')
  const [importedData, setImportedData] = useState<ImportedReviewData | null>(() => loadImportedData())
  const activeDatasetKey = importedData ? `import:${importedData.projectName}` : 'default'
  const [session, setSession] = useState<ReviewSession | null>(() => loadReviewSession(activeDatasetKey))
  const [editingNote, setEditingNote] = useState<string | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const noteRefs = useRef<Record<string, HTMLTextAreaElement | null>>({})
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Project info from imported data or default
  const projectInfo = useMemo(() => ({
    name: importedData?.projectName ?? session?.projectName ?? dedReviewSummary.projectName,
    location: importedData?.location ?? dedReviewSummary.location,
    capacity: importedData?.capacityKw ?? dedReviewSummary.capacityKw,
    generated: importedData?.generated ?? dedReviewSummary.generated,
  }), [importedData, session])

  // Determine base categories — imported or default
  const baseCategories = useMemo(() => {
    if (importedData) {
      return importedData.categories.map(cat => ({
        id: cat.id,
        name: cat.name,
        items: cat.items.map((item) => ({
          id: item.id,
          text: item.text,
          status: item.status,
          comment: item.comment,
          rfpRef: item.rfpRef,
        })),
      }))
    }
    return dedReviewCategories
  }, [importedData])

  // Merge session data into categories
  const categoriesWithSession = useMemo(() => {
    return baseCategories.map(cat => ({
      ...cat,
      items: cat.items.map(item => {
        if (!session) return item as import('../../engine/dedReviewTypes').ChecklistItem
        const override = session.items[item.id]
        if (!override) return item as import('../../engine/dedReviewTypes').ChecklistItem
        return {
          ...item,
          userStatus: override.userStatus,
          userNote: override.userNote,
        } as import('../../engine/dedReviewTypes').ChecklistItem
      }),
    }))
  }, [baseCategories, session])

  // Save session when items change
  const updateSession = useCallback((itemId: string, updates: { userStatus?: ReviewStatus; userNote?: string }) => {
    setSession(prev => {
      const now = new Date().toISOString().split('T')[0]
      const current = prev ?? {
        projectName: projectInfo.name,
        updatedAt: now,
        items: {},
      }
      const newItems = { ...current.items }
      const existing = newItems[itemId] ?? {}
      const merged = { ...existing, ...updates }
      // Clean up empty
      if (!merged.userStatus && !merged.userNote) {
        delete newItems[itemId]
      } else {
        newItems[itemId] = merged
      }
      const next = { ...current, projectName: projectInfo.name, items: newItems, updatedAt: now }
      saveReviewSession(next, activeDatasetKey)
      return next
    })
  }, [activeDatasetKey, projectInfo.name])

  const toggleStatus = useCallback((itemId: string, currentStatus: ReviewStatus, userStatus?: ReviewStatus) => {
    const effective = userStatus ?? currentStatus
    const next = nextStatus(effective)
    updateSession(itemId, { userStatus: next })
  }, [updateSession])

  const updateNote = useCallback((itemId: string, note: string) => {
    updateSession(itemId, { userNote: note || undefined })
  }, [updateSession])

  const resetAll = useCallback(() => {
    clearReviewSession(activeDatasetKey)
    setSession(null)
  }, [activeDatasetKey])

  const handleImportJSON = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? ''))
        const check = validateImportedData(parsed)
        if (!check.valid) {
          setImportError(check.error)
          return
        }
        saveImportedData(check.data)
        setImportedData(check.data)
        setSession(loadReviewSession(`import:${check.data.projectName}`))
        setEditingNote(null)
        setExpandedCats(new Set(check.data.categories.map(c => c.id)))
        setImportError(null)
      } catch {
        setImportError('File JSON tidak valid atau gagal dibaca')
      }
    }
    reader.readAsText(file)
  }, [])

  const handleRestoreDefaultDataset = useCallback(() => {
    clearImportedData()
    setImportedData(null)
    setSession(loadReviewSession('default'))
    setEditingNote(null)
    setImportError(null)
    setExpandedCats(new Set([1, 2, 3, 4, 32]))
  }, [])

  const exportXLSX = useCallback(() => {
    const prjName = importedData?.projectName ?? session?.projectName ?? dedReviewSummary.projectName
    const prjLoc = importedData?.location ?? dedReviewSummary.location
    const prjGen = importedData?.generated ?? dedReviewSummary.generated
    // Build header rows
    const header = [
      ['DED QC CHECKLIST REVIEW', '', '', '', ''],
      [`Project: ${prjName}`, '', '', '', ''],
      [`Location: ${prjLoc}`, '', '', '', ''],
      [`Generated: ${prjGen} · RFP v3.3`, '', '', '', ''],
      [], // empty row
      ['Category', 'Item ID', 'Item Description', 'Status', 'Reviewer Notes'],
    ]

    const rows: string[][] = []
    categoriesWithSession.forEach(cat => {
      cat.items.forEach(item => {
        const effective = getEffectiveStatus(item)
        rows.push([
          `${cat.id}. ${cat.name}`,
          item.id,
          item.text,
          getStatusLabel(effective),
          item.userNote ?? '',
        ])
      })
    })

    const ws = XLSX.utils.aoa_to_sheet([...header, ...rows])

    // Column widths
    ws['!cols'] = [
      { wch: 30 },  // Category
      { wch: 10 },  // Item ID
      { wch: 60 },  // Description
      { wch: 14 },  // Status
      { wch: 40 },  // Notes
    ]

    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'DED Review')
    const safeName = prjName.replace(/[^a-zA-Z0-9]/g, '-')
    XLSX.writeFile(wb, `DED-Review-${safeName}.xlsx`)
  }, [session, categoriesWithSession, importedData])

  const exportJSON = useCallback(() => {
    const allCat = categoriesWithSession
    const prjName = importedData?.projectName ?? session?.projectName ?? dedReviewSummary.projectName
    const prjLoc = importedData?.location ?? dedReviewSummary.location
    const prjGen = importedData?.generated ?? dedReviewSummary.generated
    const data = {
      project: prjName,
      location: prjLoc,
      capacity: importedData?.capacityKw ?? dedReviewSummary.capacityKw,
      generated: prjGen,
      updated: session?.updatedAt ?? prjGen,
      summary: {
        total: allCat.reduce((s, c) => s + c.items.length, 0),
        pass: allCat.reduce((s, c) => s + c.items.filter(i => getEffectiveStatus(i) === 'pass').length, 0),
        fail: allCat.reduce((s, c) => s + c.items.filter(i => getEffectiveStatus(i) === 'fail').length, 0),
        check: allCat.reduce((s, c) => s + c.items.filter(i => getEffectiveStatus(i) === 'check').length, 0),
      },
      categories: allCat.map(c => ({
        id: c.id,
        name: c.name,
        items: c.items.map(i => ({
          id: i.id,
          text: i.text,
          status: getEffectiveStatus(i),
          originalStatus: i.status,
          comment: i.comment,
          rfpRef: i.rfpRef,
          userNote: i.userNote,
        })),
      })),
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ded-review-${prjName.replace(/[^a-zA-Z0-9]/g, '-')}.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [session, categoriesWithSession, importedData])

  // Filter & search
  const filteredCategories = useMemo(() => {
    return categoriesWithSession.map(cat => {
      let items = cat.items
      if (filter !== 'all') items = items.filter(i => getEffectiveStatus(i) === filter)
      if (search) {
        const q = search.toLowerCase()
        items = items.filter(i =>
          i.text.toLowerCase().includes(q) ||
          i.comment.toLowerCase().includes(q) ||
          (i.userNote ?? '').toLowerCase().includes(q)
        )
      }
      return { ...cat, items }
    }).filter(cat => cat.items.length > 0)
  }, [filter, search, categoriesWithSession])

  // Real-time stats
  const stats = useMemo(() => {
    const all = categoriesWithSession.reduce((s, c) => s + c.items.length, 0)
    const pass = categoriesWithSession.reduce((s, c) => s + c.items.filter(i => getEffectiveStatus(i) === 'pass').length, 0)
    const fail = categoriesWithSession.reduce((s, c) => s + c.items.filter(i => getEffectiveStatus(i) === 'fail').length, 0)
    const check = categoriesWithSession.reduce((s, c) => s + c.items.filter(i => getEffectiveStatus(i) === 'check').length, 0)
    return { all, pass, fail, check }
  }, [categoriesWithSession])

  // Has user made any changes?
  const hasChanges = session !== null && Object.keys(session.items).length > 0

  const expandAll = () => setExpandedCats(new Set(categoriesWithSession.map(c => c.id)))
  const collapseAll = () => setExpandedCats(new Set())

  return (
    <div className="ded-review-page">
      <header className="ded-review-header">
        <div className="ded-header-left">
          <div className="ded-breadcrumb">Xurya DED Review Tool</div>
          <h1>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 11l3 3L22 4" />
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>
            DED QC Checklist Review
          </h1>
          <p className="ded-project-info">
            <span className="ded-project-name">{projectInfo.name}</span>
            {' · '}{projectInfo.location}
            {' · '}{projectInfo.capacity} kWp
            {hasChanges && <span className="ded-dirty-badge">● Modified</span>}
          </p>
        </div>
        <div className="ded-header-actions">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            style={{ display: 'none' }}
            onChange={handleImportJSON}
          />
          <button
            type="button"
            className="ded-action-btn"
            onClick={() => fileInputRef.current?.click()}
            title="Import custom DED checklist JSON"
          >
            📥 Import JSON
          </button>
          {importedData && (
            <button
              type="button"
              className="ded-action-btn"
              onClick={handleRestoreDefaultDataset}
              title="Restore built-in Xurya DED checklist"
            >
              ↺ Default Dataset
            </button>
          )}
          {hasChanges && (
            <button className="ded-action-btn ded-action-danger" onClick={resetAll} title="Reset all reviewer changes">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
              Reset
            </button>
          )}
        </div>
      </header>

      {importError && (
        <div
          role="alert"
          style={{
            margin: '0 32px 12px',
            padding: '10px 14px',
            borderRadius: 8,
            background: 'rgba(231, 76, 60, 0.12)',
            border: '1px solid rgba(231, 76, 60, 0.35)',
            color: '#f87171',
            fontSize: 13,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>⚠ Import gagal: {importError}</span>
          <button
            type="button"
            onClick={() => setImportError(null)}
            style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: 13 }}
          >
            ✕
          </button>
        </div>
      )}


      {/* Summary Dashboard */}
      <section className="ded-summary-bar">
        <div className="ded-summary-card" style={{ borderLeft: '4px solid #3498db' }}>
          <span className="ded-summary-value">{stats.all}</span>
          <span className="ded-summary-label">Total Items</span>
        </div>
        <div className="ded-summary-card" style={{ borderLeft: '4px solid #2ecc71' }}>
          <span className="ded-summary-value" style={{ color: '#2ecc71' }}>{stats.pass}</span>
          <span className="ded-summary-label">{stats.all > 0 ? (stats.pass / stats.all * 100).toFixed(0) : 0}% PASS</span>
        </div>
        <div className="ded-summary-card" style={{ borderLeft: '4px solid #e74c3c' }}>
          <span className="ded-summary-value" style={{ color: '#e74c3c' }}>{stats.fail}</span>
          <span className="ded-summary-label">{stats.all > 0 ? (stats.fail / stats.all * 100).toFixed(0) : 0}% FAIL</span>
        </div>
        <div className="ded-summary-card" style={{ borderLeft: '4px solid #f1c40f' }}>
          <span className="ded-summary-value" style={{ color: '#f1c40f' }}>{stats.check}</span>
          <span className="ded-summary-label">{stats.all > 0 ? (stats.check / stats.all * 100).toFixed(0) : 0}% Need Check</span>
        </div>
        <div className="ded-summary-date">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          <span>{projectInfo.generated}</span>
          <span className="ded-ref-badge" title="Berdasarkan RFP v3.3">RFP v3.3</span>
        </div>
      </section>

      {/* Progress Bar */}
      <section className="ded-progress-section">
        <div className="ded-progress-bar">
          <div className="ded-progress-segment" style={{ width: `${stats.all > 0 ? stats.pass / stats.all * 100 : 0}%`, background: '#2ecc71' }} title={`PASS: ${stats.pass}`} />
          <div className="ded-progress-segment" style={{ width: `${stats.all > 0 ? stats.fail / stats.all * 100 : 0}%`, background: '#e74c3c' }} title={`FAIL: ${stats.fail}`} />
          <div className="ded-progress-segment" style={{ width: `${stats.all > 0 ? stats.check / stats.all * 100 : 0}%`, background: '#f1c40f' }} title={`NEED CHECK: ${stats.check}`} />
        </div>
        <div className="ded-progress-labels">
          <span><span className="ded-dot" style={{ background: '#2ecc71' }} /> PASS {stats.pass}</span>
          <span><span className="ded-dot" style={{ background: '#e74c3c' }} /> FAIL {stats.fail}</span>
          <span><span className="ded-dot" style={{ background: '#f1c40f' }} /> NEED CHECK {stats.check}</span>
          <span className="ded-approval-rate">Approval Rate: <strong>{stats.all > 0 ? (stats.pass / stats.all * 100).toFixed(1) : 0}%</strong></span>
        </div>
      </section>

      {/* Controls */}
      <section className="ded-controls">
        <div className="ded-controls-row">
          <div className="ded-filter-group">
            <button className={`ded-filter-btn ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>All</button>
            <button className={`ded-filter-btn pass ${filter === 'pass' ? 'active' : ''}`} onClick={() => setFilter('pass')}>PASS</button>
            <button className={`ded-filter-btn fail ${filter === 'fail' ? 'active' : ''}`} onClick={() => setFilter('fail')}>FAIL</button>
            <button className={`ded-filter-btn check ${filter === 'check' ? 'active' : ''}`} onClick={() => setFilter('check')}>Need Check</button>
          </div>
          <div className="ded-search-group">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input
              type="text"
              className="ded-search-input"
              placeholder="Cari item checklist..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="ded-controls-row">
          <div className="ded-action-group">
            <button className="ded-action-btn" onClick={expandAll}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>
              Expand All
            </button>
            <button className="ded-action-btn" onClick={collapseAll}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="18 15 12 9 6 15"/></svg>
              Collapse All
            </button>
            <button className="ded-action-btn" onClick={exportJSON}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              Export JSON
            </button>
            <button className="ded-action-btn" onClick={exportXLSX}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
              Export XLSX
            </button>
          </div>
          <div className="ded-count-info">
            {filteredCategories.reduce((s, c) => s + c.items.length, 0)} items shown
          </div>
        </div>
      </section>

      {/* Category Cards */}
      <section className="ded-categories">
        {filteredCategories.map(cat => {
          const passCount = cat.items.filter(i => getEffectiveStatus(i) === 'pass').length
          const failCount = cat.items.filter(i => getEffectiveStatus(i) === 'fail').length
          const checkCount = cat.items.filter(i => getEffectiveStatus(i) === 'check').length
          const isExpanded = expandedCats.has(cat.id)

          return (
            <div key={cat.id} className={`ded-category-card ${isExpanded ? 'expanded' : ''}`}>
              <button className="ded-category-header" onClick={() => toggleCat(cat.id)}>
                <div className="ded-category-left">
                  <svg
                    className="ded-cat-chevron"
                    width="16" height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    style={{ transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}
                  >
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                  <span className="ded-category-id">#{cat.id < 10 ? '0' + cat.id : cat.id}</span>
                  <span className="ded-category-name">{cat.name}</span>
                </div>
                <div className="ded-category-stats">
                  {passCount > 0 && <span className="ded-stat-badge pass">{passCount}</span>}
                  {failCount > 0 && <span className="ded-stat-badge fail">{failCount}</span>}
                  {checkCount > 0 && <span className="ded-stat-badge check">{checkCount}</span>}
                </div>
              </button>

              {isExpanded && (
                <div className="ded-category-items">
                  {cat.items.map(item => {
                    const effective = getEffectiveStatus(item)
                    const isModified = item.userStatus !== undefined
                    const statusColor = getStatusColor(effective)
                    const statusLabel = getStatusLabel(effective)
                    const statusBg = getStatusBg(effective)
                    const statusBorder = getStatusBorder(effective)
                    const isEditingNote = editingNote === item.id

                    return (
                      <div key={item.id} className={`ded-checklist-item ${isModified ? 'modified' : ''}`} style={{ borderLeftColor: statusColor }}>
                        <div className="ded-item-header">
                          <span className="ded-item-id">{item.id}</span>
                          <button
                            className={`ded-status-badge ${isModified ? 'ded-status-clickable' : ''}`}
                            style={{
                              background: statusBg,
                              border: `1px solid ${statusBorder}`,
                              color: statusColor,
                              cursor: 'pointer',
                            }}
                            onClick={(e) => {
                              e.stopPropagation()
                              toggleStatus(item.id, item.status, item.userStatus)
                            }}
                            title="Click to change: PASS → FAIL → NEED CHECK → PASS"
                          >
                            {statusLabel}
                            {isModified && <span className="ded-modified-dot">●</span>}
                          </button>
                        </div>
                        <p className="ded-item-text">{item.text}</p>
                        <div className="ded-item-meta">
                          <span className="ded-item-comment" title={item.comment}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                            {item.comment.length > 80 ? item.comment.slice(0, 80) + '...' : item.comment}
                          </span>
                          {item.rfpRef && (
                            <span className="ded-item-rfp">
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                              {item.rfpRef}
                            </span>
                          )}
                          {/* Note toggle */}
                          <button
                            className="ded-note-toggle"
                            onClick={(e) => {
                              e.stopPropagation()
                              setEditingNote(isEditingNote ? null : item.id)
                              setTimeout(() => noteRefs.current[item.id]?.focus(), 50)
                            }}
                            title={item.userNote ? 'Edit note' : 'Add reviewer note'}
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                            {item.userNote ? 'Edit Note' : 'Add Note'}
                          </button>
                        </div>
                        {/* Note textarea */}
                        {isEditingNote && (
                          <div className="ded-note-area">
                            <textarea
                              ref={el => { noteRefs.current[item.id] = el }}
                              className="ded-note-input"
                              placeholder="Add your review note here..."
                              defaultValue={item.userNote ?? ''}
                              onBlur={e => updateNote(item.id, e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Escape') {
                                  setEditingNote(null)
                                }
                              }}
                              rows={2}
                            />
                            <div className="ded-note-actions">
                              <span className="ded-note-hint">Press Escape to close</span>
                              {item.userNote && (
                                <button className="ded-note-clear" onClick={() => { updateNote(item.id, ''); setEditingNote(null) }}>Clear</button>
                              )}
                              <button className="ded-note-done" onClick={() => setEditingNote(null)}>Done</button>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </section>

      {/* Footer */}
      <footer className="ded-review-footer">
        <p>Xurya DED QC Checklist Review Tool · RFP v3.3</p>
        <p className="ded-footer-note">
          <span className="ded-dot" style={{ background: '#2ecc71' }} /> PASS: Terverifikasi dari teks drawing
          <span className="ded-dot" style={{ background: '#e74c3c', marginLeft: 16 }} /> FAIL: Dokumen tidak ada
          <span className="ded-dot" style={{ background: '#f1c40f', marginLeft: 16 }} /> NEED CHECK: Perlu verifikasi visual/konfirmasi
          <span style={{ marginLeft: 16, opacity: 0.5 }}>· Click badge to cycle status · Click "Add Note" for notes</span>
        </p>
      </footer>
    </div>
  )

  function toggleCat(id: number) {
    setExpandedCats(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
}
