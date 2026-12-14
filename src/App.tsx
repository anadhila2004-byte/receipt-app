import { useEffect, useMemo, useState } from 'react'

const projectLogo = new URL('./images/logo.png', import.meta.url).href

type DocumentKind = 'invoice' | 'receipt'
type Item = { description: string; quantity: number; price: number; discount: number; tax: number }
type Profile = {
  businessName: string; address: string; phone: string; email: string; website: string
  taxId: string; registration: string; social: string; logo: string
}
type DocumentData = Profile & {
  kind: DocumentKind; number: string; issueDate: string; currency: string
  status: string; customerName: string; customerAddress: string; customerPhone: string
  customerEmail: string; customerTaxId: string; items: Item[]; extraDiscount: number; vatRate: number
  shipping: number; service: number; paid: number; paymentMethod: string; bank: string
  mobileMoney: string; reference: string; instructions: string; notes: string
  receiptType: string; transactionTime: string; thankYou: string; returnPolicy: string
  sourceInvoiceNumber: string; previouslyPaid: number
}

const currencies = [
  ['USD', 'US Dollar'], ['GHS', 'Ghanaian Cedi'], ['GBP', 'British Pound'], ['EUR', 'Euro'],
  ['NGN', 'Nigerian Naira'], ['ZAR', 'South African Rand'], ['KES', 'Kenyan Shilling'],
  ['CAD', 'Canadian Dollar'], ['AUD', 'Australian Dollar'], ['JPY', 'Japanese Yen'],
  ['INR', 'Indian Rupee'], ['CNY', 'Chinese Yuan'], ['CHF', 'Swiss Franc'], ['AED', 'UAE Dirham'],
  ['NZD', 'New Zealand Dollar'], ['BRL', 'Brazilian Real'], ['MXN', 'Mexican Peso'],
  ['SGD', 'Singapore Dollar'], ['XOF', 'West African CFA Franc'], ['XAF', 'Central African CFA Franc'],
  ['UGX', 'Ugandan Shilling'], ['TZS', 'Tanzanian Shilling'], ['RWF', 'Rwandan Franc'],
  ['EGP', 'Egyptian Pound'], ['SAR', 'Saudi Riyal'], ['SEK', 'Swedish Krona'],
  ['NOK', 'Norwegian Krone'], ['DKK', 'Danish Krone'], ['PLN', 'Polish Zloty'],
  ['THB', 'Thai Baht'], ['PHP', 'Philippine Peso'], ['IDR', 'Indonesian Rupiah'],
  ['KRW', 'South Korean Won'], ['TRY', 'Turkish Lira'], ['MAD', 'Moroccan Dirham'],
  ['ETB', 'Ethiopian Birr'], ['ZMW', 'Zambian Kwacha'], ['BWP', 'Botswana Pula'],
  ['MUR', 'Mauritian Rupee'], ['PKR', 'Pakistani Rupee'], ['BDT', 'Bangladeshi Taka'],
] as const
const paymentMethods = ['', 'Bank transfer', 'Cash', 'Mobile Money (MoMo)']
const localDate = (date: Date) => {
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}
const today = localDate(new Date())
const makeNumber = (kind: DocumentKind) => `${kind === 'invoice' ? 'INV' : 'REC'}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
const emptyProfile: Profile = { businessName: '', address: '', phone: '', email: '', website: '', taxId: '', registration: '', social: '', logo: '' }
const newData = (kind: DocumentKind, profile: Profile): DocumentData => ({
  ...profile, kind, number: makeNumber(kind), issueDate: today, currency: 'USD',
  status: 'Draft', customerName: '', customerAddress: '', customerPhone: '', customerEmail: '',
  customerTaxId: '', items: [{ description: '', quantity: 1, price: 0, discount: 0, tax: 0 }],
  extraDiscount: 0, vatRate: 0, shipping: 0, service: 0, paid: 0, paymentMethod: '',
  bank: '', mobileMoney: '', reference: '', instructions: '', notes: '', receiptType: 'Sales Receipt',
  transactionTime: new Date().toTimeString().slice(0, 5), thankYou: '',
  returnPolicy: '', sourceInvoiceNumber: '', previouslyPaid: 0,
})
const money = (value: number, currency: string) => {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: new Intl.NumberFormat(undefined, { style: 'currency', currency }).resolvedOptions().maximumFractionDigits }).format(value) }
  catch { return `${currency} ${value.toFixed(2)}` }
}
const numberInput = (value: number) => Number.isFinite(value) && value >= 0 ? value : 0

function calculateTotals(data: DocumentData | null) {
  const items = data?.items ?? []
  const subtotal = items.reduce((sum, item) => sum + numberInput(item.quantity) * numberInput(item.price), 0)
  const itemDiscount = items.reduce((sum, item) => sum + Math.min(numberInput(item.discount), numberInput(item.quantity) * numberInput(item.price)), 0)
  const discount = Math.min(numberInput(data?.extraDiscount ?? 0), Math.max(0, subtotal - itemDiscount))
  const taxableFraction = subtotal > itemDiscount ? (subtotal - itemDiscount - discount) / (subtotal - itemDiscount) : 0
  const tax = items.reduce((sum, item) => {
    const base = Math.max(0, numberInput(item.quantity) * numberInput(item.price) - numberInput(item.discount))
    return sum + base * taxableFraction * numberInput(item.tax) / 100
  }, 0)
  const vat = Math.max(0, subtotal - itemDiscount - discount) * numberInput(data?.vatRate ?? 0) / 100
  const total = Math.max(0, subtotal - itemDiscount - discount + tax + vat + numberInput(data?.shipping ?? 0) + numberInput(data?.service ?? 0))
  const balance = total - numberInput(data?.paid ?? 0) - numberInput(data?.previouslyPaid ?? 0)
  return { subtotal, itemDiscount, discount, tax, vat, total, balance }
}

function App() {
  const [data, setData] = useState<DocumentData | null>(null)
  const [profile, setProfile] = useState<Profile>(() => {
    try { return { ...emptyProfile, ...JSON.parse(localStorage.getItem('ledgerly-business-profile') || '{}') } }
    catch { return emptyProfile }
  })
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [showReceiptDetails, setShowReceiptDetails] = useState(false)
  const [linkedInvoice, setLinkedInvoice] = useState<DocumentData | null>(null)

  const totals = useMemo(() => calculateTotals(data), [data])

  const update = (key: keyof DocumentData, value: string | number) => setData(current => current ? { ...current, [key]: value } : current)
  const updateItem = (index: number, key: keyof Item, value: string | number) => setData(current => current ? {
    ...current, items: current.items.map((item, itemIndex) => {
      if (itemIndex !== index) return item
      const updated = { ...item, [key]: value }
      if (key === 'quantity' || key === 'price' || key === 'discount') {
        updated.discount = Math.min(numberInput(updated.discount), numberInput(updated.quantity) * numberInput(updated.price))
      }
      return updated
    }),
  } : current)
  const start = (kind: DocumentKind) => {
    setData(newData(kind, profile))
    setShowReceiptDetails(false)
    setLinkedInvoice(null)
    setNotice('')
  }
  const updateQuickReceiptAmount = (value: string) => {
    const amount = numberInput(Number(value))
    setData(current => {
      if (!current) return current
      if (current.sourceInvoiceNumber) return { ...current, paid: amount }
      const firstItem = current.items[0] ?? { description: '', quantity: 1, price: 0, discount: 0, tax: 0 }
      return {
        ...current,
        paid: amount,
        items: [{ ...firstItem, quantity: 1, price: amount, discount: 0, tax: 0 }, ...current.items.slice(1)],
      }
    })
  }
  const createReceiptFromInvoice = () => {
    if (!data || data.kind !== 'invoice') return
    const outstanding = Math.max(0, totals.balance)
    const invoicePaid = numberInput(data.paid)
    const alreadySettled = outstanding === 0
    if (alreadySettled && invoicePaid <= 0) {
      setNotice('This invoice has no recorded payment amount. Update the amount paid first, or start a standalone receipt.')
      return
    }
    const invoice = data
    setLinkedInvoice(alreadySettled ? null : invoice)
    setData({
      ...invoice,
      kind: 'receipt',
      number: makeNumber('receipt'),
      issueDate: today,
      status: 'Draft',
      receiptType: 'Payment Receipt',
      transactionTime: new Date().toTimeString().slice(0, 5),
      paymentMethod: '',
      paid: alreadySettled ? invoicePaid : outstanding,
      reference: '',
      notes: '',
      bank: '',
      mobileMoney: '',
      instructions: '',
      thankYou: '',
      returnPolicy: '',
      sourceInvoiceNumber: invoice.number,
      previouslyPaid: alreadySettled ? 0 : invoicePaid,
      items: invoice.items.map(item => ({ ...item })),
    })
    setShowReceiptDetails(false)
    setNotice('Invoice details copied. Confirm the amount received and choose the payment method.')
  }
  const recordReceiptPayment = () => {
    if (!linkedInvoice || !data || data.kind !== 'receipt') return
    const validationMessage = validateDocument(data)
    if (validationMessage) { setNotice(validationMessage); return }
    const invoiceTotals = calculateTotals(linkedInvoice)
    const previouslyPaid = numberInput(linkedInvoice.paid)
    const received = Math.min(numberInput(data.paid), Math.max(0, invoiceTotals.total - previouslyPaid))
    const paid = previouslyPaid + received
    const status = paid >= invoiceTotals.total ? 'Paid' : paid > 0 ? 'Partially Paid' : linkedInvoice.status
    setData({ ...linkedInvoice, paid, status })
    setLinkedInvoice(null)
    setShowReceiptDetails(false)
    setNotice(`Payment of ${money(received, linkedInvoice.currency)} recorded. Remaining balance: ${money(Math.max(0, invoiceTotals.total - paid), linkedInvoice.currency)}.`)
  }
  const backHome = () => {
    if (data && !window.confirm('Leave this document? Unsaved document details will be lost.')) return
    setData(null)
    setLinkedInvoice(null)
    setShowReceiptDetails(false)
    setNotice('')
  }
  const saveProfile = () => {
    if (!data) return
    const next = { businessName: data.businessName, address: data.address, phone: data.phone, email: data.email, website: data.website, taxId: data.taxId, registration: data.registration, social: data.social, logo: data.logo }
    try {
      localStorage.setItem('ledgerly-business-profile', JSON.stringify(next))
      setProfile(next)
      setNotice('Business profile saved on this device.')
    } catch (error) {
      console.error('Business profile could not be saved', error)
      setNotice('Could not save your business profile. Check available browser storage and try again.')
    }
  }
  const clear = () => {
    if (window.confirm('Clear this document? Any information not saved in your business profile will be lost.')) {
      setData(null); setLinkedInvoice(null); setShowReceiptDetails(false); setNotice('')
    }
  }
  const shareText = () => {
    if (!data) return ''
    const customer = data.customerName ? ` for ${data.customerName}` : ''
    if (data.kind === 'receipt') {
      const label = data.receiptType === 'Refund Receipt' ? 'Refunded' : 'Received'
      return `${data.receiptType} ${data.number} — ${label} ${money(data.paid, data.currency)}${customer}${data.sourceInvoiceNumber ? ` for invoice ${data.sourceInvoiceNumber}` : ''}.`
    }
    return `Invoice ${data.number} — ${money(totals.total, data.currency)}${customer}.`
  }
  const shareWhatsApp = () => window.open(`https://wa.me/?text=${encodeURIComponent(shareText())}`, '_blank', 'noopener,noreferrer')
  const emailDocument = () => {
    if (!data?.customerEmail) { setNotice('Add a customer email address before preparing an email.'); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.customerEmail)) { setNotice('Enter a valid customer email address before preparing an email.'); return }
    const subject = `${data.kind === 'invoice' ? 'Invoice' : data.receiptType} ${data.number}`
    const body = `${shareText()}\n\n${data.notes ? `${data.notes}\n\n` : ''}Please find your ${data.kind} attached. Download the PDF first, then attach it to this email.`
    window.location.href = `mailto:${encodeURIComponent(data.customerEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    setNotice('Your email app is opening. Attach the downloaded PDF to send the document.')
  }
  const printDocument = () => {
    if (!data) return
    const validationMessage = validateDocument(data)
    if (validationMessage) { setNotice(validationMessage); return }
    const style = document.createElement('style')
    style.id = 'document-print-settings'
    style.textContent = '@page { size: A4 portrait; margin: 8mm; }'
    document.getElementById('document-print-settings')?.remove()
    document.head.appendChild(style)
    window.addEventListener('afterprint', () => style.remove(), { once: true })
    window.print()
  }
  const downloadPdf = async () => {
    const element = document.getElementById('document-preview')
    if (!element || !data) return
    const validationMessage = validateDocument(data)
    if (validationMessage) { setNotice(validationMessage); return }
    setBusy(true); setNotice('')
    try {
      const { default: html2pdf } = await import('html2pdf.js')
      await html2pdf().set({
        margin: [8, 8, 8, 8],
        filename: `${data.number}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
          onclone: (clonedDocument: Document) => clonedDocument.getElementById('document-preview')?.classList.add('pdf-export'),
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      }).from(element).save()
    } catch (error) {
      console.error('PDF generation failed', error)
      setNotice('PDF could not be generated. Try printing the document instead.')
    } finally { setBusy(false) }
  }

  if (!data) return <Home onStart={start} />
  const balanceLabel = totals.balance < 0 ? 'Change due' : data.sourceInvoiceNumber ? 'Invoice balance due' : 'Balance due'
  const cumulativePaid = numberInput(data.paid) + numberInput(data.previouslyPaid)
  const paidStatus = totals.total > 0 && cumulativePaid >= totals.total ? 'Paid' : cumulativePaid > 0 ? 'Partially Paid' : 'Unpaid'

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand brand-button" onClick={backHome} aria-label="Return to DocGen home"><img className="brand-logo" src={projectLogo} alt="" /></button>
        <div className="topbar-right">
          <span className="local-badge"><span /> Saved locally, no account</span>
          {linkedInvoice && data.kind === 'receipt' && <button className="button button-quiet return-invoice-button" onClick={recordReceiptPayment}>Record payment to invoice</button>}
          <button className="button button-quiet" onClick={clear}>Clear document</button>
        </div>
      </header>
      <main className="workspace">
        <section className="editor">
          <div className="editor-heading">
            <button className="back-link" onClick={backHome}>← All documents</button>
            <div className="heading-row"><div><p className="eyebrow">DOCUMENT STUDIO</p><h1>Create your {data.kind}</h1></div><span className="step-pill">01 <span>/</span> 02</span></div>
            <p className="muted">Add your details. Your document updates as you type.</p>
          </div>
          {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss">×</button></div>}
          <div className="form-scroll">
            {data.kind === 'receipt' && <button className="details-toggle" aria-expanded={showReceiptDetails} aria-controls="receipt-full-details" onClick={() => setShowReceiptDetails(value => !value)}>
              <span>{showReceiptDetails ? 'Back to quick receipt' : 'More details'}</span>
              <small>{showReceiptDetails ? 'Keep it simple' : 'Taxes, items, business profile and notes'}</small>
              <b>{showReceiptDetails ? '↑' : '＋'}</b>
            </button>}
            {data.kind === 'receipt' && !showReceiptDetails && <>
              <div className="quick-receipt-meta"><span>RECEIPT <b>{data.number}</b></span><span>{formatDate(data.issueDate)}</span></div>
              <FormSection title={linkedInvoice ? 'Record a payment' : data.sourceInvoiceNumber ? 'Payment receipt' : 'Quick receipt'} hint={data.sourceInvoiceNumber ? 'Invoice details are already filled in' : 'Just the essentials'}>
                <div className="field-grid">
                  <Field label="Business name" value={data.businessName} onChange={v => update('businessName', v)} placeholder="Your business name" />
                  <SelectField label="Currency" value={data.currency} options={currencies.map(([code, name]) => ({ value: code, label: `${code} — ${name}` }))} onChange={v => update('currency', v)} />
                  <Field label="Customer name" value={data.customerName} onChange={v => update('customerName', v)} placeholder="Customer name" optional wide />
                  {data.sourceInvoiceNumber ? <div className="invoice-source-card field-wide">
                    <span><small>FROM INVOICE</small><strong>{data.sourceInvoiceNumber}</strong></span>
                    <span><small>{linkedInvoice ? 'OUTSTANDING' : 'INVOICE TOTAL'}</small><strong>{money(linkedInvoice ? Math.max(0, totals.total - data.previouslyPaid) : totals.total, data.currency)}</strong></span>
                    <small>{data.items.length} invoice item{data.items.length === 1 ? '' : 's'} copied</small>
                  </div> : <>
                    <label className="field field-wide"><span>What was sold?</span><input value={data.items[0]?.description ?? ''} onChange={e => updateItem(0, 'description', e.target.value)} placeholder="Product or service" /></label>
                  </>}
                  <Field label={data.receiptType === 'Refund Receipt' ? 'Amount refunded' : 'Amount received'} type="number" min="0" step="any" value={data.paid} onChange={updateQuickReceiptAmount} />
                  <SelectField label="Payment method" value={data.paymentMethod} options={paymentMethods} onChange={v => update('paymentMethod', v)} />
                  <Field label="Payment reference" value={data.reference} onChange={v => update('reference', v)} placeholder="Optional" optional wide />
                </div>
                <div className="quick-receipt-summary"><span>{linkedInvoice ? 'Balance after payment' : 'Receipt total'}<strong>{money(linkedInvoice ? Math.max(0, totals.balance) : totals.total, data.currency)}</strong></span><span>Payment status<strong>{paidStatus}</strong></span></div>
                <button className="button button-primary quick-download" onClick={downloadPdf} disabled={busy}>{busy ? 'Preparing receipt…' : '↓  Create receipt PDF'}</button>
              </FormSection>
            </>}
            {(data.kind === 'invoice' || showReceiptDetails) && <div id="receipt-full-details">
            <FormSection title="Your business" hint="Your details appear on the document">
              <div className="field-grid">
                <Field label="Business name" value={data.businessName} onChange={v => update('businessName', v)} placeholder="e.g. Northstar Studio" />
                <Field label="Phone" value={data.phone} onChange={v => update('phone', v)} placeholder="+1 (555) 000-0000" />
                <Field label="Business email" value={data.email} onChange={v => update('email', v)} placeholder="hello@business.com" type="email" />
                <Field label="Website" value={data.website} onChange={v => update('website', v)} placeholder="www.business.com" optional />
                <Field label="Address" value={data.address} onChange={v => update('address', v)} placeholder="Street, city, country" wide />
                <Field label="Tax ID" value={data.taxId} onChange={v => update('taxId', v)} placeholder="Tax identification number" optional />
                <Field label="Registration no." value={data.registration} onChange={v => update('registration', v)} placeholder="Business registration" optional />
                <Field label="Social / other contact" value={data.social} onChange={v => update('social', v)} placeholder="@handle or other contact" optional wide />
              </div>
              <label className="upload-field"><span className="upload-icon">↑</span><span><b>{data.logo ? 'Change logo' : 'Add a business logo'}</b><small>PNG, JPG, SVG · up to 2 MB</small></span><input type="file" accept="image/png,image/jpeg,image/svg+xml" onChange={e => {
                const file = e.target.files?.[0]
                if (!file) return
                if (file.size > 2 * 1024 * 1024) { setNotice('Logo must be 2 MB or smaller.'); return }
                if (!['image/png', 'image/jpeg', 'image/svg+xml'].includes(file.type)) { setNotice('Choose a PNG, JPG, or SVG image for your logo.'); return }
                const reader = new FileReader()
                reader.onload = () => update('logo', String(reader.result))
                reader.onerror = () => setNotice('Could not read the logo file. Please try another image.')
                reader.readAsDataURL(file)
              }} /></label>
              {data.logo && <button className="text-button remove-logo" onClick={() => update('logo', '')}>Remove logo</button>}
              <button className="text-button save-profile" onClick={saveProfile}>Save business details on this device ↗</button>
            </FormSection>

            <FormSection title={data.kind === 'invoice' ? 'Invoice details' : 'Receipt details'}>
              <div className="field-grid">
                <Field label={data.kind === 'invoice' ? 'Invoice number' : 'Receipt number'} value={data.number} onChange={v => update('number', v)} />
                {data.kind === 'invoice' ? <SelectField label="Status" value={data.status} options={['Proforma', 'Draft', 'Sent', 'Partially Paid', 'Paid']} onChange={v => update('status', v)} /> :
                  <SelectField label="Receipt type" value={data.receiptType} options={['Sales Receipt', 'Payment Receipt', 'Refund Receipt']} onChange={v => update('receiptType', v)} />}
                <Field label={data.kind === 'invoice' ? 'Issued date' : 'Transaction date'} value={data.issueDate} type="date" onChange={v => update('issueDate', v)} />
                {data.kind === 'receipt' && <Field label="Transaction time" value={data.transactionTime} type="time" onChange={v => update('transactionTime', v)} />}
                <SelectField label="Currency" value={data.currency} options={currencies.map(([code, name]) => ({ value: code, label: `${code} — ${name}` }))} onChange={v => update('currency', v)} wide />
                <Field label="Payment reference" value={data.reference} onChange={v => update('reference', v)} placeholder="Transaction ID or reference" optional wide />
              </div>
            </FormSection>

            <FormSection title="Customer" hint={data.kind === 'receipt' ? 'Optional for receipts' : undefined}>
              <div className="field-grid">
                <Field label="Customer / company name" value={data.customerName} onChange={v => update('customerName', v)} placeholder="Customer name" wide />
                <Field label="Email" value={data.customerEmail} onChange={v => update('customerEmail', v)} placeholder="customer@email.com" type="email" />
                <Field label="Phone" value={data.customerPhone} onChange={v => update('customerPhone', v)} placeholder="Phone number" />
                <Field label="Address" value={data.customerAddress} onChange={v => update('customerAddress', v)} placeholder="Customer address" wide optional />
                <Field label="Customer tax ID" value={data.customerTaxId} onChange={v => update('customerTaxId', v)} placeholder="Tax identification number" optional wide />
              </div>
            </FormSection>

            <FormSection title="Items & services" hint="Add each product or service">
              <div className="items-editor">
                {data.items.map((item, index) => <div className="item-edit-card" key={index}>
                  <div className="item-edit-head"><span>ITEM {String(index + 1).padStart(2, '0')}</span>{data.items.length > 1 && <button className="icon-button" onClick={() => setData(current => current ? { ...current, items: current.items.filter((_, i) => i !== index) } : current)} aria-label={`Remove item ${index + 1}`}>×</button>}</div>
                  <label className="field field-wide"><span>Description</span><input value={item.description} onChange={e => updateItem(index, 'description', e.target.value)} placeholder="Product or service name" /></label>
                  <div className="field-grid item-fields">
                    <Field label="Quantity" type="number" min="0" value={item.quantity} onChange={v => updateItem(index, 'quantity', numberInput(Number(v)))} />
                    <Field label="Unit price" type="number" min="0" step="any" value={item.price} onChange={v => updateItem(index, 'price', numberInput(Number(v)))} />
                    <Field label="Discount" type="number" min="0" step="any" value={item.discount} onChange={v => updateItem(index, 'discount', numberInput(Number(v)))} optional />
                    <Field label="Item tax / VAT %" type="number" min="0" step="any" value={item.tax} onChange={v => updateItem(index, 'tax', numberInput(Number(v)))} optional />
                  </div>
                  <div className="item-line-total">Line total <strong>{money(Math.max(0, item.quantity * item.price - item.discount) * (1 + item.tax / 100), data.currency)}</strong></div>
                </div>)}
              </div>
              <button className="add-item" onClick={() => setData(current => current ? { ...current, items: [...current.items, { description: '', quantity: 1, price: 0, discount: 0, tax: 0 }] } : current)}>＋ Add another item</button>
            </FormSection>

            <FormSection title="Payment & totals">
              <div className="field-grid">
                {data.kind === 'invoice' ?
                  <SelectField label="Accepted payment method" value={data.paymentMethod} options={paymentMethods} onChange={v => update('paymentMethod', v)} optional /> :
                  <SelectField label="Payment method" value={data.paymentMethod} options={paymentMethods} onChange={v => update('paymentMethod', v)} />}
                <Field label={data.kind === 'receipt' ? data.receiptType === 'Refund Receipt' ? 'Amount refunded' : 'Amount received' : 'Amount paid'} type="number" min="0" step="any" value={data.paid} onChange={v => update('paid', numberInput(Number(v)))} />
                <Field label="Additional discount (pre-tax)" type="number" min="0" step="any" value={data.extraDiscount} onChange={v => update('extraDiscount', numberInput(Number(v)))} optional />
                <Field label="VAT (%)" type="number" min="0" step="any" value={data.vatRate} onChange={v => update('vatRate', numberInput(Number(v)))} optional />
                <Field label="Shipping / delivery" type="number" min="0" step="any" value={data.shipping} onChange={v => update('shipping', numberInput(Number(v)))} optional />
                <Field label="Service charge" type="number" min="0" step="any" value={data.service} onChange={v => update('service', numberInput(Number(v)))} optional />
                <Field label="Bank details" value={data.bank} onChange={v => update('bank', v)} placeholder="Account name, number, bank" optional />
                <Field label="Mobile Money details" value={data.mobileMoney} onChange={v => update('mobileMoney', v)} placeholder="Provider and payment number" optional />
                <Field label="Payment instructions" value={data.instructions} onChange={v => update('instructions', v)} placeholder="How to complete payment" optional wide />
              </div>
              <div className="totals-mini"><span>Subtotal</span><b>{money(totals.subtotal, data.currency)}</b><span>Discounts</span><b>−{money(totals.itemDiscount + totals.discount, data.currency)}</b><span>Item tax / VAT</span><b>{money(totals.tax, data.currency)}</b>{totals.vat > 0 && <><span>VAT ({data.vatRate}%)</span><b>{money(totals.vat, data.currency)}</b></>}<strong>Total</strong><strong>{money(totals.total, data.currency)}</strong><strong>{data.kind === 'receipt' ? 'Payment status' : 'Balance due'}</strong><strong>{data.kind === 'receipt' ? paidStatus : money(Math.max(0, totals.balance), data.currency)}</strong></div>
            </FormSection>

            <FormSection title={data.kind === 'invoice' ? 'Notes & terms' : 'Message & policy'}>
              {data.kind === 'receipt' && <><Field label="Thank-you message" value={data.thankYou} onChange={v => update('thankYou', v)} optional wide /><div className="spacer" /><Field label="Return policy" value={data.returnPolicy} onChange={v => update('returnPolicy', v)} optional wide /></>}
              <div className="spacer" /><Field label={data.kind === 'invoice' ? 'Notes / terms and conditions' : 'Additional notes'} value={data.notes} onChange={v => update('notes', v)} placeholder="Add any helpful details..." optional wide />
            </FormSection>

            </div>}
            {(data.kind === 'invoice' || showReceiptDetails) && <div className="mobile-actions"><button className="button button-primary" onClick={downloadPdf} disabled={busy}>{busy ? 'Preparing PDF…' : 'Download PDF'}</button><button className="button button-secondary" onClick={printDocument}>Print</button></div>}
          </div>
        </section>

        <section className="preview-area">
          <div className="preview-toolbar"><div><p className="eyebrow">LIVE PREVIEW</p><span>Changes appear instantly</span></div><div className="preview-actions">{data.kind === 'invoice' && <button className="button button-secondary create-receipt-button" onClick={createReceiptFromInvoice}>Create receipt</button>}<button className="button button-secondary print-button" onClick={printDocument}>⎙ <span>Print</span></button><button className="button button-primary" onClick={downloadPdf} disabled={busy}>{busy ? 'Preparing…' : <>↓ <span>{data.kind === 'receipt' ? 'Download receipt' : 'Download PDF'}</span></>}</button><button className="icon-button more-button" title="More sharing options" onClick={() => document.getElementById('share-menu')?.classList.toggle('open')}>···</button><div className="share-menu" id="share-menu"><button onClick={shareWhatsApp}>Share via WhatsApp</button><button onClick={emailDocument}>Prepare email</button><button disabled title="Secure publishing requires a backend service">Create secure document link <small>Backend required</small></button></div></div></div>
          <div className="preview-canvas">
            <article id="document-preview" className={`document-preview${data.kind === 'receipt' ? ' receipt-preview' : ''}`}>
              {data.kind === 'receipt' ? <ReceiptLayout data={data} /> : <>
              <div className="doc-topline" />
              <div className={`doc-header${data.logo ? ' doc-header-logo-upper-right' : ''}`}>
                <div className="doc-header-content">
                  <div className="doc-title"><span>{data.kind === 'invoice' ? 'Sales Invoice' : data.receiptType}</span><em className={`status status-${(data.kind === 'invoice' ? data.status : paidStatus).toLowerCase().replace(' ', '-')}`}>{data.kind === 'invoice' ? data.status : paidStatus}</em></div>
                  {(data.businessName || data.address || data.phone || data.email || data.website || data.taxId || data.registration || data.social) && <div className="doc-company">
                  <div>
                    {data.businessName && <h2>{data.businessName}</h2>}
                    {data.address && <p>{data.address}</p>}
                    {[data.phone, data.email, data.website].filter(Boolean).length > 0 && <p>{[data.phone, data.email, data.website].filter(Boolean).join(' · ')}</p>}
                    {data.taxId && <p>Tax ID: {data.taxId}</p>}
                    {data.registration && <p>Reg. no: {data.registration}</p>}
                    {data.social && <p>{data.social}</p>}
                  </div>
                  </div>}
                </div>
                {data.logo && <img className="doc-logo doc-header-logo" src={data.logo} alt="Business logo" />}
              </div>
              <div className="doc-rule" />
              <div className="doc-meta">
                <div className="meta-dates">
                  <div><small>{data.kind === 'invoice' ? 'INVOICE NUMBER' : 'RECEIPT NUMBER'}</small><span>{data.number}</span></div>
                  <div><small>ISSUED DATE</small><span>{formatDate(data.issueDate)}</span></div>
                  <div><small>CURRENCY</small><span>{data.currency}</span></div>
                  {data.sourceInvoiceNumber && <div><small>INVOICE</small><span>{data.sourceInvoiceNumber}</span></div>}
                  {data.reference && <div><small>PAYMENT REFERENCE</small><span>{data.reference}</span></div>}
                </div>
              </div>
              <div className="doc-layout">
                <aside className="doc-sidebar">
                  {(data.customerName || data.customerAddress || data.customerEmail || data.customerPhone || data.customerTaxId) && <div className="doc-customer">
                    <small>{data.kind === 'invoice' ? 'BILL TO' : 'CUSTOMER'}</small>
                    {data.customerName && <strong>{data.customerName}</strong>}
                    {data.customerAddress && <span>{data.customerAddress}</span>}
                    {data.customerEmail && <span>{data.customerEmail}</span>}
                    {data.customerPhone && <span>{data.customerPhone}</span>}
                    {data.customerTaxId && <span>Tax ID: {data.customerTaxId}</span>}
                  </div>}
                  {(data.paymentMethod || data.bank || data.mobileMoney || data.instructions) && <div className="doc-payment">
                    {data.paymentMethod && <p><small>{data.kind === 'invoice' ? 'ACCEPTED PAYMENT METHOD' : 'PAYMENT METHOD'}</small><span>{data.paymentMethod}</span></p>}
                    {data.bank && <p><small>BANK DETAILS</small><span>{data.bank}</span></p>}
                    {data.mobileMoney && <p><small>MOBILE MONEY</small><span>{data.mobileMoney}</span></p>}
                    {data.instructions && <p><small>PAYMENT INSTRUCTIONS</small><span>{data.instructions}</span></p>}
                  </div>}
                </aside>
                <div className="doc-main">
                  <table className="doc-items">
                    <thead><tr><th>ITEMS</th><th>QTY</th><th className="align-right">SUBTOTAL</th></tr></thead>
                    <tbody>{data.items.filter(item => item.description || item.price || item.discount).map((item, i) => <tr key={i}>
                      <td><span className="doc-item-name">{item.description || 'Item'}</span><small className="doc-item-detail">{money(item.price, data.currency)} each{item.discount > 0 ? ` · Discount ${money(item.discount, data.currency)}` : ''}{item.tax > 0 ? ` · Tax ${item.tax}%` : ''}</small></td>
                      <td>{item.quantity}</td>
                      <td className="align-right">{money(Math.max(0, item.quantity * item.price - item.discount) * (1 + item.tax / 100), data.currency)}</td>
                    </tr>)}</tbody>
                  </table>
                  <div className="doc-summary-wrap">
                    <div className="doc-summary">
                      <div><span>Subtotal</span><b>{money(totals.subtotal, data.currency)}</b></div>
                      {totals.itemDiscount > 0 && <div><span>Item discounts</span><b>−{money(totals.itemDiscount, data.currency)}</b></div>}
                      {totals.discount > 0 && <div><span>Additional discount (pre-tax)</span><b>−{money(totals.discount, data.currency)}</b></div>}
                      {totals.tax > 0 && <div><span>Item tax / VAT</span><b>{money(totals.tax, data.currency)}</b></div>}
                      {totals.vat > 0 && <div><span>VAT ({data.vatRate}%)</span><b>{money(totals.vat, data.currency)}</b></div>}
                      {data.shipping > 0 && <div><span>Shipping / delivery</span><b>{money(data.shipping, data.currency)}</b></div>}
                      {data.service > 0 && <div><span>Service charge</span><b>{money(data.service, data.currency)}</b></div>}
                      <div className="grand-total"><span>Total</span><b>{money(totals.total, data.currency)}</b></div>
                      {data.previouslyPaid > 0 && <div><span>Previous payments</span><b>{money(data.previouslyPaid, data.currency)}</b></div>}
                      {numberInput(data.paid) > 0 && <div><span>Amount paid</span><b>{money(data.paid, data.currency)}</b></div>}
                      <div className="balance-row"><span>{balanceLabel}</span><b>{money(Math.abs(totals.balance), data.currency)}</b></div>
                    </div>
                  </div>
                </div>
              </div>
              {data.notes && <div className="doc-notes"><p><small>NOTES &amp; TERMS</small><span>{data.notes}</span></p></div>}
              {data.businessName && <footer className="doc-footer">
                {data.businessName && <>Thank you for choosing {data.businessName}.</>}
              </footer>}
              </>}
            </article>
          </div>
          <div className="preview-footnote"><span>◈</span> This document is a preview. Review all details before sharing.</div>
          <div className="share-mobile"><button onClick={shareWhatsApp}>WhatsApp</button><button onClick={emailDocument}>Email</button></div>
        </section>
      </main>
    </div>
  )
}

function formatDate(value: string) {
  if (!value) return '—'
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' }).format(date)
}

function validateDocument(data: DocumentData) {
  if (!data.businessName.trim()) return 'Add your business name before exporting or printing.'
  if (!data.number.trim()) return 'Add a document number before exporting or printing.'
  if (!data.issueDate) return `${data.kind === 'invoice' ? 'Add the issued' : 'Add a transaction'} date before exporting or printing.`
  if (data.kind === 'invoice' && !data.customerName.trim()) return 'Add a customer name before exporting or printing this invoice.'
  if (data.kind === 'receipt' && numberInput(data.paid) <= 0) return 'Enter an amount received before exporting or printing this receipt.'
  if (data.kind === 'receipt' && !data.paymentMethod) return 'Choose a payment method before exporting or printing this receipt.'
  const describedItems = data.items.filter(item => item.description.trim())
  if (describedItems.length === 0) return 'Add at least one described item or service before exporting or printing.'
  if (describedItems.some(item => numberInput(item.quantity) <= 0)) return 'Each item must have a quantity greater than zero.'
  return ''
}

function ReceiptLayout({ data }: { data: DocumentData }) {
  const receiptAmount = numberInput(data.paid)
  const lineItems = data.items.filter(item => item.description.trim())
  const description = lineItems.map(item => item.description.trim()).join(', ')

  return <>
    <header className="receipt-heading">
      {data.logo && <img className="receipt-logo" src={data.logo} alt="Business logo" />}
      <div className="receipt-business">
        <h2>{data.businessName || 'Business name'}</h2>
        {[data.address, [data.phone, data.email].filter(Boolean).join(' · ')].filter(Boolean).map(line => <p key={line}>{line}</p>)}
      </div>
      <div className="receipt-number"><small>RECEIPT NO.</small><strong>{data.number}</strong></div>
    </header>
    <h3 className="receipt-title">{data.receiptType === 'Sales Receipt' ? 'Official Receipt' : data.receiptType}</h3>
    <div className="receipt-date"><span>Date</span><strong>{formatDate(data.issueDate)}</strong></div>
    <div className="receipt-entry">
      <span>Received from</span>
      <strong>{data.customerName || ' '}</strong>
    </div>
    {data.sourceInvoiceNumber && <div className="receipt-entry">
      <span>Invoice no.</span>
      <strong>{data.sourceInvoiceNumber}</strong>
    </div>}
    <div className="receipt-amount-row">
      <span>{data.receiptType === 'Refund Receipt' ? 'The sum refunded' : 'The sum of'}</span>
      <strong>{money(receiptAmount, data.currency)}</strong>
    </div>
    <div className="receipt-entry receipt-description">
      <span>In respect of</span>
      <strong>{description || ' '}</strong>
    </div>
    <div className="receipt-payment-row">
      <span>Payment method</span>
      <strong>{data.paymentMethod || ' '}</strong>
      {data.reference && <span className="receipt-reference">Reference: {data.reference}</span>}
    </div>
    {data.notes && <div className="receipt-notes"><span>Notes</span><p>{data.notes}</p></div>}
    <div className="receipt-bottom">
      <div className="receipt-signature"><span>Signature</span></div>
    </div>
    {data.thankYou && <footer className="receipt-thanks">{data.thankYou}</footer>}
  </>
}

function Home({ onStart }: { onStart: (kind: DocumentKind) => void }) {
  return <div className="home">
    <header className="topbar home-topbar"><button className="brand brand-button" aria-label="DocGen home"><img className="brand-logo" src={projectLogo} alt="" /></button><span className="local-badge"><span /> Free to use · No account needed</span></header>
    <main className="hero">
      <div className="hero-copy"><span className="hero-kicker"><span>✦</span> YOUR BUSINESS, BEAUTIFULLY BILLED</span><h1>Good business<br />deserves <em>great</em><br />paperwork.</h1><p>Create polished invoices and receipts in minutes. Simple to fill out, lovely to look at, and ready to send.</p><div className="hero-actions"><button className="button button-primary large-button" onClick={() => onStart('invoice')}>Create an invoice <span>↗</span></button><button className="button button-secondary large-button" onClick={() => onStart('receipt')}>Create a receipt <span>↗</span></button></div><div className="hero-trust"><span>✓ No sign-up</span><span>✓ Private by design</span><span>✓ Print or save as PDF</span></div></div>
      <div className="hero-art" aria-hidden="true"><div className="art-glow" /><div className="paper-back"><div /><div /><div /><div /></div><div className="paper-front"><div className="paper-top"><span className="mini-logo">D</span><span className="mini-invoice">INVOICE<br /><b>INV-2408-001</b></span></div><div className="paper-line wide" /><div className="paper-details"><div /><div /></div><div className="paper-table"><i /><i /><i /><i /><i /><i /></div><div className="paper-total"><span>TOTAL DUE</span><b>$2,450.00</b></div><div className="paper-stamp">READY TO SEND <span>✓</span></div></div><span className="float-star star-one">✳</span><span className="float-star star-two">✦</span><div className="float-chip">Made for the way<br />you do business <span>↗</span></div></div>
      <div className="home-benefits"><div><span className="benefit-icon">✳</span><b>Looks the part</b><small>Professional templates for every business.</small></div><div><span className="benefit-icon">↗</span><b>Maths, handled</b><small>Totals and taxes calculate automatically.</small></div><div><span className="benefit-icon">⌂</span><b>Yours to keep</b><small>Your details stay in your browser.</small></div></div>
    </main>
    <footer className="home-footer"><span>© 2026 DocGen</span><span>Thoughtful tools for independent business.</span><span>Works in your browser. No account required.</span></footer>
  </div>
}

function FormSection({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return <section className="form-section"><div className="section-title"><h2>{title}</h2>{hint && <span>{hint}</span>}</div>{children}</section>
}
function Field({ label, value, onChange, type = 'text', placeholder, optional, wide, min, step }: {
  label: string; value: string | number; onChange: (value: string) => void; type?: string
  placeholder?: string; optional?: boolean; wide?: boolean; min?: string; step?: string
}) {
  const numeric = type === 'number'
  const [numberDraft, setNumberDraft] = useState(String(value))
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (numeric && !focused) setNumberDraft(String(value))
  }, [focused, numeric, value])
  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    let next = event.target.value
    if (numeric) {
      next = next.replace(/,/g, '.')
      if (next !== '' && !/^\d*\.?\d*$/.test(next)) return
      next = next.replace(/^0+(?=\d)/, '')
      setNumberDraft(next)
    }
    onChange(next)
  }
  return <label className={`field ${wide ? 'field-wide' : ''}`}><span>{label}{optional && <i> · optional</i>}</span><input type={numeric ? 'text' : type} inputMode={numeric ? (step === 'any' ? 'decimal' : 'numeric') : undefined} value={numeric ? numberDraft : value} min={numeric ? undefined : min} step={numeric ? undefined : step} placeholder={placeholder} onFocus={e => { if (numeric) { setFocused(true); if (Number(value) === 0) e.currentTarget.select() } }} onBlur={() => setFocused(false)} onChange={handleChange} /></label>
}
function SelectField({ label, value, options, onChange, wide, optional }: { label: string; value: string; options: (string | { value: string; label: string })[]; onChange: (value: string) => void; wide?: boolean; optional?: boolean }) {
  return <label className={`field ${wide ? 'field-wide' : ''}`}><span>{label}{optional && <i> · optional</i>}</span><select value={value} onChange={e => onChange(e.target.value)}>{options.map(option => typeof option === 'string' ? <option key={option} value={option}>{option || 'Select a method'}</option> : <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
}

export default App
