import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import { QRCodeSVG } from 'qrcode.react'

import { putReceipt } from '../../services/offlineReceipts'
import { syncReceipts } from '../../services/receiptSync'

import {
  DEFAULT_BUSINESS_SETTINGS,
  getCachedSettings,
  getSettingsApi,
} from "../../../api/settingsApi";

import type { BusinessSettings } from "../../../api/settingsApi";

interface LineItem {
  id: number
  name: string
  qty: number
  rate: number
}

interface InvoiceData {
  businessName: string
  subUnit: string
  ownerName: string
  gstin: string
  contact: string
  invoiceNo: string
  dateTime: string
  customerName: string
  customerMobile: string
  items: LineItem[]
  cgstPct: number
  sgstPct: number
  note: string
}

const now = () =>
  new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  })

// Auto-incrementing invoice number stored in localStorage
const getNextInvoiceNo = () => {
  const last = parseInt(localStorage.getItem('sew_invoice_seq') || '0', 10)
  const next = last + 1

  localStorage.setItem('sew_invoice_seq', String(next))

  return `SEW-${String(next).padStart(5, '0')}`
}

// Initialize invoice using cached settings.
// The latest settings will be fetched from the database after mounting.
const defaultData = (): InvoiceData => {
  const cached = getCachedSettings() || DEFAULT_BUSINESS_SETTINGS

  return {
    businessName: cached.businessName,
    subUnit: cached.subUnit,
    ownerName: cached.ownerName,
    gstin: cached.gstin,
    contact: cached.contact,
    note: cached.footerNote,

    customerName: '',
    customerMobile: '',

    items: [
      {
        id: 1,
        name: '',
        qty: 1,
        rate: 0,
      },
    ],

    cgstPct: cached.cgstPct,
    sgstPct: cached.sgstPct,

    invoiceNo: getNextInvoiceNo(),
    dateTime: now(),
  }
}

// Screen styles only. text-base on phones stops iOS zooming into inputs.
const inputClass =
  'w-full min-w-0 h-11 bg-[#0f0f0f] border border-[#2a2a2a] rounded-lg px-3 text-base md:text-sm text-[#f0ece4] focus:border-amber-400 focus:outline-none transition-colors'
const labelClass = 'block text-xs text-[#8a8a8a] mb-1'
const cardClass = 'bg-[#161616] border border-[#222] rounded-2xl p-4 md:p-6'
const actionClass =
  'h-12 rounded-xl text-sm font-semibold active:scale-95 transition-transform disabled:opacity-50'

export default function Invoice() {
  const receiptRef = useRef<HTMLDivElement>(null)

  const [data, setData] = useState<InvoiceData>(defaultData)

  const [saving, setSaving] = useState(false)
  const [settingsLoading, setSettingsLoading] = useState(true)
  const [saveMessage, setSaveMessage] = useState('')

  // Layout only: which panel is visible on small screens
  const [view, setView] = useState<'edit' | 'preview'>('edit')

  const receiptId = useRef(crypto.randomUUID())

  // Fetch latest business settings from the database.
  // If offline, the cached settings initialized above are used.
  useEffect(() => {
    let active = true

    const loadSettings = async () => {
      try {
        if (!navigator.onLine) {
          return
        }

        const settings: BusinessSettings = await getSettingsApi()

        if (!active) return

        setData(current => ({
          ...current,

          businessName: settings.businessName,
          subUnit: settings.subUnit,
          ownerName: settings.ownerName,
          gstin: settings.gstin,
          contact: settings.contact,

          note: settings.footerNote,

          cgstPct: settings.cgstPct,
          sgstPct: settings.sgstPct,
        }))
      } catch (error) {
        console.error('Unable to load business settings:', error)

        if (active) {
          if (getCachedSettings()) {
            setSaveMessage(
              'Using previously saved business settings.'
            )
          } else {
            setSaveMessage(
              'Unable to load business settings. Default settings are being used.'
            )
          }
        }
      } finally {
        if (active) {
          setSettingsLoading(false)
        }
      }
    }

    loadSettings()

    return () => {
      active = false
    }
  }, [])

  // Generic state updater
  const set = (key: keyof InvoiceData, val: any) => {
    setData(d => ({
      ...d,
      [key]: val,
    }))
  }

  // Add a new line item
  const addItem = () => {
    set(
      'items',
      [
        ...data.items,
        {
          id: Date.now(),
          name: '',
          qty: 1,
          rate: 0,
        },
      ]
    )
  }

  // Remove a line item
  const removeItem = (id: number) => {
    set(
      'items',
      data.items.filter(i => i.id !== id)
    )
  }

  // Update line item
  const updateItem = (
    id: number,
    field: keyof LineItem,
    val: any
  ) => {
    set(
      'items',
      data.items.map(i =>
        i.id === id
          ? { ...i, [field]: val }
          : i
      )
    )
  }

  // Invoice calculations
  const subtotal = data.items.reduce(
    (s, i) => s + i.qty * i.rate,
    0
  )

  const cgstAmt = +(
    subtotal * data.cgstPct / 100
  ).toFixed(2)

  const sgstAmt = +(
    subtotal * data.sgstPct / 100
  ).toFixed(2)

  const gross = subtotal + cgstAmt + sgstAmt

  const roundOff = +(
    Math.round(gross) - gross
  ).toFixed(2)

  const grandTotal = Math.round(gross)

  const fmt = (n: number) =>
    n.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
    })

  // Refresh invoice date and time
  const refreshDateTime = () => {
    set('dateTime', now())
  }

  // Save the current receipt locally and queue it for background synchronization.
  // The same receipt ID is reused for Print, PDF and WhatsApp so these actions
  // update one receipt instead of creating duplicates.
  const saveReceipt = async (): Promise<boolean> => {
    if (settingsLoading) {
      setSaveMessage('Please wait while business settings are loading.')
      return false
    }

    const cleanItems = data.items
      .filter(item => item.name.trim())
      .map(item => ({
        id: String(item.id),
        name: item.name,
        qty: item.qty,
        rate: item.rate,
      }))

    if (!cleanItems.length) {
      setSaveMessage('Add at least one line item before continuing.')
      return false
    }

    const id = receiptId.current

    const record = {
      id,
      idempotency_key: id,
      invoice_no: data.invoiceNo,
      receipt_date: new Date().toISOString(),
      customer_name: data.customerName,
      customer_phone: data.customerMobile,
      business_name: data.businessName,
      owner_name: data.ownerName,
      gstin: data.gstin,
      business_contact: data.contact,
      sub_unit: data.subUnit,
      note: data.note,
      items: cleanItems,
      receipt_status: 'issued' as const,
      subtotal,
      cgst_pct: data.cgstPct,
      sgst_pct: data.sgstPct,
      cgst_amount: cgstAmt,
      sgst_amount: sgstAmt,
      total_amount: grandTotal,
      sync_state: 'pending' as const,
      deleted_at: null,
      updated_at: new Date().toISOString(),
    }

    try {
      // IndexedDB save happens first, so the receipt is safe even when offline.
      await putReceipt(record)

      setSaveMessage(
        navigator.onLine
          ? 'Receipt saved. Synchronizing…'
          : 'Receipt saved offline. It will sync when you reconnect.'
      )

      if (navigator.onLine) {
        try {
          await syncReceipts()
          setSaveMessage('Receipt saved and synchronization completed.')
        } catch (syncError) {
          // Do not report a failed save when the local copy is already safe.
          console.error('Receipt synchronization failed:', syncError)
          setSaveMessage('Receipt saved locally. Sync will retry automatically.')
        }
      }

      return true
    } catch (error) {
      console.error('Receipt save failed:', error)
      setSaveMessage('Receipt could not be saved. Please try again.')
      return false
    }
  }

  // Download PDF only after the receipt has been saved.
  const downloadPDF = async () => {
    const saved = await saveReceipt()
    if (!saved || !receiptRef.current) return

    setSaving(true)

    try {
      const canvas = await html2canvas(receiptRef.current, {
        scale: 1.5,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
      })

      const imgData = canvas.toDataURL('image/jpeg', 0.85)
      const pdfW = 80
      const pdfH = (canvas.height / canvas.width) * pdfW

      const pdf = new jsPDF({
        unit: 'mm',
        format: [pdfW, pdfH],
        compress: true,
      })

      pdf.addImage(imgData, 'JPEG', 0, 0, pdfW, pdfH, '', 'FAST')
      pdf.save(`${data.invoiceNo}.pdf`)
    } catch (error) {
      console.error('PDF generation failed:', error)
      setSaveMessage('Receipt was saved, but PDF generation failed.')
    } finally {
      setSaving(false)
    }
  }

  // Thermal printing also saves the receipt before opening the print dialog.
  const thermalPrint = async () => {
    const saved = await saveReceipt()
    if (!saved) return
    window.print()
  }

  // Send receipt through WhatsApp. Saving is handled before generating the PDF.
  const sendReceiptWhatsApp = async () => {
    const digits = data.customerMobile.replace(/\D/g, '')
    const phone = digits.length === 10 ? `91${digits}` : digits

    if (phone.length < 10) {
      window.alert('Enter a valid customer mobile number first.')
      return
    }

    const saved = await saveReceipt()
    if (!saved) return

    await generatePDFForWhatsApp()

    const message = `Dear Customer,

Thank you for choosing ${data.businessName}.

Invoice No: ${data.invoiceNo}
Amount Paid: ₹${grandTotal.toLocaleString('en-IN')}

We sincerely appreciate your business and trust in our services. Please find your receipt attached for your records.

If you have any questions or require further assistance, feel free to contact us.

Regards,
${data.businessName}
${data.contact}`

    window.open(
      `https://wa.me/${phone}?text=${encodeURIComponent(message)}`,
      '_blank',
      'noopener,noreferrer'
    )
  }

  // Create the PDF for the WhatsApp flow without saving the receipt a second time.
  const generatePDFForWhatsApp = async () => {
    if (!receiptRef.current) return

    setSaving(true)

    try {
      const canvas = await html2canvas(receiptRef.current, {
        scale: 1.5,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
      })

      const imgData = canvas.toDataURL('image/jpeg', 0.85)
      const pdfW = 80
      const pdfH = (canvas.height / canvas.width) * pdfW

      const pdf = new jsPDF({
        unit: 'mm',
        format: [pdfW, pdfH],
        compress: true,
      })

      pdf.addImage(imgData, 'JPEG', 0, 0, pdfW, pdfH, '', 'FAST')
      pdf.save(`${data.invoiceNo}.pdf`)
    } catch (error) {
      console.error('PDF generation failed:', error)
      setSaveMessage('Receipt was saved, but PDF generation failed.')
      throw error
    } finally {
      setSaving(false)
    }
  }

  // Receipt preview
  const receipt = (
    <div
      id="thermal-receipt"
      ref={receiptRef}
      style={{
        fontFamily: 'Courier New, monospace',
        fontSize: '12px',
        backgroundColor: 'white',
        color: 'black',
        padding: '16px',
      }}
    >
      {/* Business Header */}
      <div style={{ textAlign: 'center', marginBottom: '8px' }}>
        <div style={{ fontWeight: 'bold', fontSize: '14px' }}>
          {data.businessName || 'Business Name'}
        </div>

        {data.subUnit && (
          <div style={{ fontSize: '11px' }}>{data.subUnit}</div>
        )}

        {data.ownerName && (
          <div style={{ fontSize: '11px' }}>{data.ownerName}</div>
        )}

        {data.gstin && (
          <div style={{ fontSize: '10px', marginTop: '2px' }}>
            GSTIN: {data.gstin}
          </div>
        )}

        {data.contact && (
          <div style={{ fontSize: '10px' }}>Contact: {data.contact}</div>
        )}
      </div>

      <Divider />

      <Row label="Invoice" value={data.invoiceNo} />
      <Row label="Date/Time" value={data.dateTime} />

      {data.customerName && (
        <Row label="Customer" value={data.customerName} />
      )}

      {data.customerMobile && (
        <Row label="Mobile" value={data.customerMobile} />
      )}

      <Divider />

      {/* Items Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontWeight: 'bold',
          marginBottom: '4px',
          fontSize: '11px',
        }}
      >
        <span style={{ flex: 1 }}>Item</span>
        <span style={{ width: '30px', textAlign: 'right' }}>Qty</span>
        <span style={{ width: '60px', textAlign: 'right' }}>Rate</span>
        <span style={{ width: '65px', textAlign: 'right' }}>Amt</span>
      </div>

      <DashLine />

      {/* Line Items */}
      {data.items.map(item => (
        <div key={item.id} style={{ marginBottom: '3px' }}>
          <div style={{ fontWeight: '500', fontSize: '11px' }}>
            {item.name || '—'}
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '11px',
            }}
          >
            <span style={{ flex: 1 }} />
            <span style={{ width: '30px', textAlign: 'right' }}>{item.qty}</span>
            <span style={{ width: '60px', textAlign: 'right' }}>{fmt(item.rate)}</span>
            <span style={{ width: '65px', textAlign: 'right' }}>
              {fmt(item.qty * item.rate)}
            </span>
          </div>
        </div>
      ))}

      <DashLine />

      {/* Tax and Totals */}
      <Row label="Subtotal" value={fmt(subtotal)} />
      <Row label={`CGST (${data.cgstPct}%)`} value={fmt(cgstAmt)} />
      <Row label={`SGST (${data.sgstPct}%)`} value={fmt(sgstAmt)} />
      <Row label="GST Total" value={fmt(cgstAmt + sgstAmt)} />
      <Row label="Gross Total" value={fmt(gross)} />
      <Row label="Round Off" value={fmt(roundOff)} />

      <DashLine />

      {/* Grand Total */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontWeight: 'bold',
          fontSize: '13px',
          margin: '4px 0',
        }}
      >
        <span>Grand Total</span>
        <span>₹{grandTotal.toLocaleString('en-IN')}</span>
      </div>

      <DashLine />

      {/* Footer from Business Settings */}
      <div
        style={{
          textAlign: 'center',
          marginTop: '8px',
          fontSize: '11px',
          fontWeight: 'bold',
        }}
      >
        {data.note}
      </div>

      {/* QR Code */}
      <div style={{ display: 'flex', justifyContent: 'center', marginTop: '10px' }}>
        <QRCodeSVG
          value={`${window.location.origin}/verify/${receiptId.current}`}
          size={92}
          level="M"
        />
      </div>

      <div style={{ textAlign: 'center', fontSize: '8px', marginTop: '3px' }}>
        Scan to verify receipt
      </div>
    </div>
  )

  // Print, PDF and WhatsApp buttons (shown in the phone bar and desktop column)
  const actions = (
    <div className="space-y-2">
      {saveMessage && (
        <p role="status" className="text-center text-xs text-amber-300">
          {saveMessage}
        </p>
      )}

      <div className="grid grid-cols-[1fr_1fr_2fr] gap-2">
        <button
          type="button"
          onClick={thermalPrint}
          disabled={settingsLoading}
          className={`${actionClass} border border-[#333] text-[#ccc] hover:border-amber-400`}
        >
          Print
        </button>

        <button
          type="button"
          onClick={downloadPDF}
          disabled={saving || settingsLoading}
          className={`${actionClass} bg-amber-400 text-black hover:bg-amber-300`}
        >
          {saving ? '…' : 'PDF'}
        </button>

        <button
          type="button"
          onClick={sendReceiptWhatsApp}
          disabled={saving || settingsLoading}
          className={`${actionClass} bg-green-600 text-white hover:bg-green-500`}
        >
          {saving ? 'Preparing…' : 'WhatsApp'}
        </button>
      </div>
    </div>
  )

  return (
    <>
      {/* Hidden print root */}
      {createPortal(
        <div id="print-root" style={{ display: 'none' }}>
          {receipt}
        </div>,
        document.getElementById('root')!
      )}

      <div className="bg-[#0f0f0f] text-[#f0ece4] pb-36 lg:min-h-screen lg:pb-8">
        {/* Edit / Preview switch (phones and tablets) */}
        <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] md:top-0 z-30 bg-[#0f0f0f] px-4 py-3 lg:hidden">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#1c1c1c] p-1">
            {(['edit', 'preview'] as const).map(v => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                aria-pressed={view === v}
                className={`h-9 rounded-lg text-sm font-medium ${view === v ? 'bg-amber-400 text-black' : 'text-[#999]'}`}
              >
                {v === 'edit' ? 'Edit' : 'Preview'}
              </button>
            ))}
          </div>
        </div>

        <div className="relative max-w-6xl mx-auto px-4 lg:p-8 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-8">
          {/* FORM SIDE */}
          <div className={`space-y-4 min-w-0 ${view === 'edit' ? '' : 'hidden lg:block'}`}>
            <h1 className="hidden md:block text-2xl font-semibold">New invoice</h1>

            {/* Invoice Details */}
            <section className={cardClass}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Customer Name</label>
                  <input
                    value={data.customerName}
                    onChange={e => set('customerName', e.target.value)}
                    className={inputClass}
                    placeholder="Customer Name"
                  />
                </div>

                <div>
                  <label className={labelClass}>Customer Mobile</label>
                  <input
                    type="tel"
                    value={data.customerMobile}
                    onChange={e => set('customerMobile', e.target.value)}
                    className={inputClass}
                    placeholder="+91 XXXXX XXXXX"
                  />
                </div>

                <div>
                  <label className={labelClass}>Invoice No</label>
                  <input
                    value={data.invoiceNo}
                    onChange={e => set('invoiceNo', e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Date / Time</label>
                  <div className="flex gap-2">
                    <input
                      value={data.dateTime}
                      onChange={e => set('dateTime', e.target.value)}
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={refreshDateTime}
                      title="Set to now"
                      className="h-11 w-11 shrink-0 rounded-lg border border-[#2a2a2a] text-amber-400 hover:border-amber-400"
                    >
                      ↻
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Line Items */}
            <h2 className="pt-2 text-sm font-semibold">Items</h2>

            {data.items.map(item => (
              <section key={item.id} className={cardClass}>
                <div className="flex gap-2">
                  <input
                    value={item.name}
                    onChange={e => updateItem(item.id, 'name', e.target.value)}
                    className={inputClass}
                    placeholder="Item name or service"
                  />

                  {data.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label="Remove item"
                      className="h-11 w-11 shrink-0 text-xl text-[#888] hover:text-red-400"
                    >
                      ×
                    </button>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-[1fr_1.5fr_1.5fr] gap-2 items-end">
                  <div>
                    <label className={labelClass}>Qty</label>
                    <input
                      type="number"
                      min="1"
                      value={item.qty}
                      onChange={e => updateItem(item.id, 'qty', +e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Rate (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={item.rate}
                      onChange={e => updateItem(item.id, 'rate', +e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div className="min-w-0 pb-3 text-right">
                    <span className={labelClass}>Amount</span>
                    <span className="text-sm break-words">
                      ₹{fmt(item.qty * item.rate)}
                    </span>
                  </div>
                </div>
              </section>
            ))}

            <button
              type="button"
              onClick={addItem}
              className="w-full h-12 rounded-xl border border-dashed border-amber-400/60 text-sm font-medium text-amber-400 hover:bg-amber-400/10"
            >
              + Add item
            </button>
          </div>

          {/* RECEIPT PREVIEW SIDE
              Moved off-screen (not display:none) while editing, so PDF capture still works */}
          <div
            className={`lg:w-auto lg:sticky lg:top-6 lg:self-start ${view === 'preview' ? '' : 'absolute -left-[9999px] top-0 w-[300px]'}`}
          >
            <div className="mx-auto max-w-[300px] overflow-hidden rounded-lg bg-white shadow-2xl">
              {receipt}
            </div>

            <div className="hidden lg:block mx-auto mt-4 max-w-[300px]">
              {actions}
            </div>
          </div>
        </div>

        {/* Total and actions, above the bottom tabs */}
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-[#252528] bg-[#101012] px-4 py-3 md:bottom-0 md:left-64 lg:hidden">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-xs text-[#999]">Grand total</span>
            <span className="text-xl font-bold">
              ₹{grandTotal.toLocaleString('en-IN')}
            </span>
          </div>
          {actions}
        </div>
      </div>
    </>
  )
}

// Receipt divider
function Divider() {
  return (
    <hr
      style={{
        border: 'none',
        borderTop: '1px dashed #aaa',
        margin: '6px 0',
      }}
    />
  )
}

// Receipt dashed line
function DashLine() {
  return (
    <div
      style={{
        borderTop: '1px dashed #ccc',
        margin: '4px 0',
      }}
    />
  )
}

// Receipt row
function Row({
  label,
  value,
}: {
  label: string
  value: string | number
}) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: '11px',
        margin: '2px 0',
      }}
    >
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}
