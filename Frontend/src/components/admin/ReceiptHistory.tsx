import { useEffect, useMemo, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import jsPDF from 'jspdf'
import { QRCodeSVG } from 'qrcode.react'
import { loadReceiptHistory, queueDeleteReceipt } from '../../services/receiptSync'
import type { ReceiptRecord } from '../../services/offlineReceipts'

const money = (value: number) =>
  Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

const dateLabel = (value: string) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('en-IN')
}

const safeText = (value: unknown, fallback = '-') =>
  value === null || value === undefined || String(value).trim() === ''
    ? fallback
    : String(value)

// Normalize UUID formatting so verification links always use the canonical ID.
const formatReceiptId = (id: string) => {
  const hex = String(id).replace(/-/g, '').toLowerCase()

  if (!/^[0-9a-f]{32}$/.test(hex)) return id

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-')
}

// Turn the QR code into a PNG that jsPDF can embed.
const qrPng = (value: string) =>
  new Promise<string>((resolve, reject) => {
    const svg = renderToStaticMarkup(
      <QRCodeSVG xmlns="http://www.w3.org/2000/svg" value={value} size={400} level="M" />,
    )
    const image = new Image()
    image.onload = () => {
      // White border around the code helps scanners
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 440
      const context = canvas.getContext('2d')
      if (!context) return reject(new Error('Canvas is not available'))
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, 440, 440)
      context.drawImage(image, 20, 20, 400, 400)
      resolve(canvas.toDataURL('image/png'))
    }
    image.onerror = () => reject(new Error('QR code could not be drawn'))
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })

const fieldClass =
  'mt-1 w-full min-w-0 h-11 rounded-lg border border-[#2a2a2a] bg-[#0f0f0f] px-3 text-base md:text-sm text-[#f0ece4] outline-none focus:border-amber-400'
const buttonClass =
  'h-11 rounded-xl text-sm font-medium transition-transform active:scale-95 disabled:opacity-50'

export default function ReceiptHistory() {
  const [rows, setRows] = useState<ReceiptRecord[]>([])
  const [query, setQuery] = useState('')
  const [syncState, setSyncState] = useState('all')
  const [receiptStatus, setReceiptStatus] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [minAmount, setMinAmount] = useState('')
  const [maxAmount, setMaxAmount] = useState('')
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [actionId, setActionId] = useState<string | null>(null)
  // Layout only: whether the filter panel is open
  const [showFilters, setShowFilters] = useState(false)

  const refresh = async () => {
    setBusy(true)
    setError('')
    try {
      setRows(await loadReceiptHistory())
    } catch (err) {
      console.error('Unable to load receipt history:', err)
      setError('Unable to load receipt history. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    void refresh()
    const timer = window.setInterval(() => void refresh(), 15000)
    return () => window.clearInterval(timer)
  }, [])

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    const min = minAmount.trim() === '' ? null : Number(minAmount)
    const max = maxAmount.trim() === '' ? null : Number(maxAmount)

    return rows
      .filter((receipt) => {
        const searchable = [
          receipt.invoice_no,
          receipt.id,
          receipt.customer_name,
          receipt.customer_phone,
          receipt.business_name,
        ]
          .map((value) => String(value ?? '').toLocaleLowerCase())

        const matchesQuery =
          !normalizedQuery || searchable.some((value) => value.includes(normalizedQuery))

        const receiptDate = new Date(receipt.receipt_date)
        const validDate = !Number.isNaN(receiptDate.getTime())
        const day = validDate
          ? `${receiptDate.getFullYear()}-${String(receiptDate.getMonth() + 1).padStart(2, '0')}-${String(receiptDate.getDate()).padStart(2, '0')}`
          : ''

        const matchesFrom = !from || (validDate && day >= from)
        const matchesTo = !to || (validDate && day <= to)
        const amount = Number(receipt.total_amount) || 0
        const matchesMin = min === null || (!Number.isNaN(min) && amount >= min)
        const matchesMax = max === null || (!Number.isNaN(max) && amount <= max)

        return (
          matchesQuery &&
          (syncState === 'all' || receipt.sync_state === syncState) &&
          (receiptStatus === 'all' || receipt.receipt_status === receiptStatus) &&
          matchesFrom &&
          matchesTo &&
          matchesMin &&
          matchesMax
        )
      })
      .sort(
        (a, b) =>
          new Date(b.receipt_date).getTime() - new Date(a.receipt_date).getTime(),
      )
  }, [rows, query, syncState, receiptStatus, from, to, minAmount, maxAmount])

  const clearFilters = () => {
    setQuery('')
    setSyncState('all')
    setReceiptStatus('all')
    setFrom('')
    setTo('')
    setMinAmount('')
    setMaxAmount('')
  }

  const download = async (receipt: ReceiptRecord) => {
    // Recreate the same 80mm thermal receipt layout used by the Invoice page.
    const pageWidth = 80
    const left = 5
    const right = 75
    const contentWidth = right - left
    const items = receipt.items || []
    const pageHeight = Math.max(150, 155 + items.length * 13)
    const pdf = new jsPDF({ unit: 'mm', format: [pageWidth, pageHeight], compress: true })
    let y = 8

    const center = (text: string, size = 10, bold = false) => {
      pdf.setFont('courier', bold ? 'bold' : 'normal')
      pdf.setFontSize(size)
      const lines = pdf.splitTextToSize(text, contentWidth)
      lines.forEach((line: string) => {
        pdf.text(line, pageWidth / 2, y, { align: 'center' })
        y += size * 0.42
      })
    }

    const line = () => {
      pdf.setDrawColor(160, 160, 160)
      pdf.setLineDashPattern([1, 1], 0)
      pdf.line(left, y, right, y)
      pdf.setLineDashPattern([], 0)
      y += 4
    }

    const row = (label: string, value: string) => {
      pdf.setFont('courier', 'normal')
      pdf.setFontSize(8.5)
      pdf.text(label, left, y)
      pdf.text(value, right, y, { align: 'right' })
      y += 4.5
    }

    center(safeText(receipt.business_name, 'Business Name'), 11, true)
    if (receipt.sub_unit) center(receipt.sub_unit, 8)
    if (receipt.owner_name) center(receipt.owner_name, 8)
    if (receipt.gstin) center(`GSTIN: ${receipt.gstin}`, 7.5)
    if (receipt.business_contact) center(`Contact: ${receipt.business_contact}`, 7.5)
    y += 2
    line()

    row('Invoice', safeText(receipt.invoice_no))
    row('Date/Time', dateLabel(receipt.receipt_date))
    if (receipt.customer_name) row('Customer', receipt.customer_name)
    if (receipt.customer_phone) row('Mobile', receipt.customer_phone)
    line()

    pdf.setFont('courier', 'bold')
    pdf.setFontSize(8)
    pdf.text('Item', left, y)
    pdf.text('Qty', 43, y, { align: 'right' })
    pdf.text('Rate', 58, y, { align: 'right' })
    pdf.text('Amt', right, y, { align: 'right' })
    y += 4
    line()

    pdf.setFont('courier', 'normal')
    pdf.setFontSize(8)
    items.forEach((item) => {
      const itemName = safeText(item.name, '-')
      const nameLines = pdf.splitTextToSize(itemName, contentWidth)
      nameLines.forEach((nameLine: string) => {
        pdf.text(nameLine, left, y)
        y += 3.8
      })
      pdf.text(String(item.qty), 43, y, { align: 'right' })
      pdf.text(money(Number(item.rate)), 58, y, { align: 'right' })
      pdf.text(money(Number(item.qty) * Number(item.rate)), right, y, { align: 'right' })
      y += 4.5
    })
    line()

    const subtotal = Number(receipt.subtotal) || 0
    const cgstAmount = Number(receipt.cgst_amount) || 0
    const sgstAmount = Number(receipt.sgst_amount) || 0
    const gross = subtotal + cgstAmount + sgstAmount
    const total = Number(receipt.total_amount) || 0
    const roundOff = Number((total - gross).toFixed(2))

    row('Subtotal', money(subtotal))
    row(`CGST (${Number(receipt.cgst_pct) || 0}%)`, money(cgstAmount))
    row(`SGST (${Number(receipt.sgst_pct) || 0}%)`, money(sgstAmount))
    row('GST Total', money(cgstAmount + sgstAmount))
    row('Gross Total', money(gross))
    row('Round Off', money(roundOff))
    line()

    pdf.setFont('courier', 'bold')
    pdf.setFontSize(10)
    pdf.text('Grand Total', left, y)
    pdf.text(`INR ${money(total)}`, right, y, { align: 'right' })
    y += 7
    line()

    if (receipt.note) center(receipt.note, 8, true)
    y += 2

    // The URL is not printed as text: wrapping it made viewers drop a hyphen.
    // It is stored whole in the QR code and in the clickable area.
    const verificationUrl =
      `${window.location.origin}/verify/${formatReceiptId(receipt.id)}`

    try {
      const qrSize = 24
      const qrTop = y
      pdf.addImage(await qrPng(verificationUrl), 'PNG', (pageWidth - qrSize) / 2, y, qrSize, qrSize)
      y += qrSize + 3
      center('Scan or tap to verify receipt', 6.5)
      pdf.link((pageWidth - contentWidth) / 2, qrTop, contentWidth, y - qrTop, {
        url: verificationUrl,
      })
      pdf.save(`${safeText(receipt.invoice_no, 'receipt')}.pdf`)
    } catch (err) {
      console.error('PDF generation failed:', err)
      window.alert('PDF could not be created. Please try again.')
    }
  }

  const remove = async (receipt: ReceiptRecord) => {
    if (
      !window.confirm(
        `Delete receipt ${receipt.invoice_no}? It will be soft-deleted and synced when online.`,
      )
    ) {
      return
    }

    setActionId(receipt.id)
    try {
      await queueDeleteReceipt(receipt)
      await refresh()
    } catch (err) {
      console.error('Unable to delete receipt:', err)
      window.alert('Receipt could not be deleted. Please try again.')
    } finally {
      setActionId(null)
    }
  }

  const whatsapp = (receipt: ReceiptRecord) => {
    const phone = String(receipt.customer_phone || '').replace(/\D/g, '')
    if (!phone) {
      window.alert('Customer phone number is missing.')
      return
    }

    const normalized = phone.length === 10 ? `91${phone}` : phone
    const message = `Dear Customer,\n\nThank you for choosing ${receipt.business_name}.\n\nInvoice No: ${receipt.invoice_no}\nAmount: ₹${Number(receipt.total_amount).toLocaleString('en-IN')}\nDate: ${new Date(receipt.receipt_date).toLocaleDateString('en-IN')}\n\nPlease find your receipt details.\n\nRegards,\n${receipt.business_name}\n${receipt.business_contact || ''}`

    window.open(
      `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`,
      '_blank',
      'noopener,noreferrer',
    )
  }

  const invalidRange = Boolean(from && to && from > to)
  const invalidAmountRange = Boolean(
    minAmount !== '' && maxAmount !== '' && Number(minAmount) > Number(maxAmount),
  )
  const filterCount = [from, to, minAmount, maxAmount].filter(Boolean).length
  const emptyClass =
    'rounded-2xl border border-[#242424] bg-[#161616] p-8 text-center text-sm text-[#888]'

  return (
    <div className="bg-[#0f0f0f] pb-6 text-[#f0ece4] md:min-h-screen">
      {/* Search bar stays in reach while scrolling */}
      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-30 bg-[#0f0f0f] px-4 py-3 md:top-0 md:px-6">
        <h1 className="mb-3 hidden text-2xl font-semibold md:block">Receipt History</h1>
        <div className="flex gap-2">
          <input
            type="search"
            aria-label="Search receipts"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search invoice, name, phone"
            className="h-11 min-w-0 flex-1 rounded-xl border border-[#2a2a2a] bg-[#1c1c1c] px-4 text-base outline-none focus:border-amber-400 md:text-sm"
          />
          <button
            type="button"
            onClick={() => setShowFilters((open) => !open)}
            aria-expanded={showFilters}
            className={`${buttonClass} px-4 ${showFilters || filterCount ? 'bg-amber-400 text-black' : 'border border-[#333]'}`}
          >
            Filters{filterCount ? ` (${filterCount})` : ''}
          </button>
        </div>
      </div>

      <div className="px-4 md:px-6">
        {showFilters && (
          <section className="mb-4 rounded-2xl border border-[#242424] bg-[#161616] p-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <label className="min-w-0 text-xs text-[#999]">
                From date
                <input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} className={fieldClass} />
              </label>
              <label className="min-w-0 text-xs text-[#999]">
                To date
                <input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} className={fieldClass} />
              </label>
              <label className="min-w-0 text-xs text-[#999]">
                Minimum (₹)
                <input type="number" min="0" step="0.01" value={minAmount} onChange={(event) => setMinAmount(event.target.value)} className={fieldClass} />
              </label>
              <label className="min-w-0 text-xs text-[#999]">
                Maximum (₹)
                <input type="number" min="0" step="0.01" value={maxAmount} onChange={(event) => setMaxAmount(event.target.value)} className={fieldClass} />
              </label>
            </div>

            {invalidRange && (
              <p className="mt-3 text-xs text-red-400">The From date must be on or before the To date.</p>
            )}
            {invalidAmountRange && (
              <p className="mt-3 text-xs text-red-400">Minimum amount cannot exceed maximum amount.</p>
            )}

            <button type="button" onClick={clearFilters} className="mt-3 text-sm text-amber-400">
              Clear filters
            </button>
          </section>
        )}

        <div className="mb-3 flex items-center justify-between text-xs text-[#888]">
          <span>{filtered.length} of {rows.length} receipts, newest first</span>
          <button type="button" onClick={() => void refresh()} disabled={busy} className="h-9 px-2 text-amber-400 disabled:opacity-50">
            {busy ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>

        {error ? (
          <div className="rounded-2xl border border-red-900 bg-[#161616] p-8 text-center text-sm text-red-300">
            {error}
            <button onClick={() => void refresh()} className="ml-2 underline">Try again</button>
          </div>
        ) : busy && rows.length === 0 ? (
          <p className="py-12 text-center text-sm text-[#888]">Loading receipts…</p>
        ) : invalidRange || invalidAmountRange ? (
          <p className={emptyClass}>Correct the filter ranges to see matching receipts.</p>
        ) : filtered.length === 0 ? (
          <p className={emptyClass}>No receipts match your filters.</p>
        ) : (
          <div className="grid gap-3 xl:grid-cols-2">
            {filtered.map((receipt) => (
              <article key={receipt.id} className="min-w-0 rounded-2xl border border-[#242424] bg-[#161616] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate font-medium">{receipt.customer_name || 'Walk-in customer'}</h2>
                    <p className="mt-1 text-xs text-amber-400">{receipt.invoice_no}</p>
                  </div>
                  <p className="shrink-0 text-lg font-semibold">
                    ₹{Number(receipt.total_amount).toLocaleString('en-IN')}
                  </p>
                </div>
                <p className="mt-2 text-xs text-[#888]">{receipt.customer_phone || 'No phone'}</p>
                <p className="mt-1 text-xs text-[#888]">{dateLabel(receipt.receipt_date)}</p>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  <button onClick={() => void download(receipt)} className={`${buttonClass} bg-amber-400 text-black`}>
                    PDF
                  </button>
                  <button onClick={() => whatsapp(receipt)} className={`${buttonClass} bg-green-600 text-white`}>
                    WhatsApp
                  </button>
                  <button
                    onClick={() => void remove(receipt)}
                    disabled={actionId === receipt.id}
                    className={`${buttonClass} border border-red-900 text-red-400`}
                  >
                    {actionId === receipt.id ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
