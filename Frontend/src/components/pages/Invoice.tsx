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

export default function Invoice() {
  const receiptRef = useRef<HTMLDivElement>(null)

  const [data, setData] = useState<InvoiceData>(defaultData)

  const [saving, setSaving] = useState(false)
  const [settingsLoading, setSettingsLoading] = useState(true)
  const [saveMessage, setSaveMessage] = useState('')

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
      <div
        style={{
          textAlign: 'center',
          marginBottom: '8px',
        }}
      >
        <div
          style={{
            fontWeight: 'bold',
            fontSize: '14px',
          }}
        >
          {data.businessName || 'Business Name'}
        </div>

        {data.subUnit && (
          <div style={{ fontSize: '11px' }}>
            {data.subUnit}
          </div>
        )}

        {data.ownerName && (
          <div style={{ fontSize: '11px' }}>
            {data.ownerName}
          </div>
        )}

        {data.gstin && (
          <div
            style={{
              fontSize: '10px',
              marginTop: '2px',
            }}
          >
            GSTIN: {data.gstin}
          </div>
        )}

        {data.contact && (
          <div style={{ fontSize: '10px' }}>
            Contact: {data.contact}
          </div>
        )}
      </div>

      <Divider />

      <Row label="Invoice" value={data.invoiceNo} />
      <Row label="Date/Time" value={data.dateTime} />

      {data.customerName && (
        <Row
          label="Customer"
          value={data.customerName}
        />
      )}

      {data.customerMobile && (
        <Row
          label="Mobile"
          value={data.customerMobile}
        />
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

        <span
          style={{
            width: '30px',
            textAlign: 'right',
          }}
        >
          Qty
        </span>

        <span
          style={{
            width: '60px',
            textAlign: 'right',
          }}
        >
          Rate
        </span>

        <span
          style={{
            width: '65px',
            textAlign: 'right',
          }}
        >
          Amt
        </span>
      </div>

      <DashLine />

      {/* Line Items */}
      {data.items.map(item => (
        <div
          key={item.id}
          style={{ marginBottom: '3px' }}
        >
          <div
            style={{
              fontWeight: '500',
              fontSize: '11px',
            }}
          >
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

            <span
              style={{
                width: '30px',
                textAlign: 'right',
              }}
            >
              {item.qty}
            </span>

            <span
              style={{
                width: '60px',
                textAlign: 'right',
              }}
            >
              {fmt(item.rate)}
            </span>

            <span
              style={{
                width: '65px',
                textAlign: 'right',
              }}
            >
              {fmt(item.qty * item.rate)}
            </span>
          </div>
        </div>
      ))}

      <DashLine />

      {/* Tax and Totals */}
      <Row
        label="Subtotal"
        value={fmt(subtotal)}
      />

      <Row
        label={`CGST (${data.cgstPct}%)`}
        value={fmt(cgstAmt)}
      />

      <Row
        label={`SGST (${data.sgstPct}%)`}
        value={fmt(sgstAmt)}
      />

      <Row
        label="GST Total"
        value={fmt(cgstAmt + sgstAmt)}
      />

      <Row
        label="Gross Total"
        value={fmt(gross)}
      />

      <Row
        label="Round Off"
        value={fmt(roundOff)}
      />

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

        <span>
          ₹{grandTotal.toLocaleString('en-IN')}
        </span>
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
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          marginTop: '10px',
        }}
      >
        <QRCodeSVG
          value={`${window.location.origin}/verify/${receiptId.current}`}
          size={92}
          level="M"
        />
      </div>

      <div
        style={{
          textAlign: 'center',
          fontSize: '8px',
          marginTop: '3px',
        }}
      >
        Scan to verify receipt
      </div>
    </div>
  )

  return (
    <>
      {/* Hidden print root */}
      {createPortal(
        <div
          id="print-root"
          style={{ display: 'none' }}
        >
          {receipt}
        </div>,
        document.getElementById('root')!
      )}

      <div className="min-h-screen bg-[#0f0f0f] text-[#f0ece4] pt-15">

        <div className="max-w-6xl mx-auto  grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-8">

          {/* FORM SIDE */}
          <div className="space-y-6">

            <div className="mb-8 border-b border-[#292929] pb-6">
          
          <h1 className="text-3xl font-semibold tracking-tight">
            Invoice Generation Interface
          </h1>

          <p className="mt-2 text-sm text-[#777]">
            Manage the information automatically displayed on your invoices.
          </p>
        </div>

            {/* Invoice Details */}
            <section className="bg-[#161616] border border-[#222] rounded-xl p-6">
              <h2 className="mono text-xs text-amber-400 tracking-widest mb-4 uppercase">
                Invoice Details
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                <div>
                  <label className="text-xs text-[#555] mono block mb-1">
                    Invoice No
                  </label>

                  <input
                    value={data.invoiceNo}
                    onChange={e => set('invoiceNo', e.target.value)}
                    className="w-full bg-[#0f0f0f] border border-[#2a2a2a] rounded px-3 py-2 text-sm text-[#f0ece4] focus:border-amber-400 focus:outline-none transition-colors mono"
                  />
                </div>

                <div>
                  <label className="text-xs text-[#555] mono block mb-1">
                    Date / Time
                  </label>

                  <div className="flex gap-2">
                    <input
                      value={data.dateTime}
                      onChange={e => set('dateTime', e.target.value)}
                      className="flex-1 bg-[#0f0f0f] border border-[#2a2a2a] rounded px-3 py-2 text-sm text-[#f0ece4] focus:border-amber-400 focus:outline-none transition-colors mono"
                    />

                    <button
                      onClick={refreshDateTime}
                      title="Set to now"
                      className="px-3 py-2 border border-[#2a2a2a] rounded text-[#555] hover:border-amber-400 hover:text-amber-400 transition-all text-sm"
                    >
                      ↻
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-xs text-[#555] mono block mb-1">
                    Customer Name
                  </label>

                  <input
                    value={data.customerName}
                    onChange={e => set('customerName', e.target.value)}
                    className="w-full bg-[#0f0f0f] border border-[#2a2a2a] rounded px-3 py-2 text-sm text-[#f0ece4] focus:border-amber-400 focus:outline-none transition-colors mono"
                    placeholder="Customer Name"
                  />
                </div>

                <div>
                  <label className="text-xs text-[#555] mono block mb-1">
                    Customer Mobile
                  </label>

                  <input
                    value={data.customerMobile}
                    onChange={e => set('customerMobile', e.target.value)}
                    className="w-full bg-[#0f0f0f] border border-[#2a2a2a] rounded px-3 py-2 text-sm text-[#f0ece4] focus:border-amber-400 focus:outline-none transition-colors mono"
                    placeholder="+91 XXXXX XXXXX"
                  />
                </div>

              </div>
            </section>

            {/* Line Items */}
            <section className="bg-[#161616] border border-[#222] rounded-xl p-6">

              <div className="flex items-center justify-between mb-4">
                <h2 className="mono text-xs text-amber-400 tracking-widest uppercase">
                  Line Items
                </h2>

                <button
                  onClick={addItem}
                  className="mono text-xs px-3 py-1.5 border border-amber-400 text-amber-400 hover:bg-amber-400 hover:text-black transition-all rounded"
                >
                  + ADD ITEM
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">

                  <thead>
                    <tr className="text-left">
                      <th className="mono text-xs text-[#444] pb-3 font-normal">
                        ITEM / SERVICE
                      </th>

                      <th className="mono text-xs text-[#444] pb-3 font-normal w-20 text-right">
                        QTY
                      </th>

                      <th className="mono text-xs text-[#444] pb-3 font-normal w-28 text-right">
                        RATE (₹)
                      </th>

                      <th className="mono text-xs text-[#444] pb-3 font-normal w-28 text-right">
                        AMOUNT
                      </th>

                      <th className="w-8" />
                    </tr>
                  </thead>

                  <tbody>
                    {data.items.map(item => (
                      <tr
                        key={item.id}
                        className="border-t border-[#1e1e1e]"
                      >
                        <td className="py-2 pr-3">
                          <input
                            value={item.name}
                            onChange={e =>
                              updateItem(item.id, 'name', e.target.value)
                            }
                            className="w-full bg-[#0f0f0f] border border-[#2a2a2a] rounded px-2 py-1.5 text-sm text-[#f0ece4] focus:border-amber-400 focus:outline-none transition-colors"
                            placeholder="Item name or service"
                          />
                        </td>

                        <td className="py-2 pr-3">
                          <input
                            type="number"
                            min="1"
                            value={item.qty}
                            onChange={e =>
                              updateItem(item.id, 'qty', +e.target.value)
                            }
                            className="w-full bg-[#0f0f0f] border border-[#2a2a2a] rounded px-2 py-1.5 text-sm text-right text-[#f0ece4] focus:border-amber-400 focus:outline-none transition-colors mono"
                          />
                        </td>

                        <td className="py-2 pr-3">
                          <input
                            type="number"
                            min="0"
                            value={item.rate}
                            onChange={e =>
                              updateItem(item.id, 'rate', +e.target.value)
                            }
                            className="w-full bg-[#0f0f0f] border border-[#2a2a2a] rounded px-2 py-1.5 text-sm text-right text-[#f0ece4] focus:border-amber-400 focus:outline-none transition-colors mono"
                          />
                        </td>

                        <td className="py-2 pr-3 text-right mono text-[#f0ece4]">
                          ₹{fmt(item.qty * item.rate)}
                        </td>

                        <td className="py-2">
                          {data.items.length > 1 && (
                            <button
                              onClick={() => removeItem(item.id)}
                              className="text-[#444] hover:text-red-400 transition-colors text-lg leading-none"
                            >
                              ×
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>

                </table>
              </div>
            </section>

          </div>

          {/* RECEIPT PREVIEW SIDE */}
          <div className="lg:sticky lg:top-24 lg:self-start">

            <div className="mono text-xs text-[#444] tracking-widest mb-3 uppercase">
              Live Preview
            </div>

            <div
              className="bg-white rounded-lg shadow-2xl overflow-hidden"
              style={{
                maxWidth: '300px',
                margin: '0 auto',
              }}
            >
              {receipt}
            </div>

            <div
              className="flex flex-col gap-2 mt-4"
              style={{
                maxWidth: '300px',
                margin: '12px auto 0',
              }}
            >

              {saveMessage && (
                <p
                  role="status"
                  className="text-center text-[11px] text-amber-300"
                >
                  {saveMessage}
                </p>
              )}

              {/* Print and PDF */}
              <div className="flex gap-2">
                <button
                  onClick={thermalPrint}
                  disabled={settingsLoading}
                  className="flex-1 mono text-xs py-2.5 border border-[#333] text-[#888] hover:border-amber-400 hover:text-amber-400 transition-all rounded"
                >
                  🖨 PRINT
                </button>

                <button
                  onClick={downloadPDF}
                  disabled={saving || settingsLoading}
                  className="flex-1 mono text-xs py-2.5 bg-amber-400 text-black font-semibold hover:bg-amber-300 transition-all rounded disabled:opacity-50"
                >
                  {saving ? '…' : '↓ PDF'}
                </button>
              </div>

              {/* WhatsApp */}
              <button
                onClick={sendReceiptWhatsApp}
                disabled={saving || settingsLoading}
                className="w-full mono text-xs py-2.5 bg-green-600 text-white hover:bg-green-500 transition-all rounded"
              >
                {saving ? 'PREPARING…' : '📱 SEND ON WHATSAPP'}
              </button>

            </div>
          </div>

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
