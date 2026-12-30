
import { useEffect, useMemo, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import jsPDF from 'jspdf'
import { QRCodeSVG } from 'qrcode.react'
import {
  FiSearch,
  FiFilter,
  FiRefreshCw,
  FiFileText,
  FiTrash2,
  FiMessageCircle,
  FiCalendar,
  FiUser,
  FiPhone,
  FiCheckCircle,
  FiClock,
  FiAlertCircle,
  FiX,
  FiSliders,
} from 'react-icons/fi'

import {
  loadReceiptHistory,
  queueDeleteReceipt,
} from '../../services/receiptSync'

import type { ReceiptRecord } from '../../services/offlineReceipts'

const money = (value: number) =>
  Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

const dateLabel = (value: string) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString('en-IN')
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
      <QRCodeSVG
        xmlns="http://www.w3.org/2000/svg"
        value={value}
        size={400}
        level="M"
      />,
    )

    const image = new Image()

    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 440

      const context = canvas.getContext('2d')

      if (!context) {
        return reject(new Error('Canvas is not available'))
      }

      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, 440, 440)
      context.drawImage(image, 20, 20, 400, 400)

      resolve(canvas.toDataURL('image/png'))
    }

    image.onerror = () =>
      reject(new Error('QR code could not be drawn'))

    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })

const fieldClass =
  'mt-2 h-11 w-full min-w-0 rounded-xl border border-[#303034] bg-[#19191c] px-3 text-base text-[#EDEDED] outline-none transition-all focus:border-[#F4B400] focus:ring-2 focus:ring-[#F4B400]/10 md:text-sm'

const buttonClass =
  'flex h-11 items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition-all duration-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm'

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
        ].map((value) => String(value ?? '').toLocaleLowerCase())

        const matchesQuery =
          !normalizedQuery ||
          searchable.some((value) => value.includes(normalizedQuery))

        const receiptDate = new Date(receipt.receipt_date)
        const validDate = !Number.isNaN(receiptDate.getTime())

        const day = validDate
          ? `${receiptDate.getFullYear()}-${String(
              receiptDate.getMonth() + 1,
            ).padStart(2, '0')}-${String(receiptDate.getDate()).padStart(2, '0')}`
          : ''

        const matchesFrom = !from || (validDate && day >= from)
        const matchesTo = !to || (validDate && day <= to)

        const amount = Number(receipt.total_amount) || 0

        const matchesMin =
          min === null || (!Number.isNaN(min) && amount >= min)

        const matchesMax =
          max === null || (!Number.isNaN(max) && amount <= max)

        return (
          matchesQuery &&
          (syncState === 'all' || receipt.sync_state === syncState) &&
          (receiptStatus === 'all' ||
            receipt.receipt_status === receiptStatus) &&
          matchesFrom &&
          matchesTo &&
          matchesMin &&
          matchesMax
        )
      })
      .sort(
        (a, b) =>
          new Date(b.receipt_date).getTime() -
          new Date(a.receipt_date).getTime(),
      )
  }, [
    rows,
    query,
    syncState,
    receiptStatus,
    from,
    to,
    minAmount,
    maxAmount,
  ])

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
    // Preserve the existing 80mm thermal receipt layout.
    const pageWidth = 80
    const left = 5
    const right = 75
    const contentWidth = right - left
    const items = receipt.items || []
    const pageHeight = Math.max(150, 155 + items.length * 13)

    const pdf = new jsPDF({
      unit: 'mm',
      format: [pageWidth, pageHeight],
      compress: true,
    })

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
    if (receipt.business_contact) {
      center(`Contact: ${receipt.business_contact}`, 7.5)
    }

    y += 2
    line()

    row('Invoice', safeText(receipt.invoice_no))
    row('Date/Time', dateLabel(receipt.receipt_date))

    if (receipt.customer_name) {
      row('Customer', receipt.customer_name)
    }

    if (receipt.customer_phone) {
      row('Mobile', receipt.customer_phone)
    }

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
      pdf.text(
        money(Number(item.qty) * Number(item.rate)),
        right,
        y,
        { align: 'right' },
      )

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

    const verificationUrl =
      `${window.location.origin}/verify/${formatReceiptId(receipt.id)}`

    try {
      const qrSize = 24
      const qrTop = y

      pdf.addImage(
        await qrPng(verificationUrl),
        'PNG',
        (pageWidth - qrSize) / 2,
        y,
        qrSize,
        qrSize,
      )

      y += qrSize + 3

      center('Scan or tap to verify receipt', 6.5)

      pdf.link(
        (pageWidth - contentWidth) / 2,
        qrTop,
        contentWidth,
        y - qrTop,
        { url: verificationUrl },
      )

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

    const message =
      `Dear Customer,\n\nThank you for choosing ${receipt.business_name}.\n\nInvoice No: ${receipt.invoice_no}\nAmount: ₹${Number(receipt.total_amount).toLocaleString('en-IN')}\nDate: ${new Date(receipt.receipt_date).toLocaleDateString('en-IN')}\n\nPlease find your receipt details.\n\nRegards,\n${receipt.business_name}\n${receipt.business_contact || ''}`

    window.open(
      `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`,
      '_blank',
      'noopener,noreferrer',
    )
  }

  const invalidRange = Boolean(from && to && from > to)

  const invalidAmountRange = Boolean(
    minAmount !== '' &&
      maxAmount !== '' &&
      Number(minAmount) > Number(maxAmount),
  )

  const filterCount = [from, to, minAmount, maxAmount].filter(Boolean).length

  const emptyClass =
    'rounded-2xl border border-[#29292d] bg-[#141416] px-5 py-12 text-center text-sm text-[#85858A]'

  const statusStyle = (status: string) => {
    if (status === 'synced') {
      return 'border-green-500/20 bg-green-500/10 text-green-400'
    }

    if (status === 'failed' || status === 'conflict') {
      return 'border-red-500/20 bg-red-500/10 text-red-400'
    }

    if (status === 'pending' || status === 'syncing') {
      return 'border-amber-500/20 bg-amber-500/10 text-amber-400'
    }

    return 'border-[#38383d] bg-[#242428] text-[#B5B5BA]'
  }

  const StatusIcon = ({
    status,
  }: {
    status: string
  }) => {
    if (status === 'synced') return <FiCheckCircle size={12} />
    if (status === 'failed' || status === 'conflict') {
      return <FiAlertCircle size={12} />
    }

    if (status === 'pending' || status === 'syncing') {
      return <FiClock size={12} />
    }

    return <FiClock size={12} />
  }

  return (
    <main className="min-h-screen bg-[#0B0B0C] pb-8 text-[#EDEDED]">
      {/* Sticky search header */}
      <header className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-30 border-b border-[#29292d] bg-[#0B0B0C]/95 px-4 py-4 backdrop-blur-xl md:top-0 md:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-4 hidden md:block">
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-[#F4B400]">
              Manage your invoices
            </p>

            <h1 className="text-2xl font-bold tracking-tight">
              Receipt History
            </h1>

            <p className="mt-1 text-sm text-[#85858A]">
              View, download and manage your generated receipts.
            </p>
          </div>

          <div className="mb-3 flex items-center justify-between md:hidden">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F4B400]">
                Your records
              </p>
              <h1 className="mt-0.5 text-xl font-bold tracking-tight">
                Receipt History
              </h1>
            </div>

            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F4B400]/20 bg-[#F4B400]/10 text-[#F4B400]">
              <FiFileText size={19} />
            </div>
          </div>

          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <FiSearch
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#77777D]"
              />

              <input
                type="search"
                aria-label="Search receipts"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search invoice, name, phone"
                className="h-12 w-full rounded-xl border border-[#303034] bg-[#19191c] pl-10 pr-3 text-base text-[#EDEDED] outline-none transition-all placeholder:text-[#66666d] focus:border-[#F4B400] focus:ring-2 focus:ring-[#F4B400]/10 md:text-sm"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowFilters((open) => !open)}
              aria-expanded={showFilters}
              className={`flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-all active:scale-95 ${
                showFilters || filterCount
                  ? 'border-[#F4B400] bg-[#F4B400] text-[#101010]'
                  : 'border-[#303034] bg-[#19191c] text-[#D6D6D8] hover:border-[#F4B400]/50'
              }`}
            >
              <FiSliders size={17} />
              <span>Filters</span>

              {filterCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#101010] px-1 text-[10px] font-bold text-[#F4B400]">
                  {filterCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 pt-5 md:px-8">
        {/* Filter panel */}
        {showFilters && (
          <section className="mb-5 overflow-hidden rounded-2xl border border-[#303034] bg-[#141416] shadow-lg shadow-black/10">
            <div className="flex items-center justify-between border-b border-[#29292d] px-4 py-3.5">
              <div className="flex items-center gap-2">
                <FiFilter className="text-[#F4B400]" size={16} />
                <h2 className="text-sm font-semibold">
                  Filter receipts
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setShowFilters(false)}
                aria-label="Close filters"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#85858A] transition hover:bg-[#252529] hover:text-white"
              >
                <FiX size={17} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="min-w-0 text-xs font-medium text-[#A0A0A5]">
                From date
                <input
                  type="date"
                  value={from}
                  max={to || undefined}
                  onChange={(event) => setFrom(event.target.value)}
                  className={fieldClass}
                />
              </label>

              <label className="min-w-0 text-xs font-medium text-[#A0A0A5]">
                To date
                <input
                  type="date"
                  value={to}
                  min={from || undefined}
                  onChange={(event) => setTo(event.target.value)}
                  className={fieldClass}
                />
              </label>

              <label className="min-w-0 text-xs font-medium text-[#A0A0A5]">
                Minimum amount (₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={minAmount}
                  onChange={(event) => setMinAmount(event.target.value)}
                  className={fieldClass}
                />
              </label>

              <label className="min-w-0 text-xs font-medium text-[#A0A0A5]">
                Maximum amount (₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={maxAmount}
                  onChange={(event) => setMaxAmount(event.target.value)}
                  className={fieldClass}
                />
              </label>
            </div>

            {invalidRange && (
              <p className="px-4 pb-2 text-xs text-red-400">
                The From date must be on or before the To date.
              </p>
            )}

            {invalidAmountRange && (
              <p className="px-4 pb-2 text-xs text-red-400">
                Minimum amount cannot exceed maximum amount.
              </p>
            )}

            <div className="flex items-center justify-between border-t border-[#29292d] px-4 py-3">
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-semibold text-[#F4B400] transition hover:text-[#ffce3b]"
              >
                Clear all filters
              </button>

              <button
                type="button"
                onClick={() => setShowFilters(false)}
                className="rounded-lg bg-[#F4B400] px-4 py-2 text-xs font-bold text-black transition active:scale-95"
              >
                Done
              </button>
            </div>
          </section>
        )}

        {/* Results information */}
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#EDEDED]">
              All receipts
            </p>
            <p className="mt-0.5 text-xs text-[#77777D]">
              Showing {filtered.length} of {rows.length} receipts
            </p>
          </div>

          <button
            type="button"
            onClick={() => void refresh()}
            disabled={busy}
            className="flex h-9 shrink-0 items-center gap-2 rounded-lg border border-[#303034] bg-[#19191c] px-3 text-xs font-semibold text-[#D6D6D8] transition hover:border-[#F4B400]/40 hover:text-[#F4B400] active:scale-95 disabled:opacity-50"
          >
            <FiRefreshCw
              size={13}
              className={busy ? 'animate-spin' : ''}
            />
            {busy ? 'Refreshing' : 'Refresh'}
          </button>
        </div>

        {/* Error */}
        {error ? (
          <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-6 text-center">
            <FiAlertCircle
              size={26}
              className="mx-auto mb-3 text-red-400"
            />

            <p className="text-sm text-red-300">{error}</p>

            <button
              onClick={() => void refresh()}
              className="mt-3 text-xs font-semibold text-[#F4B400] underline underline-offset-4"
            >
              Try again
            </button>
          </div>
        ) : busy && rows.length === 0 ? (
          <div className="rounded-2xl border border-[#29292d] bg-[#141416] py-14 text-center">
            <FiRefreshCw
              size={25}
              className="mx-auto animate-spin text-[#F4B400]"
            />

            <p className="mt-3 text-sm text-[#85858A]">
              Loading receipts...
            </p>
          </div>
        ) : invalidRange || invalidAmountRange ? (
          <p className={emptyClass}>
            Correct the filter ranges to see matching receipts.
          </p>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#29292d] bg-[#141416] px-5 py-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F4B400]/15 bg-[#F4B400]/10 text-[#F4B400]">
              <FiFileText size={25} />
            </div>

            <h3 className="mt-4 text-sm font-semibold text-[#EDEDED]">
              No receipts found
            </h3>

            <p className="mx-auto mt-2 max-w-xs text-xs leading-5 text-[#85858A]">
              No receipts match your current search or filter settings.
              Try changing your filters.
            </p>

            {(query || filterCount > 0) && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-xl bg-[#F4B400] px-5 py-2.5 text-xs font-bold text-black transition active:scale-95"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-3.5 xl:grid-cols-2">
            {filtered.map((receipt) => (
              <article
                key={receipt.id}
                className="group min-w-0 overflow-hidden rounded-2xl border border-[#29292d] bg-[#141416] shadow-lg shadow-black/5 transition-all duration-200 hover:border-[#45454b] hover:shadow-black/20"
              >
                {/* Receipt heading */}
                <div className="border-b border-[#29292d] p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F4B400]/15 bg-[#F4B400]/10 text-[#F4B400]">
                          <FiUser size={16} />
                        </div>

                        <div className="min-w-0">
                          <h2 className="truncate text-sm font-semibold text-[#EDEDED]">
                            {receipt.customer_name || 'Walk-in customer'}
                          </h2>

                          <p className="mt-0.5 truncate text-[11px] text-[#F4B400]">
                            {receipt.invoice_no}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-[10px] font-medium uppercase tracking-wider text-[#77777D]">
                        Total amount
                      </p>

                      <p className="mt-1 text-lg font-bold tracking-tight text-[#F4B400] sm:text-xl">
                        ₹{Number(receipt.total_amount).toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold capitalize ${statusStyle(receipt.sync_state)}`}
                    >
                      <StatusIcon status={receipt.sync_state} />
                      {receipt.sync_state}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                        receipt.receipt_status === 'issued'
                          ? 'border-green-500/20 bg-green-500/10 text-green-400'
                          : 'border-red-500/20 bg-red-500/10 text-red-400'
                      }`}
                    >
                      {receipt.receipt_status === 'issued'
                        ? 'Issued'
                        : 'Void'}
                    </span>
                  </div>
                </div>

                {/* Receipt details */}
                <div className="grid grid-cols-1 gap-3 px-4 py-4 sm:grid-cols-2 sm:px-5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <FiCalendar
                      size={15}
                      className="shrink-0 text-[#77777D]"
                    />

                    <div className="min-w-0">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-[#77777D]">
                        Date & time
                      </p>

                      <p className="mt-0.5 truncate text-xs text-[#D6D6D8]">
                        {dateLabel(receipt.receipt_date)}
                      </p>
                    </div>
                  </div>

                  <div className="flex min-w-0 items-center gap-2.5">
                    <FiPhone
                      size={15}
                      className="shrink-0 text-[#77777D]"
                    />

                    <div className="min-w-0">
                      <p className="text-[10px] font-medium uppercase tracking-wide text-[#77777D]">
                        Customer phone
                      </p>

                      <p className="mt-0.5 truncate text-xs text-[#D6D6D8]">
                        {receipt.customer_phone || 'No phone number'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="grid grid-cols-3 gap-2 border-t border-[#29292d] bg-[#101012] p-3 sm:px-4">
                  <button
                    type="button"
                    onClick={() => void download(receipt)}
                    className={`${buttonClass} bg-[#F4B400] text-[#101010] hover:bg-[#ffca28]`}
                  >
                    <FiFileText size={15} />
                    PDF
                  </button>

                  <button
                    type="button"
                    onClick={() => whatsapp(receipt)}
                    className={`${buttonClass} border border-green-500/20 bg-green-500/10 text-green-400 hover:bg-green-500/20`}
                  >
                    <FiMessageCircle size={15} />
                    WhatsApp
                  </button>

                  <button
                    type="button"
                    onClick={() => void remove(receipt)}
                    disabled={actionId === receipt.id}
                    className={`${buttonClass} border border-red-500/20 bg-red-500/5 text-red-400 hover:bg-red-500/10`}
                  >
                    <FiTrash2 size={15} />
                    <span className="truncate">
                      {actionId === receipt.id ? 'Deleting...' : 'Delete'}
                    </span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Bottom spacing for mobile navigation */}
        <div className="h-4 md:h-8" />
      </div>
    </main>
  )
}
