import { SafetyChecks, CalculationResult } from '../../engine/types'

interface SafetyChecklistProps {
  checks: SafetyChecks
  calc: CalculationResult
}

export default function SafetyChecklist({ checks }: SafetyChecklistProps) {
  const sortedChecks = Object.values(checks).sort((a, b) => {
    const statusVal: Record<string, number> = { fail: 3, warning: 2, pass: 1 }
    return statusVal[b.status] - statusVal[a.status]
  })

  return (
    <div className="checklist-list">
      {sortedChecks.map((c, i) => {
        let statusClass = 'verified'
        let statusIcon = '\u2713'
        if (c.status === 'fail') { statusClass = 'failed'; statusIcon = '\u2717' }
        else if (c.status === 'warning') { statusClass = 'warning'; statusIcon = '\u26A0' }

        return (
          <div key={i} className={`check-item ${statusClass}`}>
            <div className="check-status-icon">{statusIcon}</div>
            <div className="check-details">
              <h4>{c.title}</h4>
              <span className="check-formula" dangerouslySetInnerHTML={{ __html: c.formula }} />
              <p className="check-explanation">{c.detail}</p>
            </div>
            <div className="check-margin">
              <span className="margin-label">Status Details</span>
              <strong className="margin-val">{c.margin}</strong>
            </div>
          </div>
        )
      })}
    </div>
  )
}
