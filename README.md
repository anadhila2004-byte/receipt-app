# DocGen

DocGen is a free, browser-based tool for creating polished invoices and receipts. Fill in your business and customer details, add products or services, review the live document preview, then print or download an A4 PDF.

No account is required. Documents are prepared in your browser and are not uploaded to a DocGen server.

## Features

- Create invoices and sales, payment, and refund receipts.
- Start with a quick receipt or open the additional fields for a more detailed document.
- Create a payment receipt from an invoice and track the remaining balance.
- Add multiple product or service lines with quantities, unit prices, discounts, and item-level tax.
- Add an optional document-wide VAT rate, plus shipping, service charges, and additional discounts.
- Choose from more than 40 currencies, including GHS, USD, GBP, EUR, and NGN.
- Add a business logo (PNG, JPG, or SVG; up to 2 MB). It appears in the upper-right of the document.
- Preview changes as you edit, then print or download the document as an A4 PDF.
- Prepare an invoice or receipt summary for WhatsApp, or open an email draft to send the PDF.
- Save business profile details in the current browser for reuse.

## Getting started

### Requirements

- Node.js 18 or later
- npm

### Install and run

```sh
npm install
npm run dev
```

Open the local address printed by Vite in your terminal.

### Build and preview

```sh
npm run build
npm run preview
```

The build command runs the TypeScript project build before creating production assets in `dist/`.

## Creating a document

### Invoice

1. Select **Create an invoice**.
2. Enter your business details and, optionally, upload a logo.
3. Add invoice dates, customer details, and one or more items or services.
4. Enter any applicable item tax, VAT, discount, shipping, or service charge.
5. Review the totals and live preview, then print or download the PDF.

### Receipt

Select **Create a receipt** for a quick receipt, or choose **More details** to fill in additional business, customer, tax, and note fields. To record a payment against an invoice, use **Create receipt** from the invoice preview.

Payment method choices are **Bank transfer**, **Cash**, and **Mobile Money (MoMo)**. These are labels on the document only; DocGen does not collect or process payments.

## Totals and tax

Totals update automatically as you edit the document. Item-level tax is entered on each item, while the optional **VAT (%)** field applies a document-wide rate to the discounted item subtotal. VAT starts at 0%; DocGen does not assume a Ghanaian or other jurisdiction's tax rate. Confirm the correct rates and tax treatment for your business before issuing a document.

Numeric fields accept non-negative numbers. Decimal values are supported where applicable.

## Required information

Before printing or downloading, DocGen checks that:

- The business name, document number, and issue or transaction date are present.
- Invoices have a customer name and due date.
- Receipts have an amount received and a payment method.
- At least one item has a description, and described items have a quantity greater than zero.
- An invoice due date is not earlier than its issue date.

## Data, privacy, and sharing

- Business profile details are saved only when you choose **Save business details on this device**. They are stored in the browser's local storage on that device.
- An in-progress document is held in the current browser session and is not automatically saved. Save or download important documents before leaving or clearing them.
- WhatsApp sharing opens a prefilled text summary; it does not attach the PDF automatically.
- Email sharing opens your email application with a prepared message. Download the PDF and attach it yourself.
- Secure document links are not available because the app does not currently have a backend service.

## Technology

- React 18
- TypeScript
- Vite
- html2pdf.js for PDF generation

## Project structure

```text
src/
  App.tsx       Application, forms, calculations, and document preview
  main.tsx      React entry point
  style.css     Application and document styles
  images/       Brand assets
public/         Static files, including the favicon
```
