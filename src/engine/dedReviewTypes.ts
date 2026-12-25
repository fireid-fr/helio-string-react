export type ReviewStatus = 'pass' | 'fail' | 'check'

export interface ChecklistItem {
  id: string
  text: string
  status: ReviewStatus
  comment: string
  rfpRef?: string
  /** User override status (when reviewer manually changes it) */
  userStatus?: ReviewStatus
  /** Reviewer's personal notes */
  userNote?: string
}

export interface ChecklistCategory {
  id: number
  name: string
  items: ChecklistItem[]
}

export interface ReviewSummary {
  projectName: string
  location: string
  capacityKw: string
  totalItems: number
  passCount: number
  failCount: number
  checkCount: number
  generated: string
}

export interface ReviewSession {
  projectName: string
  updatedAt: string
  items: Record<string, { userStatus?: ReviewStatus; userNote?: string }>
}

// ===== Imported Review Data =====

export interface ImportedCategory {
  id: number
  name: string
  items: ImportedItem[]
}

export interface ImportedItem {
  id: string
  text: string
  status: ReviewStatus
  comment: string
  rfpRef?: string
}

export interface ImportedReviewData {
  projectName: string
  location: string
  capacityKw: string
  generated: string
  categories: ImportedCategory[]
}

export function validateImportedData(data: unknown): { valid: true; data: ImportedReviewData } | { valid: false; error: string } {
  if (!data || typeof data !== 'object') return { valid: false, error: 'Data harus berupa object JSON' }
  const d = data as Record<string, unknown>

  if (typeof d.projectName !== 'string' || !d.projectName.trim()) return { valid: false, error: 'projectName wajib diisi (string)' }
  if (typeof d.location !== 'string') return { valid: false, error: 'location wajib diisi (string)' }
  if (typeof d.capacityKw !== 'string') return { valid: false, error: 'capacityKw wajib diisi (string)' }
  if (typeof d.generated !== 'string') return { valid: false, error: 'generated wajib diisi (string)' }
  if (!Array.isArray(d.categories) || d.categories.length === 0) return { valid: false, error: 'categories minimal 1 kategori' }

  const validStatuses = new Set(['pass', 'fail', 'check'])

  for (const cat of d.categories) {
    if (!cat || typeof cat !== 'object') return { valid: false, error: 'Setiap kategori harus object' }
    if (typeof cat.id !== 'number') return { valid: false, error: `Kategori "${cat.name || '(no name)'}" id harus number` }
    if (typeof cat.name !== 'string' || !cat.name.trim()) return { valid: false, error: `Kategori #${cat.id} name wajib diisi` }
    if (!Array.isArray(cat.items)) return { valid: false, error: `Kategori "${cat.name}" items harus array` }
    if (cat.items.length === 0) return { valid: false, error: `Kategori "${cat.name}" minimal 1 item` }

    for (const item of cat.items) {
      if (!item || typeof item !== 'object') return { valid: false, error: `Item di kategori "${cat.name}" harus object` }
      if (typeof item.id !== 'string' || !item.id.trim()) return { valid: false, error: `Item di kategori "${cat.name}" id wajib diisi` }
      if (typeof item.text !== 'string' || !item.text.trim()) return { valid: false, error: `Item ${item.id} text wajib diisi` }
      if (!validStatuses.has(item.status)) return { valid: false, error: `Item ${item.id} status harus pass/fail/check` }
      if (typeof item.comment !== 'string') return { valid: false, error: `Item ${item.id} comment wajib diisi` }
    }
  }

  return { valid: true, data: d as unknown as ImportedReviewData }
}

const STORAGE_KEY = 'hermes-ded-review-session'
const IMPORT_KEY = 'hermes-ded-review-imported'

function getSessionStorageKey(datasetKey?: string): string {
  return !datasetKey || datasetKey === 'default'
    ? STORAGE_KEY
    : `${STORAGE_KEY}:${datasetKey}`
}

export function loadReviewSession(datasetKey?: string): ReviewSession | null {
  try {
    const raw = localStorage.getItem(getSessionStorageKey(datasetKey))
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function saveReviewSession(session: ReviewSession, datasetKey?: string): void {
  localStorage.setItem(getSessionStorageKey(datasetKey), JSON.stringify(session))
}

export function clearReviewSession(datasetKey?: string): void {
  localStorage.removeItem(getSessionStorageKey(datasetKey))
}

// ===== Imported Data Storage =====

export function saveImportedData(data: ImportedReviewData): void {
  localStorage.setItem(IMPORT_KEY, JSON.stringify(data))
}

export function loadImportedData(): ImportedReviewData | null {
  try {
    const raw = localStorage.getItem(IMPORT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    const validated = validateImportedData(parsed)
    if (!validated.valid) {
      localStorage.removeItem(IMPORT_KEY)
      return null
    }
    return validated.data
  } catch {
    localStorage.removeItem(IMPORT_KEY)
    return null
  }
}

export function clearImportedData(): void {
  localStorage.removeItem(IMPORT_KEY)
}

export function getEffectiveStatus(item: ChecklistItem): ReviewStatus {
  return item.userStatus ?? item.status
}

export function getStatusColor(s: ReviewStatus): string {
  switch (s) {
    case 'pass': return '#2ecc71'
    case 'fail': return '#e74c3c'
    case 'check': return '#f1c40f'
  }
}

export function getStatusLabel(s: ReviewStatus): string {
  switch (s) {
    case 'pass': return 'PASS'
    case 'fail': return 'FAIL'
    case 'check': return 'NEED CHECK'
  }
}

export function getStatusBg(s: ReviewStatus): string {
  switch (s) {
    case 'pass': return 'rgba(46,204,113,0.12)'
    case 'fail': return 'rgba(231,76,60,0.12)'
    case 'check': return 'rgba(241,196,15,0.12)'
  }
}

export function getStatusBorder(s: ReviewStatus): string {
  switch (s) {
    case 'pass': return 'rgba(46,204,113,0.35)'
    case 'fail': return 'rgba(231,76,60,0.35)'
    case 'check': return 'rgba(241,196,15,0.35)'
  }
}

export function nextStatus(s: ReviewStatus): ReviewStatus {
  switch (s) {
    case 'pass': return 'fail'
    case 'fail': return 'check'
    case 'check': return 'pass'
  }
}
