interface SliderControlProps {
  label: string
  value: number
  min: number
  max: number
  onChange: (val: number) => void
  safetyRange: string
}

export default function SliderControl({ label, value, min, max, onChange, safetyRange }: SliderControlProps) {
  const handleStep = (delta: number) => {
    const next = value + delta
    if (next >= min && next <= max) onChange(next)
  }

  return (
    <div className="control-card">
      <div className="control-header">
        <span className="control-title" dangerouslySetInnerHTML={{ __html: label }} />
        <div className="number-bubble">{value}</div>
      </div>
      <div className="slider-container">
        <button className="step-btn" onClick={() => handleStep(-1)}>−</button>
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          onChange={e => onChange(parseInt(e.target.value))}
        />
        <button className="step-btn" onClick={() => handleStep(1)}>+</button>
      </div>
      <div className="ideal-range">
        <span>Safety Limits:</span>
        <span className="range-badge">{safetyRange}</span>
      </div>
    </div>
  )
}
