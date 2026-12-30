import { useEffect, useMemo, useState } from 'react'
import jsPDF from 'jspdf'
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

  const download = (receipt: ReceiptRecord) => {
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
    center('Scan to verify receipt', 6.5)
    const verificationUrl =
      `${window.location.origin}/verify/${formatReceiptId(receipt.id)}`
    center(verificationUrl, 6)

    pdf.save(`${safeText(receipt.invoice_no, 'receipt')}.pdf`)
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

  return (
    <main className="min-h-screen bg-[#0f0f0f] px-4 pb-8 pt-28 text-[#f0ece4] sm:px-6 sm:pt-8 ">
      <div className="mx-auto max-w-1xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            
            <h1 className="mt-2 text-2xl font-semibold">Receipt History</h1>
            <p className="mt-1 text-xs text-[#888]">
              {rows.length} receipt{rows.length === 1 ? '' : 's'} · Sorted newest first
            </p>
          </div>
          <button
            onClick={() => void refresh()}
            disabled={busy}
            className="border border-[#444] px-4 py-2 text-xs text-[#ddd] transition-colors hover:border-amber-400 hover:text-amber-400 disabled:opacity-50"
          >
            {busy ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>

        <section className="mb-5 rounded-xl border border-[#242424] bg-[#161616] p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="mono text-xs uppercase tracking-widest text-amber-400">Filter receipts</h2>
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs text-[#999] underline transition-colors hover:text-amber-400"
            >
              Clear filters
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs text-[#999] sm:col-span-2">
              Search
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Invoice number, customer, phone, business…"
                className="mt-1 w-full min-w-0 border border-[#333] bg-[#0f0f0f] px-3 py-3 text-sm text-[#f0ece4] outline-none focus:border-amber-400"
              />
            </label>

            

         

            <label className="text-xs text-[#999]">
              From date
              <input
                type="date"
                value={from}
                max={to || undefined}
                onChange={(event) => setFrom(event.target.value)}
                className="mt-1 w-full border border-[#333] bg-[#0f0f0f] px-3 py-3 text-sm text-[#f0ece4] outline-none focus:border-amber-400"
              />
            </label>

            <label className="text-xs text-[#999]">
              To date
              <input
                type="date"
                value={to}
                min={from || undefined}
                onChange={(event) => setTo(event.target.value)}
                className="mt-1 w-full border border-[#333] bg-[#0f0f0f] px-3 py-3 text-sm text-[#f0ece4] outline-none focus:border-amber-400"
              />
            </label>

            <label className="text-xs text-[#999]">
              Minimum amount (₹)
              <input
                type="number"
                min="0"
                step="0.01"
                value={minAmount}
                onChange={(event) => setMinAmount(event.target.value)}
                placeholder="No minimum"
                className="mt-1 w-full border border-[#333] bg-[#0f0f0f] px-3 py-3 text-sm text-[#f0ece4] outline-none focus:border-amber-400"
              />
            </label>

            <label className="text-xs text-[#999]">
              Maximum amount (₹)
              <input
                type="number"
                min="0"
                step="0.01"
                value={maxAmount}
                onChange={(event) => setMaxAmount(event.target.value)}
                placeholder="No maximum"
                className="mt-1 w-full border border-[#333] bg-[#0f0f0f] px-3 py-3 text-sm text-[#f0ece4] outline-none focus:border-amber-400"
              />
            </label>
          </div>

          {invalidRange && (
            <p className="mt-3 text-xs text-red-400">The From date must be on or before the To date.</p>
          )}
          {invalidAmountRange && (
            <p className="mt-3 text-xs text-red-400">Minimum amount cannot exceed maximum amount.</p>
          )}
        </section>

        <div className="mb-3 flex items-center justify-between text-xs text-[#888]">
          <span>Showing {filtered.length} of {rows.length} receipts</span>
        </div>

        {error ? (
          <div className="rounded-xl border border-red-900 bg-[#161616] p-8 text-center text-sm text-red-300">
            {error}
            <button onClick={() => void refresh()} className="ml-2 underline">Try again</button>
          </div>
        ) : busy && rows.length === 0 ? (
          <p className="py-12 text-center text-sm text-[#888]">Loading receipts…</p>
        ) : invalidRange || invalidAmountRange ? (
          <p className="rounded-xl border border-[#242424] bg-[#161616] p-8 text-center text-sm text-[#888]">
            Correct the filter ranges to see matching receipts.
          </p>
        ) : filtered.length === 0 ? (
          <p className="rounded-xl border border-[#242424] bg-[#161616] p-8 text-center text-sm text-[#888]">
            No receipts match your filters.
          </p>
        ) : (
          <div className="space-y-3">
            {filtered.map((receipt) => (
              <article key={receipt.id} className="rounded-xl border border-[#242424] bg-[#161616] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="mono text-sm text-amber-400">{receipt.invoice_no}</p>
                    <h2 className="mt-1 font-medium">{receipt.customer_name || 'Walk-in customer'}</h2>
                    <p className="mt-1 text-xs text-[#888]">
                      {receipt.customer_phone || 'No phone'} · {dateLabel(receipt.receipt_date)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-semibold">₹{Number(receipt.total_amount).toLocaleString('en-IN')}</p>

                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    onClick={() => download(receipt)}
                    className="min-h-10 border border-[#444] px-3 text-xs transition-colors hover:border-amber-400 hover:text-amber-400"
                  >
                    Download PDF
                  </button>
                  <button
                    onClick={() => whatsapp(receipt)}
                    className="min-h-10 border border-green-700 px-3 text-xs text-green-400 transition-colors hover:bg-green-950"
                  >
                    WhatsApp
                  </button>
                  <button
                    onClick={() => void remove(receipt)}
                    disabled={actionId === receipt.id}
                    className="min-h-10 border border-red-900 px-3 text-xs text-red-400 transition-colors hover:bg-red-950 disabled:opacity-50"
                  >
                    {actionId === receipt.id ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
