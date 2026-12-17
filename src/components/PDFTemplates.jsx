import React from 'react';
import jsPDF from 'jspdf';
import { findMatchingSeller } from '../utils/entityMatcher';
import { detectGstSupplyType, stripStateCode } from '../utils/indianStates';

// Helper to format date
const formatDate = (dateStr) => {
  if (!dateStr) return "";
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }
  return dateStr;
};

// Helper to determine signature image type (prevents black background on PNGs)
const getSignatureFormat = (sig) => {
  if (sig && sig.includes('image/png')) return 'PNG';
  return 'JPEG';
};

// Helper to translate number to words (crores / lakhs)
function numberToWords(num) {
  const a = ['', 'ONE ', 'TWO ', 'THREE ', 'FOUR ', 'FIVE ', 'SIX ', 'SEVEN ', 'EIGHT ', 'NINE ', 'TEN ', 'ELEVEN ', 'TWELVE ', 'THIRTEEN ', 'FOURTEEN ', 'FIFTEEN ', 'SIXTEEN ', 'SEVENTEEN ', 'EIGHTEEN ', 'NINETEEN '];
  const b = ['', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'SIXTY', 'SEVENTY', 'EIGHTY', 'NINETY'];
  if ((num = num.toString()).length > 9) return 'OVERFLOW';
  let n = ('000000000' + num).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
  if (!n) return '';
  let str = '';
  str += (Number(n[1]) !== 0) ? (a[Number(n[1])] || b[n[1][0]] + ' ' + a[n[1][1]]) + 'CRORE ' : '';
  str += (Number(n[2]) !== 0) ? (a[Number(n[2])] || b[n[2][0]] + ' ' + a[n[2][1]]) + 'LAKH ' : '';
  str += (Number(n[3]) !== 0) ? (a[Number(n[3])] || b[n[3][0]] + ' ' + a[n[3][1]]) + 'THOUSAND ' : '';
  str += (Number(n[4]) !== 0) ? (a[Number(n[4])] || b[n[4][0]] + ' ' + a[n[4][1]]) + 'HUNDRED ' : '';
  str += (Number(n[5]) !== 0) ? ((str !== '') ? 'AND ' : '') + (a[Number(n[5])] || b[n[5][0]] + ' ' + a[n[5][1]]) : '';
  return str.trim() + ' ONLY';
}

// Convert numeric amount to normal Title Case words for Local Invoice PDFs
function formatLocalAmountInWords(amount) {
  const rounded = Math.round(Number(amount) || 0);
  if (rounded === 0) return 'Zero Only';
  const raw = numberToWords(rounded);
  if (raw === 'OVERFLOW') return raw;
  return raw
    .toLowerCase()
    .replace(/\b[a-z]/g, (ch) => ch.toUpperCase())
    .replace(/\bAnd\b/g, 'and');
}

// Helper to check if document is Draft version
export const isDraftDoc = (doc) => {
  if (!doc) return false;
  if (doc.isDraft !== undefined) return Boolean(doc.isDraft);
  if (doc.isDraftVersion !== undefined) return Boolean(doc.isDraftVersion);
  return (doc.status || '').toLowerCase() === 'draft';
};

// Helper to check if REX declaration is applicable for Commercial Invoice & Packing List
export const isRexApplicableDoc = (doc) => {
  if (!doc) return false;
  if (doc.ci_rex_applicable !== undefined) return Boolean(doc.ci_rex_applicable);
  if (doc.pl_rex_applicable !== undefined) return Boolean(doc.pl_rex_applicable);
  if (doc.isRexApplicable !== undefined) return Boolean(doc.isRexApplicable);
  if (doc.rexApplicable !== undefined) return Boolean(doc.rexApplicable);
  const rexNo = doc.ci_s_rex || doc.pl_s_rex || doc.rexCode || doc.s_rex || '';
  return Boolean(rexNo && rexNo.trim() !== '');
};

// Helper to extract dynamic unique HSN / REX codes from products table
export const getRexHsnCodes = (doc, fallback = '') => {
  if (!doc) return fallback;
  const products = Array.isArray(doc.products) ? doc.products : [];
  const codes = [];

  products.forEach(p => {
    const val = p?.hsn || p?.hsnCode || p?.rex || p?.rexCode || '';
    if (val) {
      String(val)
        .split(/[,/]/)
        .map(s => s.trim().replace(/^(?:hs|hsn)\s*(?:code)?[:\s-]*/i, ''))
        .filter(Boolean)
        .forEach(code => {
          if (!codes.includes(code)) {
            codes.push(code);
          }
        });
    }
  });

  if (codes.length > 0) {
    return codes.join(', ');
  }

  return doc.hsn || doc.firstHsn || fallback;
};

// Helper to format rate/price allowing up to 4 decimal places for Commercial Invoice
export const formatCommercialRate = (val) => {
  if (val === null || val === undefined || val === '') return '';
  const num = Number(val);
  if (isNaN(num)) return String(val);
  const str = String(val);
  const parts = str.split('.');
  if (parts.length > 1) {
    const decimals = parts[1].length;
    if (decimals > 2) {
      return num.toFixed(Math.min(decimals, 4));
    }
  }
  return num.toFixed(2);
};

// Helper to resolve the IFSC Code directly from the Master Seller table
export const getSellerMasterIFSC = (doc, sellersList = null) => {
  if (!doc) return '';
  try {
    let sellers = sellersList;
    if (!sellers || !Array.isArray(sellers) || sellers.length === 0) {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem('exporthub_sellers');
        if (raw) {
          try {
            sellers = JSON.parse(raw);
          } catch (e) {
            sellers = null;
          }
        }
      }
    }

    if (Array.isArray(sellers) && sellers.length > 0) {
      const sellerIdentifier = doc.ci_s_name || doc.pl_s_name || doc.s_name || doc.sellerName || doc.exporterName || '';
      const matched = findMatchingSeller(sellerIdentifier, sellers);
      if (matched && (matched.ifscCode || matched.ifsc)) {
        return matched.ifscCode || matched.ifsc;
      }

      // Also try matching by statutory IDs (GSTIN or IEC) if available
      const sellerGstin = (doc.ci_s_gstin || doc.pl_s_gstin || doc.s_gstin || '').trim().toLowerCase();
      const sellerIec = (doc.ci_s_iec || doc.pl_s_iec || doc.s_iec || '').trim().toLowerCase();
      if (sellerGstin || sellerIec) {
        const matchedTax = sellers.find(s =>
          (sellerGstin && s.gstin && s.gstin.trim().toLowerCase() === sellerGstin) ||
          (sellerIec && s.iec && s.iec.trim().toLowerCase() === sellerIec)
        );
        if (matchedTax && (matchedTax.ifscCode || matchedTax.ifsc)) {
          return matchedTax.ifscCode || matchedTax.ifsc;
        }
      }

      // If document only matches single available seller in master
      if (!sellerIdentifier && sellers.length === 1 && (sellers[0].ifscCode || sellers[0].ifsc)) {
        return sellers[0].ifscCode || sellers[0].ifsc;
      }
    }
  } catch (err) {
    console.warn('Error resolving master seller IFSC for PDF:', err);
  }

  // Fallback to document's stored IFSC if seller not found in master table
  return doc.ci_s_ifsc || doc.pl_s_ifsc || doc.ci_ifsc || doc.pl_ifsc || doc.ifscCode || doc.ifsc || '';
};

// Helper for rendering watermark in jsPDF generators
export function renderPDFWatermark(pdf, doc, companyName) {
  const isDraft = isDraftDoc(doc);
  const watermarkText = isDraft ? 'DRAFT' : (companyName || 'EXPORT').toUpperCase();
  const fontSize = isDraft ? 76 : 38;
  const pageWidth = pdf.internal.pageSize.getWidth();

  pdf.saveGraphicsState();
  try {
    pdf.setGState(new pdf.GState({ opacity: 0.15 }));
    pdf.setTextColor(150, 150, 150);
  } catch (e) {
    pdf.setTextColor(232, 232, 232);
  }
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(fontSize);
  pdf.text(watermarkText, pageWidth / 1.5, pageWidth / 0.8, {
    align: 'center',
    angle: 45
  });
  pdf.restoreGraphicsState();
  pdf.setTextColor(0, 0, 0); // Reset text color
}

// React component for rendering watermark in HTML templates
export function PDFWatermark({ doc, companyName }) {
  const isDraft = isDraftDoc(doc);
  const watermarkText = isDraft ? 'DRAFT' : (companyName || 'EXPORT').toUpperCase();
  const fontSize = isDraft ? '160px' : '80px';

  return (
    <div className="pdf-watermark" style={{ fontSize }}>
      {watermarkText}
    </div>
  );
}

export function getFormattedBankDetails(bankDetails, doc) {
  if (!bankDetails) return '';

  // Normalize newlines
  const normalized = bankDetails.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // Check if it's already fully formatted in multiline structure
  const isAlreadyFormatted = normalized.includes('\n') &&
    (normalized.includes('Account Name:') || normalized.includes('Account No:') || normalized.includes('IFSC/SWIFT:'));

  if (isAlreadyFormatted) return normalized;

  // Search labels in the string
  const labelDefs = [
    { key: 'accountName', patterns: [/A\/C\s*Name:/i, /Account\s*Name:/i, /A\/c\s*Name:/i] },
    { key: 'accountNo', patterns: [/Account\s*No:/i, /Account\s*No\s+/i, /A\/C\s*No:/i, /A\/c\s*No:/i, /A\/C:/i, /A\/c:/i] },
    { key: 'ifscCode', patterns: [/IFSC\/SWIFT:/i, /SWIFT\/IFSC:/i, /IFSC:/i, /SWIFT:/i, /Swift\s*Code:/i] },
    { key: 'branchName', patterns: [/Branch\s*Name:/i, /Branch:/i] },
    { key: 'bankAddress', patterns: [/Bank\s*Address:/i, /Address:/i] }
  ];

  const matches = [];
  labelDefs.forEach(def => {
    def.patterns.forEach(pattern => {
      const match = normalized.match(pattern);
      if (match && match.index !== undefined) {
        matches.push({
          key: def.key,
          index: match.index,
          length: match[0].length
        });
      }
    });
  });

  // Sort and filter duplicate key matches
  matches.sort((a, b) => a.index - b.index);
  const uniqueMatches = [];
  const seenKeys = new Set();
  matches.forEach(m => {
    if (!seenKeys.has(m.key)) {
      seenKeys.add(m.key);
      uniqueMatches.push(m);
    }
  });
  uniqueMatches.sort((a, b) => a.index - b.index);

  let bankName = '';
  let accountName = doc?.s_name || 'Spotdeal Enterprises';
  let accountNo = '';
  let ifscCode = '';
  let branchName = '';
  let bankAddress = '';

  // Extract Bank Name (pre-first label)
  const cleanVal = (val) => {
    let s = val.trim();
    if (s.endsWith(',') || s.endsWith('|')) {
      s = s.substring(0, s.length - 1).trim();
    }
    if (s.startsWith(',') || s.startsWith('|')) {
      s = s.substring(1).trim();
    }
    return s.trim();
  };

  if (uniqueMatches.length > 0) {
    bankName = cleanVal(normalized.substring(0, uniqueMatches[0].index));
  } else {
    bankName = cleanVal(normalized);
  }

  // Extract other fields sequentially
  for (let i = 0; i < uniqueMatches.length; i++) {
    const start = uniqueMatches[i].index + uniqueMatches[i].length;
    const end = (i + 1 < uniqueMatches.length) ? uniqueMatches[i + 1].index : normalized.length;
    const val = cleanVal(normalized.substring(start, end));

    switch (uniqueMatches[i].key) {
      case 'accountName':
        accountName = val;
        break;
      case 'accountNo':
        accountNo = val;
        break;
      case 'ifscCode':
        ifscCode = val;
        break;
      case 'branchName':
        branchName = val;
        break;
      case 'bankAddress':
        bankAddress = val;
        break;
    }
  }

  // Address Fallback
  if (!bankAddress) {
    let sellerAddress = doc?.s_address || '';
    if (accountName.toLowerCase().includes('spotdeal')) {
      bankAddress = `${bankName || 'HDFC BANK'} Ltd, Premises No A/P 12, Park Street, First Floor, Kolkata - 700016`;
    } else if (sellerAddress) {
      bankAddress = `${bankName || ''} Ltd, Premises No A/P ${sellerAddress}`;
    } else {
      bankAddress = `${bankName || ''} Ltd`;
    }
  }

  return `Bank Name: ${bankName}
Account Name: ${accountName}
Account No: ${accountNo}
IFSC/SWIFT: ${ifscCode}
Branch: ${branchName}
Address: ${bankAddress}`;
}

// -------------------------------------------------------------
// 1. Proforma Invoice PDF Template
// -------------------------------------------------------------
export function ProformaInvoicePDF({ doc }) {
  const currencyLabel = doc.currency?.split('|')[0] || 'USD';
  const currencySymbol = doc.currencySymbol || '$';

  // Chunking logic (15 items per page to leave space for footer)
  const items = doc.products || [];
  const chunks = [];
  if (items.length === 0) chunks.push([]);
  for (let i = 0; i < items.length; i += 15) {
    chunks.push(items.slice(i, i + 15));
  }

  return (
    <div>
      {chunks.map((chunk, idx) => {
        // Pad the chunk to 15 rows for visual consistency (to leave space for footer)
        const paddedChunk = [...chunk];
        while (paddedChunk.length < 15) {
          paddedChunk.push({ code: '', desc: '', qty: '', price: '', amount: '', isEmpty: true });
        }

        return (
          <div key={idx} className="invoice-page relative" style={{ boxSizing: 'border-box', padding: '14mm 7mm 10mm 7mm', position: 'relative' }}>
            {/* Watermark */}
            <PDFWatermark doc={doc} companyName={doc.s_name} />

            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '6px', fontFamily: "'Bookman Old Style', Arial", color: '#252396' }}>
              <div style={{ textAlign: 'left', width: '65%' }}>
                <h1 style={{ margin: '0 0 2px 0', fontSize: '24px', fontWeight: 'bold', letterSpacing: '1px', lineHeight: '1', color: '#252396' }}>
                  {(doc.s_name || '').toUpperCase()}
                </h1>
                <p style={{ margin: '2px 0', fontSize: '11px', color: '#252396' }}>
                  <strong>Email:</strong> {doc.s_email}<br />
                  <strong>Contact:</strong> {doc.s_mobile}
                </p>
                <p style={{ margin: '2px 0', fontSize: '11px', color: '#252396' }}>
                  <strong>Address:</strong> {doc.s_address}
                </p>
              </div>
              <div style={{ textAlign: 'right', width: '35%', fontSize: '12px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', marginTop: '5px' }}>
                <p style={{ margin: '0' }}><strong>Page {idx + 1} of {chunks.length}</strong></p>
              </div>
            </div>

            {/* Master details table */}
            <table className="pdf-master-table" style={{ marginBottom: '8px' }}>
              <tbody>
                <tr>
                  <td className="col-50" rowSpan="2" style={{ padding: '5px' }}>
                    <strong>Seller Details</strong><br />
                    <strong>Name:</strong> {doc.s_name}<br />
                    <strong>Address:</strong> {doc.s_address}<br />
                    <strong>Email:</strong> {doc.s_email}<br />
                    <strong>Contact Per:</strong> {doc.s_contact}<br />
                    <strong>Mobile No:</strong> {doc.s_mobile}
                  </td>
                  <td className="col-50 pdf-center" style={{ verticalAlign: 'middle', padding: '5px' }}>
                    <strong style={{ fontSize: '16px', letterSpacing: '1px' }}>PROFORMA INVOICE</strong>
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '5px' }}>
                    <strong>Invoice Number:</strong> {doc.inv_number}<br /><br />
                    <strong>Date:</strong> {formatDate(doc.inv_date)}
                  </td>
                </tr>
                <tr>
                  <td className="col-50" style={{ padding: '5px' }}>
                    <strong>Buyer Details</strong><br />
                    <strong>Name:</strong> {doc.b_name}<br />
                    <strong>Address:</strong> {doc.b_address}<br />
                    <strong>Email:</strong> {doc.b_email}<br />
                    <strong>Contact Per:</strong> {doc.b_contact}<br />
                    <strong>Mobile No:</strong> {doc.b_mobile}
                  </td>
                  <td className="col-50" style={{ padding: 0, display: 'flex', flexDirection: 'column', height: '100%' }}>
                    <div style={{ padding: '5px 6px', borderBottom: '1px solid #999', flex: 1, display: 'flex', alignItems: 'center' }}>
                      <span><strong>Port Of Loading:</strong> {doc.port_load}</span>
                    </div>
                    <div style={{ padding: '5px 6px', flex: 1, display: 'flex', alignItems: 'center' }}>
                      <span><strong>Port Of Discharge:</strong> {doc.port_discharge}</span>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Dispatch table */}
            <table className="pdf-master-table" style={{ marginBottom: '8px' }}>
              <tbody>
                <tr style={{ backgroundColor: '#fcfcfc' }}>
                  <th style={{ width: '25%' }} className="pdf-center font-bold">Method Of Dispatch</th>
                  <th style={{ width: '25%' }} className="pdf-center font-bold">Incoterms</th>
                  <th style={{ width: '25%' }} className="pdf-center font-bold">Delivery Date</th>
                  <th style={{ width: '25%' }} className="pdf-center font-bold">Currency</th>
                </tr>
                <tr>
                  <td className="pdf-center">{doc.dispatch}</td>
                  <td className="pdf-center">{doc.incoterm}</td>
                  <td className="pdf-center">{formatDate(doc.del_date)}</td>
                  <td className="pdf-center">{currencyLabel}</td>
                </tr>
              </tbody>
            </table>

            {/* Product items table wrapper */}
            <div className="products-wrapper" style={{ flexGrow: 1, marginBottom: '0' }}>
              <table className="products-table-pdf">
                <thead>
                  <tr style={{ backgroundColor: '#fcfcfc' }}>
                    <th className="pdf-center font-bold" style={{ width: '10%' }}>Product<br />Code</th>
                    <th className="pdf-center font-bold" style={{ width: '50%' }}>Description</th>
                    <th className="pdf-center font-bold" style={{ width: '12%' }}>Quantity (Pcs)</th>
                    <th className="pdf-center font-bold" style={{ width: '14%' }}>Unit Price ({currencySymbol})</th>
                    <th className="pdf-center font-bold" style={{ width: '14%' }}>Total Amount ({currencySymbol})</th>
                  </tr>
                </thead>
                <tbody className="bind-item_body">
                  {paddedChunk.map((p, pIdx) => (
                    <tr key={pIdx}>
                      {p.isEmpty ? (
                        <>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                        </>
                      ) : (
                        <>
                          <td className="pdf-center">{p.code}</td>
                          <td className="pdf-center">{p.desc}</td>
                          <td className="pdf-center">{p.qty}</td>
                          <td className="pdf-center">{Number(p.price).toFixed(2)}</td>
                          <td className="pdf-center">{Number(p.qty * p.price).toFixed(2)}</td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <div id="bottom-section" style={{ flexShrink: 0, fontSize: '10px', marginTop: '0' }}>
              <table className="pdf-master-table" style={{ marginBottom: 0, borderTop: 'none' }}>
                <tbody>
                  <tr>
                    <td rowSpan="5" style={{ width: '60%', padding: 0, verticalAlign: 'top', fontSize: '10px' }}>
                      <div style={{ padding: '8px 6px 5px 6px', borderBottom: '1px solid #999', minHeight: '30px', lineHeight: '1.5' }}>
                        <strong style={{ fontSize: '11px', marginBottom: '4px', display: 'block' }}>Payment Terms</strong><br />
                        <span className="pre-line" style={{ fontSize: '10px' }}>{doc.pay_terms}</span>
                      </div>
                      <div style={{ padding: '4px 6px 4px 6px', borderBottom: '1px solid #999', minHeight: '20px', lineHeight: '1.3' }}>
                        <strong style={{ fontSize: '11px', marginBottom: '2px', display: 'block' }}>Additional Info</strong>
                        <span className="pre-line" style={{ fontSize: '10px' }}>{doc.add_info}</span>
                      </div>
                      <div style={{ padding: '4px 6px 4px 6px', minHeight: '70px', lineHeight: '1.3' }}>
                        <strong style={{ fontSize: '11px', marginBottom: '2px', display: 'block' }}>Bank Details</strong><br />
                        <span className="pre-line" style={{ fontSize: '10px' }}>{getFormattedBankDetails(doc.bank_details, doc)}</span>
                      </div>
                    </td>
                    <td style={{ width: '20%', fontSize: '10px' }}><strong style={{ fontSize: '11px' }}>Subtotal ({currencySymbol})</strong></td>
                    <td style={{ width: '20%', fontSize: '10px' }} className="pdf-right">{Number(doc.subtotal || 0).toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td style={{ fontSize: '10px' }}>Shipping &amp; Handling</td>
                    <td className="pdf-right" style={{ fontSize: '10px' }}>
                      {doc.ship_charge > 0 ? `${currencySymbol}${Number(doc.ship_charge).toFixed(2)}` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ fontSize: '10px' }}>Other Cost</td>
                    <td className="pdf-right" style={{ fontSize: '10px' }}>
                      {doc.other_cost > 0 ? `${currencySymbol}${Number(doc.other_cost).toFixed(2)}` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ fontSize: '10px' }}><strong style={{ fontSize: '11px' }}>Grand Total ({currencySymbol})</strong></td>
                    <td className="pdf-right" style={{ fontSize: '10px' }}><strong style={{ fontSize: '11px' }}>{Number(doc.grandTotal || 0).toFixed(2)}</strong></td>
                  </tr>
                  <tr>
                    <td colSpan="2" style={{ verticalAlign: 'bottom', height: '60px', textAlign: 'right', padding: '4px 8px', fontSize: '10px' }}>
                      <div style={{ height: '38px', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', marginBottom: '2px' }}>
                        {doc.signature && (
                          <img src={doc.signature} alt="Signatory Signature" style={{ maxHeight: '34px', maxWidth: '130px' }} />
                        )}
                      </div>
                      <strong style={{ fontSize: '10px' }}>Authorized Signatory</strong>
                    </td>
                  </tr>
                </tbody>
              </table>

            </div>
          </div>
        );
      })}
    </div>
  );
}

// -------------------------------------------------------------
// jsPDF Implementation for Proforma Invoice
// -------------------------------------------------------------
export function generateProformaInvoicePDF(doc, options = {}) {
  const currencyLabel = doc.currency?.split('|')[0] || 'USD';
  const currencySymbol = doc.currencySymbol || '$';

  // Chunking logic (15 items per page to leave space for footer)
  const items = doc.products || [];
  const chunks = [];
  if (items.length === 0) chunks.push([]);
  for (let i = 0; i < items.length; i += 15) {
    chunks.push(items.slice(i, i + 15));
  }

  // Create jsPDF instance (A4, portrait, mm units)
  const jsPdfConfig = {
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  };
  if (!options?.noEncryption) {
    jsPdfConfig.encryption = {
      userPassword: '',
      ownerPassword: 'gigabull_secure_pdf_2026',
      userPermissions: ['print']
    };
  }
  const pdf = new jsPDF(jsPdfConfig);

  const pageWidth = pdf.internal.pageSize.getWidth();
  const _pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 7; // Left/right margin
  const topMargin = 14; // Updated top margin to 14
  const bottomMargin = 12; // Increased bottom margin (12mm) to ensure table does not exceed page bottom

  const splitTextToWidth = (text, maxWidth) => {
    if (!text) return [''];
    const cleanText = text.toString().replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const paragraphs = cleanText.split('\n');
    let result = [];
    paragraphs.forEach(p => {
      const lines = pdf.splitTextToSize(p, maxWidth);
      result = result.concat(lines);
    });
    return result;
  };

  // Draw each page
  chunks.forEach((chunk, pageIndex) => {
    if (pageIndex > 0) {
      pdf.addPage();
    }

    // Draw Watermark
    renderPDFWatermark(pdf, doc, doc.s_name);

    let yPos = topMargin;

    // --------------------------
    // Header section
    // --------------------------
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(20); // Increased to 20
    pdf.setTextColor(37, 35, 150); // #252396
    pdf.text((doc.s_name || '').toUpperCase(), margin, yPos);
    yPos += 6.5; // Adjusted offset for larger font

    pdf.setFontSize(9);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(37, 35, 150); // #252396 - same as heading
    const headerSellerLines = [
      `Email: ${doc.s_email || ''}`,
      `Contact: ${doc.s_mobile || ''}`,
      `Address: ${doc.s_address || ''}`
    ];
    headerSellerLines.forEach(line => {
      pdf.text(line, margin, yPos);
      yPos += 4;
    });
    pdf.setTextColor(0, 0, 0); // Reset color for rest of the document

    // Page number
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.text(`Page ${pageIndex + 1} of ${chunks.length}`, pageWidth - margin, topMargin + 2, { align: 'right' });
    pdf.setFont('helvetica', 'normal');

    yPos += 2; // Decreased gap between header and master table
    const masterTableStartY = yPos;
    const tableWidth = pageWidth - margin * 2;
    const leftColWidth = tableWidth * 0.5;
    const rightColWidth = tableWidth * 0.5;

    // --------------------------
    // Master details table
    // --------------------------

    // 1. Top Row: Seller Details (left) + Proforma Invoice (right)
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.15);

    let rightColY = masterTableStartY;

    // Right column - Proforma Invoice title
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13);
    pdf.text('PROFORMA INVOICE', margin + leftColWidth + rightColWidth / 2, rightColY + 6, { align: 'center' });
    // Add horizontal border line under heading (connecting table borders)
    pdf.setLineWidth(0.15);
    pdf.line(margin + leftColWidth, rightColY + 8, pageWidth - margin, rightColY + 8);
    rightColY += 10;

    // Invoice number and date
    pdf.setFontSize(9);
    pdf.setFont('helvetica', 'bold');
    pdf.text('Invoice Number: ', margin + leftColWidth + 2, rightColY + 4);
    const invLabelWidth = (pdf.getStringUnitWidth('Invoice Number: ') * 9) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.inv_number || '', margin + leftColWidth + 2 + invLabelWidth, rightColY + 4);
    rightColY += 10;
    pdf.setFont('helvetica', 'bold');
    pdf.text('Date: ', margin + leftColWidth + 2, rightColY + 4);
    const dateLabelWidth = (pdf.getStringUnitWidth('Date: ') * 9) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(formatDate(doc.inv_date) || '', margin + leftColWidth + 2 + dateLabelWidth, rightColY + 4);
    rightColY += 6;

    // Left column - Seller Details
    let leftColY = masterTableStartY;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text('Seller Details', margin + 2, leftColY + 5);
    leftColY += 10; // More space between heading and details
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    const sellerDetailsLines = [
      `Name: ${doc.s_name || ''}`,
      `Address: ${doc.s_address || ''}`,
      `Email: ${doc.s_email || ''}`,
      `Contact Per: ${doc.s_contact || ''}`,
      `Mobile No: ${doc.s_mobile || ''}`
    ];
    sellerDetailsLines.forEach(line => {
      const splitLines = splitTextToWidth(line, leftColWidth - 4);
      splitLines.forEach(l => {
        pdf.text(l, margin + 2, leftColY);
        leftColY += 4;
      });
    });

    // Make left and right columns same height for first row
    const firstRowEndY = Math.max(leftColY, rightColY);

    // 2. Second Row: Buyer Details (left) + Ports (right)
    const secondRowStartY = firstRowEndY;
    leftColY = secondRowStartY;

    // Left column - Buyer Details
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text('Buyer Details', margin + 2, leftColY + 5);
    leftColY += 10; // More space between heading and details
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    const buyerDetailsLines = [
      `Name: ${doc.b_name || ''}`,
      `Address: ${doc.b_address || ''}`,
      `Email: ${doc.b_email || ''}`,
      `Contact Per: ${doc.b_contact || ''}`,
      `Mobile No: ${doc.b_mobile || ''}`
    ];
    buyerDetailsLines.forEach(line => {
      const splitLines = splitTextToWidth(line, leftColWidth - 4);
      splitLines.forEach(l => {
        pdf.text(l, margin + 2, leftColY);
        leftColY += 4;
      });
    });

    // Right column - Ports
    rightColY = secondRowStartY;
    pdf.setFontSize(8.5);
    pdf.setFont('helvetica', 'bold');
    pdf.text('Port Of Loading: ', margin + leftColWidth + 2, rightColY + 10.5);
    const loadLabelWidth = (pdf.getStringUnitWidth('Port Of Loading: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.port_load || '', margin + leftColWidth + 2 + loadLabelWidth, rightColY + 10.5);

    // Draw line exactly in the middle of the second row (which is 35mm tall, so middle is at 17.5mm)
    const middleY = secondRowStartY + 17.5;
    pdf.setLineWidth(0.08);
    pdf.setDrawColor(120, 120, 120);
    pdf.line(margin + leftColWidth, middleY, pageWidth - margin, middleY);
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.15);

    pdf.setFont('helvetica', 'bold');
    pdf.text('Port Of Discharge: ', margin + leftColWidth + 2, middleY + 10.5);
    const dischargeLabelWidth = (pdf.getStringUnitWidth('Port Of Discharge: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.port_discharge || '', margin + leftColWidth + 2 + dischargeLabelWidth, middleY + 10.5);
    rightColY += 35; // Matches the left column height (Buyer Details)

    const masterTableEndY = Math.max(leftColY, rightColY);

    // Draw master table borders
    pdf.rect(margin, masterTableStartY, tableWidth, masterTableEndY - masterTableStartY);
    pdf.line(margin + leftColWidth, masterTableStartY, margin + leftColWidth, masterTableEndY);
    pdf.line(margin, firstRowEndY, pageWidth - margin, firstRowEndY);

    // --------------------------
    // Dispatch table
    // --------------------------
    yPos = masterTableEndY + 4;
    const dispatchStartY = yPos;
    const dispatchColWidth = tableWidth / 4;
    const dispatchHeaders = ['Method Of Dispatch', 'Incoterms', 'Delivery Date', 'Currency'];
    const dispatchValues = [doc.dispatch, doc.incoterm, formatDate(doc.del_date), currencyLabel];

    // Draw header row background (light gray)
    pdf.setFillColor(248, 248, 248);
    pdf.rect(margin, dispatchStartY, tableWidth, 7, 'F');

    // Draw headers
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(0, 0, 0);
    dispatchHeaders.forEach((header, i) => {
      pdf.text(header, margin + dispatchColWidth * i + dispatchColWidth / 2, dispatchStartY + 4.5, { align: 'center' });
    });

    // Draw values
    yPos = dispatchStartY + 10;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    dispatchValues.forEach((value, i) => {
      pdf.text(value || '', margin + dispatchColWidth * i + dispatchColWidth / 2, yPos, { align: 'center' });
    });

    // Draw dispatch table borders
    pdf.rect(margin, dispatchStartY, tableWidth, (yPos + 2) - dispatchStartY);
    for (let i = 1; i < 4; i++) {
      pdf.line(margin + dispatchColWidth * i, dispatchStartY, margin + dispatchColWidth * i, yPos + 2);
    }
    pdf.line(margin, dispatchStartY + 7, pageWidth - margin, dispatchStartY + 7);

    // --------------------------
    // Product table
    // --------------------------
    yPos = yPos + 6;
    const productStartY = yPos;
    const productColWidths = [
      tableWidth * 0.10,
      tableWidth * 0.50,
      tableWidth * 0.12,
      tableWidth * 0.14,
      tableWidth * 0.14
    ];
    // Product table header with split lines
    pdf.setFillColor(248, 248, 248);
    pdf.rect(margin, productStartY, tableWidth, 11, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);

    let xCursor = margin;

    // Product Code - two lines
    pdf.text('Product', xCursor + productColWidths[0] / 2, productStartY + 5, { align: 'center' });
    pdf.text('Code', xCursor + productColWidths[0] / 2, productStartY + 9, { align: 'center' });
    xCursor += productColWidths[0];

    // Description
    pdf.text('Description', xCursor + productColWidths[1] / 2, productStartY + 6.5, { align: 'center' });
    xCursor += productColWidths[1];

    // Quantity (Pcs) - two lines
    pdf.text('Quantity', xCursor + productColWidths[2] / 2, productStartY + 5, { align: 'center' });
    pdf.text('(Pcs)', xCursor + productColWidths[2] / 2, productStartY + 9, { align: 'center' });
    xCursor += productColWidths[2];

    // Unit Price (USD) - two lines
    pdf.text('Unit Price', xCursor + productColWidths[3] / 2, productStartY + 5, { align: 'center' });
    pdf.text(`(${currencyLabel})`, xCursor + productColWidths[3] / 2, productStartY + 9, { align: 'center' });
    xCursor += productColWidths[3];

    // Total Amount (USD) - two lines
    pdf.text('Total Amount', xCursor + productColWidths[4] / 2, productStartY + 5, { align: 'center' });
    pdf.text(`(${currencyLabel})`, xCursor + productColWidths[4] / 2, productStartY + 9, { align: 'center' });
    xCursor += productColWidths[4];

    yPos = productStartY + 12;

    // Pad to 15 rows to leave space for footer
    const paddedChunk = [...chunk];
    while (paddedChunk.length < 15) {
      paddedChunk.push({ code: '', desc: '', qty: '', price: '', amount: '', isEmpty: true });
    }

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    paddedChunk.forEach(p => {
      let x = margin;
      const rowHeight = 5.2; // Balanced row height for 15 rows (matches Purchase Order)
      if (!p.isEmpty) {
        pdf.text(p.code || '', x + productColWidths[0] / 2, yPos + 3.5, { align: 'center' });
        x += productColWidths[0];
        pdf.text(p.desc || '', x + productColWidths[1] / 2, yPos + 3.5, { align: 'center' });
        x += productColWidths[1];
        pdf.text(p.qty?.toString() || '', x + productColWidths[2] / 2, yPos + 3.5, { align: 'center' });
        x += productColWidths[2];
        pdf.text(Number(p.price).toFixed(2), x + productColWidths[3] / 2, yPos + 3.5, { align: 'center' });
        x += productColWidths[3];
        pdf.text(Number(p.qty * p.price).toFixed(2), x + productColWidths[4] / 2, yPos + 3.5, { align: 'center' });
      }
      yPos += rowHeight;
    });

    // Draw product table borders
    pdf.rect(margin, productStartY, tableWidth, yPos - productStartY);
    let productLineX = margin;
    productColWidths.forEach((w, i) => {
      if (i < productColWidths.length - 1) {
        productLineX += w;
        pdf.line(productLineX, productStartY, productLineX, yPos);
      }
    });
    pdf.line(margin, productStartY + 11, pageWidth - margin, productStartY + 11);

    // --------------------------
    // Footer section
    // --------------------------
    const footerStartY = yPos;
    const footerLeftWidth = tableWidth * 0.6;
    const footerRightWidth = tableWidth * 0.4;

    // Left column: Payment Terms, Additional Info, Bank Details
    let leftFooterY = footerStartY;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5); // Compact font for labels
    pdf.text('Payment Terms', margin + 1.5, leftFooterY + 3.5);
    leftFooterY += 7; // Clean newline after label
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8); // Readable font for content
    const payTermsLines = splitTextToWidth(doc.pay_terms || '', footerLeftWidth - 3);
    payTermsLines.forEach(line => {
      pdf.text(line, margin + 1.5, leftFooterY);
      leftFooterY += 3.8;
    });
    leftFooterY += 2;
    pdf.setLineWidth(0.08);
    pdf.setDrawColor(120, 120, 120);
    pdf.line(margin, leftFooterY, margin + footerLeftWidth, leftFooterY);
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.15);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.text('Additional Info', margin + 1.5, leftFooterY + 3.5);
    leftFooterY += 7; // Clean newline after label matching Payment Terms
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8); // Compact font size
    const addInfoLines = splitTextToWidth(doc.add_info || '', footerLeftWidth - 3);
    addInfoLines.forEach(line => {
      pdf.text(line, margin + 1.5, leftFooterY);
      leftFooterY += 3.5;
    });
    // Extend the Additional Info section cell height to align with Grand Total bottom border
    const additionalInfoDividerY = Math.max(leftFooterY + 1.5, footerStartY + 26);

    pdf.setLineWidth(0.08);
    pdf.setDrawColor(120, 120, 120);
    pdf.line(margin, additionalInfoDividerY, margin + footerLeftWidth, additionalInfoDividerY);
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.15);

    leftFooterY = additionalInfoDividerY;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.text('Bank Details', margin + 1.5, leftFooterY + 3.5);
    leftFooterY += 8; // Compact offset for Bank Details heading
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8); // Clean font size for bank details
    const bankDetailsLines = splitTextToWidth(getFormattedBankDetails(doc.bank_details, doc), footerLeftWidth - 3);
    bankDetailsLines.forEach(line => {
      pdf.text(line, margin + 1.5, leftFooterY);
      leftFooterY += 3.8; // Compact spacing for multiline bank details
    });
    leftFooterY += 1.5;

    // Right column: Totals
    let rightFooterY = footerStartY;
    const rightFooterX = margin + footerLeftWidth;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.text(`Subtotal (${currencyLabel})`, rightFooterX + 1.5, rightFooterY + 3.5);
    pdf.setFont('helvetica', 'normal');
    pdf.text(`${currencySymbol}${Number(doc.subtotal || 0).toFixed(2)}`, pageWidth - margin - 1.5, rightFooterY + 3.5, { align: 'right' });

    rightFooterY += 5.5;
    pdf.setFontSize(8.5);
    pdf.text('Shipping & Handling', rightFooterX + 1.5, rightFooterY + 3.5);
    if (doc.ship_charge > 0) {
      pdf.text(`${currencySymbol}${Number(doc.ship_charge).toFixed(2)}`, pageWidth - margin - 1.5, rightFooterY + 3.5, { align: 'right' });
    }

    rightFooterY += 5.5;
    pdf.text('Other Cost', rightFooterX + 1.5, rightFooterY + 3.5);
    if (doc.other_cost > 0) {
      pdf.text(`${currencySymbol}${Number(doc.other_cost).toFixed(2)}`, pageWidth - margin - 1.5, rightFooterY + 3.5, { align: 'right' });
    }

    rightFooterY += 5.5;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text(`Grand Total (${currencyLabel})`, rightFooterX + 1.5, rightFooterY + 3.5);
    pdf.text(`${currencySymbol}${Number(doc.grandTotal || 0).toFixed(2)}`, pageWidth - margin - 1.5, rightFooterY + 3.5, { align: 'right' });

    // Signature aligned to bottom right matching other invoice PDFs design
    const targetFooterEndY = _pageHeight - bottomMargin;
    const footerEndY = Math.min(Math.max(leftFooterY + 2.5, footerStartY + 50, targetFooterEndY), targetFooterEndY);

    if (doc.signature) {
      try {
        const imgWidth = 45;
        const imgHeight = 18;
        pdf.addImage(
          doc.signature,
          getSignatureFormat(doc.signature),
          pageWidth - margin - imgWidth - 1.5,
          footerEndY - 25,
          imgWidth,
          imgHeight
        );
      } catch (e) {
        console.error('Error adding signature image', e);
      }
    }
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.text('Authorized Signatory', pageWidth - margin - 1.5, footerEndY - 4, { align: 'right' });

    // Draw footer border
    pdf.rect(margin, footerStartY, tableWidth, footerEndY - footerStartY);
    pdf.line(margin + footerLeftWidth, footerStartY, margin + footerLeftWidth, footerEndY);
    pdf.line(margin + footerLeftWidth, footerStartY + 26, pageWidth - margin, footerStartY + 26);



  });

  return pdf;
}

// -------------------------------------------------------------
// 1b. Purchase Order PDF Generator (jsPDF)
// -------------------------------------------------------------
export function generatePurchaseOrderPDF(doc, options = {}) {
  const currencyLabel = doc.po_currency?.split('|')[0] || 'USD';
  const currencySymbol = doc.currencySymbol || '$';

  // Chunking logic (15 items per page)
  const items = doc.products || [];
  const chunks = [];
  if (items.length === 0) chunks.push([]);
  for (let i = 0; i < items.length; i += 15) {
    chunks.push(items.slice(i, i + 15));
  }

  // Create jsPDF instance (A4, portrait, mm units)
  const jsPdfConfig = {
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  };
  if (!options?.noEncryption) {
    jsPdfConfig.encryption = {
      userPassword: '',
      ownerPassword: 'gigabull_secure_pdf_2026',
      userPermissions: ['print']
    };
  }
  const pdf = new jsPDF(jsPdfConfig);

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 7; // Left/right margin
  const topMargin = 14;
  const bottomMargin = 12; // Increased bottom margin (12mm) to ensure table does not exceed page bottom

  const splitTextToWidth = (text, maxWidth) => {
    if (!text) return [''];
    const cleanText = text.toString().replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const paragraphs = cleanText.split('\n');
    let result = [];
    paragraphs.forEach(p => {
      const lines = pdf.splitTextToSize(p, maxWidth);
      result = result.concat(lines);
    });
    return result;
  };

  // Draw each page
  chunks.forEach((chunk, pageIndex) => {
    if (pageIndex > 0) {
      pdf.addPage();
    }

    // Draw Watermark
    renderPDFWatermark(pdf, doc, doc.po_v_name);

    let yPos = topMargin;

    // --------------------------
    // Header section
    // --------------------------
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(20);
    pdf.setTextColor(37, 35, 150); // #252396
    pdf.text((doc.po_v_name || '').toUpperCase(), margin, yPos);
    yPos += 6.5;

    pdf.setFontSize(9);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(37, 35, 150); // Same color
    const headerSellerLines = [
      `Email: ${doc.po_v_email || ''}`,
      `Contact: ${doc.po_v_mobile || ''}`,
      `Address: ${doc.po_v_address || ''}`
    ];
    headerSellerLines.forEach(line => {
      pdf.text(line, margin, yPos);
      yPos += 4;
    });
    pdf.setTextColor(0, 0, 0); // Reset

    // Page number
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.text(`Page ${pageIndex + 1} of ${chunks.length}`, pageWidth - margin, topMargin + 2, { align: 'right' });
    pdf.setFont('helvetica', 'normal');

    yPos += 2;
    const masterTableStartY = yPos;
    const tableWidth = pageWidth - margin * 2;
    const leftColWidth = tableWidth * 0.5;
    const rightColWidth = tableWidth * 0.5;

    // --------------------------
    // Master details table
    // --------------------------
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.15);

    let rightColY = masterTableStartY;

    // Right column - Title
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13);
    pdf.text('PURCHASE ORDER', margin + leftColWidth + rightColWidth / 2, rightColY + 6, { align: 'center' });
    pdf.setLineWidth(0.15);
    pdf.line(margin + leftColWidth, rightColY + 8, pageWidth - margin, rightColY + 8);
    rightColY += 10;

    // PO number and date
    pdf.setFontSize(9);
    pdf.setFont('helvetica', 'bold');
    pdf.text('P.O. Number: ', margin + leftColWidth + 2, rightColY + 4);
    const poLabelWidth = (pdf.getStringUnitWidth('P.O. Number: ') * 9) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.po_number || '', margin + leftColWidth + 2 + poLabelWidth, rightColY + 4);
    rightColY += 10;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Date: ', margin + leftColWidth + 2, rightColY + 4);
    const dateLabelWidth = (pdf.getStringUnitWidth('Date: ') * 9) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(formatDate(doc.po_date) || '', margin + leftColWidth + 2 + dateLabelWidth, rightColY + 4);
    rightColY += 6;

    // Left column - Vendor Details
    let leftColY = masterTableStartY;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text('Vendor Details', margin + 2, leftColY + 5);
    leftColY += 10;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    const vendorDetailsLines = [
      `Name: ${doc.po_v_name || ''}`,
      `Address: ${doc.po_v_address || ''}`,
      `Email: ${doc.po_v_email || ''}`,
      `Contact Per: ${doc.po_v_contact || ''}`,
      `Mobile No: ${doc.po_v_mobile || ''}`
    ];
    vendorDetailsLines.forEach(line => {
      const splitLines = splitTextToWidth(line, leftColWidth - 4);
      splitLines.forEach(l => {
        pdf.text(l, margin + 2, leftColY);
        leftColY += 4;
      });
    });

    const firstRowEndY = Math.max(leftColY, rightColY);

    // 2. Second Row: Buyer Details (left) + Ship To Details (right)
    const secondRowStartY = firstRowEndY;
    leftColY = secondRowStartY;

    // Left column - Buyer Details
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text('Buyer Details', margin + 2, leftColY + 5);
    leftColY += 10;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    const buyerDetailsLines = [
      `Name: ${doc.po_c_name || ''}`,
      `Address: ${doc.po_c_address || ''}`,
      `Email: ${doc.po_c_email || ''}`,
      `Contact Per: ${doc.po_c_contact || ''}`,
      `Mobile No: ${doc.po_c_mobile || ''}`
    ];
    buyerDetailsLines.forEach(line => {
      const splitLines = splitTextToWidth(line, leftColWidth - 4);
      splitLines.forEach(l => {
        pdf.text(l, margin + 2, leftColY);
        leftColY += 4;
      });
    });

    // Right column - Ship To Details
    rightColY = secondRowStartY;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text('Ship To Details', margin + leftColWidth + 2, rightColY + 5);
    rightColY += 10;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    const shipToDetailsLines = [
      `Name: ${doc.po_d_name || ''}`,
      `Address: ${doc.po_d_address || ''}`,
      `Contact Per: ${doc.po_d_contact || ''}`,
      `Mobile No: ${doc.po_d_mobile || ''}`
    ];
    shipToDetailsLines.forEach(line => {
      const splitLines = splitTextToWidth(line, rightColWidth - 4);
      splitLines.forEach(l => {
        pdf.text(l, margin + leftColWidth + 2, rightColY);
        rightColY += 4;
      });
    });

    const masterTableEndY = Math.max(leftColY, rightColY);

    // Draw master table borders
    pdf.rect(margin, masterTableStartY, tableWidth, masterTableEndY - masterTableStartY);
    pdf.line(margin + leftColWidth, masterTableStartY, margin + leftColWidth, masterTableEndY);
    pdf.line(margin, firstRowEndY, pageWidth - margin, firstRowEndY);

    // --------------------------
    // Shipping Info Table
    // --------------------------
    yPos = masterTableEndY + 4;
    const shippingStartY = yPos;
    const shippingColWidth = tableWidth / 4;
    const shippingHeaders = ['Shipping Method', 'Shipping Terms', 'Delivery Date', 'Currency'];
    const shippingValues = [doc.po_ship_method, doc.po_ship_term, formatDate(doc.po_del_date), currencyLabel];

    // Draw header row background (light gray)
    pdf.setFillColor(248, 248, 248);
    pdf.rect(margin, shippingStartY, tableWidth, 7, 'F');

    // Draw headers
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(0, 0, 0);
    shippingHeaders.forEach((header, i) => {
      pdf.text(header, margin + shippingColWidth * i + shippingColWidth / 2, shippingStartY + 4.5, { align: 'center' });
    });

    // Draw values
    yPos = shippingStartY + 10;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    shippingValues.forEach((value, i) => {
      pdf.text(value || '', margin + shippingColWidth * i + shippingColWidth / 2, yPos, { align: 'center' });
    });

    // Draw shipping table borders
    pdf.rect(margin, shippingStartY, tableWidth, (yPos + 2) - shippingStartY);
    for (let i = 1; i < 4; i++) {
      pdf.line(margin + shippingColWidth * i, shippingStartY, margin + shippingColWidth * i, yPos + 2);
    }
    pdf.line(margin, shippingStartY + 7, pageWidth - margin, shippingStartY + 7);

    // --------------------------
    // Product table
    // --------------------------
    yPos = yPos + 6;
    const productStartY = yPos;
    const productColWidths = [
      tableWidth * 0.10,
      tableWidth * 0.50,
      tableWidth * 0.12,
      tableWidth * 0.14,
      tableWidth * 0.14
    ];
    // Product table header with split lines
    pdf.setFillColor(248, 248, 248);
    pdf.rect(margin, productStartY, tableWidth, 11, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);

    let xCursor = margin;

    // S.No.
    pdf.text('S.No.', xCursor + productColWidths[0] / 2, productStartY + 6.5, { align: 'center' });
    xCursor += productColWidths[0];

    // Description
    pdf.text('Description', xCursor + productColWidths[1] / 2, productStartY + 6.5, { align: 'center' });
    xCursor += productColWidths[1];

    // Quantity (Pcs) - two lines
    pdf.text('Quantity', xCursor + productColWidths[2] / 2, productStartY + 5, { align: 'center' });
    pdf.text('(Pcs)', xCursor + productColWidths[2] / 2, productStartY + 9, { align: 'center' });
    xCursor += productColWidths[2];

    // Unit Price (USD) - two lines
    pdf.text('Unit Price', xCursor + productColWidths[3] / 2, productStartY + 5, { align: 'center' });
    pdf.text(`(${currencyLabel})`, xCursor + productColWidths[3] / 2, productStartY + 9, { align: 'center' });
    xCursor += productColWidths[3];

    // Total Amount (USD) - two lines
    pdf.text('Total Amount', xCursor + productColWidths[4] / 2, productStartY + 5, { align: 'center' });
    pdf.text(`(${currencyLabel})`, xCursor + productColWidths[4] / 2, productStartY + 9, { align: 'center' });
    xCursor += productColWidths[4];

    yPos = productStartY + 12;

    // Pad to 15 rows
    const paddedChunk = [...chunk];
    while (paddedChunk.length < 15) {
      paddedChunk.push({ desc: '', qty: '', price: '', amount: '', isEmpty: true });
    }

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    paddedChunk.forEach((p, pIdx) => {
      let x = margin;
      const rowHeight = 5.2;
      const globalSlNo = (pageIndex * 15) + pIdx + 1;
      if (!p.isEmpty) {
        pdf.text(globalSlNo.toString(), x + productColWidths[0] / 2, yPos + 3.6, { align: 'center' });
        x += productColWidths[0];
        pdf.text(p.desc || '', x + productColWidths[1] / 2, yPos + 3.6, { align: 'center' });
        x += productColWidths[1];
        pdf.text(p.qty?.toString() || '', x + productColWidths[2] / 2, yPos + 3.6, { align: 'center' });
        x += productColWidths[2];
        pdf.text(Number(p.price).toFixed(2), x + productColWidths[3] / 2, yPos + 3.6, { align: 'center' });
        x += productColWidths[3];
        pdf.text(Number(p.qty * p.price).toFixed(2), x + productColWidths[4] / 2, yPos + 3.6, { align: 'center' });
      }
      yPos += rowHeight;
    });

    // Draw product table borders
    pdf.rect(margin, productStartY, tableWidth, yPos - productStartY);
    let productLineX = margin;
    productColWidths.forEach((w, i) => {
      if (i < productColWidths.length - 1) {
        productLineX += w;
        pdf.line(productLineX, productStartY, productLineX, yPos);
      }
    });
    pdf.line(margin, productStartY + 11, pageWidth - margin, productStartY + 11);

    // --------------------------
    // Footer section (Target Y end matches Commercial Invoice: pageHeight - bottomMargin = 292mm)
    // --------------------------
    const footerStartY = yPos;
    const footerLeftWidth = tableWidth * 0.6;
    const footerRightWidth = tableWidth * 0.4;
    const targetFooterEndY = pageHeight - bottomMargin; // Exactly 285mm

    // Left column: Payment Terms & Stamp
    let leftFooterY = footerStartY;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text('Payment Terms', margin + 1.5, leftFooterY + 4);
    leftFooterY += 8;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    const payTermsLines = splitTextToWidth(doc.po_pay_terms || '', footerLeftWidth - 3);
    payTermsLines.forEach(line => {
      pdf.text(line, margin + 1.5, leftFooterY);
      leftFooterY += 4.5;
    });
    leftFooterY += 3;
    pdf.setLineWidth(0.08);
    pdf.setDrawColor(120, 120, 120);
    pdf.line(margin, leftFooterY, margin + footerLeftWidth, leftFooterY);
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.15);

    // Right column: Totals
    let rightFooterY = footerStartY;
    const rightFooterX = margin + footerLeftWidth;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.text(`Subtotal (${currencyLabel})`, rightFooterX + 1.5, rightFooterY + 4);
    pdf.setFont('helvetica', 'normal');
    pdf.text(`${currencySymbol}${Number(doc.subtotal || 0).toFixed(2)}`, pageWidth - margin - 1.5, rightFooterY + 4, { align: 'right' });

    rightFooterY += 6;
    pdf.setFontSize(8.5);
    pdf.text('Shipping & Handling', rightFooterX + 1.5, rightFooterY + 3.5);
    if (doc.po_ship_charge > 0) {
      pdf.text(`${currencySymbol}${Number(doc.po_ship_charge).toFixed(2)}`, pageWidth - margin - 1.5, rightFooterY + 3.5, { align: 'right' });
    }

    rightFooterY += 6;
    pdf.text('Other / Tax Cost', rightFooterX + 1.5, rightFooterY + 3.5);
    if (doc.po_tax_cost > 0) {
      pdf.text(`${currencySymbol}${Number(doc.po_tax_cost).toFixed(2)}`, pageWidth - margin - 1.5, rightFooterY + 3.5, { align: 'right' });
    }

    rightFooterY += 6;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text(`Total Amount (${currencyLabel})`, rightFooterX + 1.5, rightFooterY + 3.5);
    pdf.text(`${currencySymbol}${Number(doc.grandTotal || 0).toFixed(2)}`, pageWidth - margin - 1.5, rightFooterY + 3.5, { align: 'right' });

    // Signature aligned to bottom right matching Commercial Invoice PDF
    const footerEndY = Math.min(Math.max(leftFooterY + 15, rightFooterY + 24, targetFooterEndY), targetFooterEndY);

    if (doc.signature) {
      try {
        const imgWidth = 45;
        const imgHeight = 18;
        // Position signature image (45mm x 18mm, identical size to Proforma Invoice) with clean gap above Authorized Signatory
        pdf.addImage(doc.signature, getSignatureFormat(doc.signature), pageWidth - margin - imgWidth - 1.5, footerEndY - 25, imgWidth, imgHeight);
      } catch (e) {
        console.error('Error adding signature image', e);
      }
    }
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.text('Authorized Signatory', pageWidth - margin - 1.5, footerEndY - 4, { align: 'right' });

    // Draw footer border
    pdf.rect(margin, footerStartY, tableWidth, footerEndY - footerStartY);
    pdf.line(margin + footerLeftWidth, footerStartY, margin + footerLeftWidth, footerEndY);
    pdf.line(margin + footerLeftWidth, footerStartY + 28, pageWidth - margin, footerStartY + 28);
  });

  return pdf;
}

// -------------------------------------------------------------
// 1c. Commercial Invoice (Export Invoice) PDF Generator (jsPDF)
// -------------------------------------------------------------
export function generateCommercialInvoicePDF(doc, sellersList = null, options = {}) {
  const currencyLabel = doc.ci_currency?.split('|')[0] || 'USD';
  const currencySymbol = doc.currencySymbol || '$';

  // HSN code for declaration (dynamically extracted from products table)
  const firstHsn = getRexHsnCodes(doc, '');

  // Chunking logic (23 items per page)
  const items = doc.products || [];
  const chunks = [];
  if (items.length === 0) chunks.push([]);
  for (let i = 0; i < items.length; i += 23) {
    chunks.push(items.slice(i, i + 23));
  }

  const calcSubtotal = doc.subtotal !== undefined
    ? Number(doc.subtotal || 0)
    : (doc.products || []).reduce((sum, item) => sum + ((Number(item.qty) || 0) * (Number(item.price) || 0)), 0);
  const freightVal = Number(doc.ci_freight || 0);
  const insuranceVal = Number(doc.ci_insurance || 0);
  const discountVal = Number(doc.ci_discount || 0);
  const includeFreight = Boolean(doc.ci_include_freight);

  const grandTotalVal = doc.ci_include_freight !== undefined
    ? (includeFreight ? (calcSubtotal + freightVal + insuranceVal - discountVal) : (calcSubtotal + insuranceVal - discountVal))
    : Number(doc.grandTotal !== undefined ? doc.grandTotal : (calcSubtotal + freightVal + insuranceVal - discountVal));

  // Create jsPDF instance (A4, portrait, mm units)
  const jsPdfConfig = {
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  };
  if (!options?.noEncryption) {
    jsPdfConfig.encryption = {
      userPassword: '',
      ownerPassword: 'gigabull_secure_pdf_2026',
      userPermissions: ['print']
    };
  }
  const pdf = new jsPDF(jsPdfConfig);

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 7; // Left/right margin
  const topMargin = 14;
  const bottomMargin = 12; // Increased bottom margin (12mm)

  const splitTextToWidth = (text, maxWidth) => {
    if (!text) return [''];
    const cleanText = text.toString().replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const paragraphs = cleanText.split('\n');
    let result = [];
    paragraphs.forEach(p => {
      const lines = pdf.splitTextToSize(p, maxWidth);
      result = result.concat(lines);
    });
    return result;
  };

  // Draw each page
  chunks.forEach((chunk, pageIndex) => {
    if (pageIndex > 0) {
      pdf.addPage();
    }

    // Draw Watermark
    renderPDFWatermark(pdf, doc, doc.ci_s_name);

    let yPos = topMargin;

    // --------------------------
    // Header section
    // --------------------------
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    pdf.text('EXPORT INVOICE', pageWidth / 2, yPos + 2, { align: 'center' });
    pdf.setFontSize(8.5);
    pdf.text('"SUPPLY MEANT FOR EXPORT ON LUT"', pageWidth / 2, yPos + 6, { align: 'center' });
    yPos += 9;

    const masterTableStartY = yPos;
    const tableWidth = pageWidth - margin * 2;
    const leftColWidth = tableWidth * 0.5;
    const rightColWidth = tableWidth * 0.5;

    // --------------------------
    // Master details table
    // --------------------------
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.15);

    let leftColY = masterTableStartY;
    let rightColY = masterTableStartY;

    // Row 1 - Left Column (Exporter details)
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.text('Exporter: ', margin + 2, leftColY + 4);
    const expLabelW = (pdf.getStringUnitWidth('Exporter: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_s_name || '', margin + 2 + expLabelW, leftColY + 4);
    leftColY += 8;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Contact Per: ', margin + 2, leftColY);
    const sContactLabelW = (pdf.getStringUnitWidth('Contact Per: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_s_contact || '', margin + 2 + sContactLabelW, leftColY);
    leftColY += 4.5;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Address: ', margin + 2, leftColY);
    const addrLabelW = (pdf.getStringUnitWidth('Address: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    const exporterAddrLines = splitTextToWidth(doc.ci_s_address || '', leftColWidth - 4 - addrLabelW);
    exporterAddrLines.forEach((line, i) => {
      pdf.text(line, margin + 2 + (i === 0 ? addrLabelW : 0), leftColY + i * 3.8);
    });
    leftColY += (exporterAddrLines.length - 1) * 3.8 + 5;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Email: ', margin + 2, leftColY);
    const emailLabelW = (pdf.getStringUnitWidth('Email: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_s_email || '', margin + 2 + emailLabelW, leftColY);
    leftColY += 4.5;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Mobile: ', margin + 2, leftColY);
    const mobLabelW = (pdf.getStringUnitWidth('Mobile: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_s_mobile || '', margin + 2 + mobLabelW, leftColY);
    leftColY += 4.5;

    // Row 1 - Right Column (Invoice No / Date / Other References)
    pdf.setFont('helvetica', 'bold');
    pdf.text('Invoice No: ', margin + leftColWidth + 2, rightColY + 4);
    const invNoLabelW = (pdf.getStringUnitWidth('Invoice No: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_inv_number || '', margin + leftColWidth + 2 + invNoLabelW, rightColY + 4);

    const dateVal = formatDate(doc.ci_inv_date) || '';
    pdf.setFont('helvetica', 'bold');
    const dateLabelW = (pdf.getStringUnitWidth('Date: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    const dateValW = (pdf.getStringUnitWidth(dateVal) * 8.5) / 2.8346;
    const dateRightMargin = pageWidth - margin - 2;
    const dateX = dateRightMargin - dateValW;
    const labelX = dateX - dateLabelW;
    pdf.setFont('helvetica', 'bold');
    pdf.text('Date: ', labelX, rightColY + 4);
    pdf.setFont('helvetica', 'normal');
    pdf.text(dateVal, dateX, rightColY + 4);
    rightColY += 8;

    pdf.line(margin + leftColWidth, rightColY, pageWidth - margin, rightColY);
    rightColY += 4;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Other Reference(s):', margin + leftColWidth + 2, rightColY);
    rightColY += 4.5;

    pdf.setFont('helvetica', 'bold');
    pdf.text('IEC: ', margin + leftColWidth + 2, rightColY);
    const iecLabelW = (pdf.getStringUnitWidth('IEC: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_s_iec || '', margin + leftColWidth + 2 + iecLabelW, rightColY);
    rightColY += 4;

    pdf.setFont('helvetica', 'bold');
    pdf.text('A.D Code: ', margin + leftColWidth + 2, rightColY);
    const adLabelW = (pdf.getStringUnitWidth('A.D Code: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_s_ad_code || doc.adCode || '', margin + leftColWidth + 2 + adLabelW, rightColY);
    rightColY += 4;

    pdf.setFont('helvetica', 'bold');
    pdf.text('LUT ARN No: ', margin + leftColWidth + 2, rightColY);
    const lutLabelW = (pdf.getStringUnitWidth('LUT ARN No: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_lut || '', margin + leftColWidth + 2 + lutLabelW, rightColY);
    rightColY += 4;

    const masterIfsc = getSellerMasterIFSC(doc, sellersList);
    pdf.setFont('helvetica', 'bold');
    pdf.text('IFSC Code: ', margin + leftColWidth + 2, rightColY);
    const ifscLabelW = (pdf.getStringUnitWidth('IFSC Code: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(masterIfsc, margin + leftColWidth + 2 + ifscLabelW, rightColY);
    rightColY += 4;

    const firstRowEndY = Math.max(leftColY, rightColY);

    // Row 2 - Details (Consignee vs Deliver To)
    const secondRowStartY = firstRowEndY;
    leftColY = secondRowStartY;
    rightColY = secondRowStartY;

    // Consignee Details (left)
    pdf.setFont('helvetica', 'bold');
    pdf.text('Consignee: ', margin + 2, leftColY + 4);
    const consLabelW = (pdf.getStringUnitWidth('Consignee: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_b_name || '', margin + 2 + consLabelW, leftColY + 4);
    leftColY += 8;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Address: ', margin + 2, leftColY);
    const consAddrLabelW = (pdf.getStringUnitWidth('Address: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    const consAddrLines = splitTextToWidth(doc.ci_b_address || '', leftColWidth - 4 - consAddrLabelW);
    consAddrLines.forEach((line, i) => {
      pdf.text(line, margin + 2 + (i === 0 ? consAddrLabelW : 0), leftColY + i * 3.8);
    });
    leftColY += (consAddrLines.length - 1) * 3.8 + 5;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Contact Per: ', margin + 2, leftColY);
    const consContactLabelW = (pdf.getStringUnitWidth('Contact Per: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_b_contact || '', margin + 2 + consContactLabelW, leftColY);
    leftColY += 4.5;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Mobile: ', margin + 2, leftColY);
    const consMobLabelW = (pdf.getStringUnitWidth('Mobile: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_b_mobile || '', margin + 2 + consMobLabelW, leftColY);
    leftColY += 4.5;

    // Deliver To Details (right)
    pdf.setFont('helvetica', 'bold');
    pdf.text('Deliver To: ', margin + leftColWidth + 2, rightColY + 4);
    const delLabelW = (pdf.getStringUnitWidth('Deliver To: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_b_name || '', margin + leftColWidth + 2 + delLabelW, rightColY + 4);
    rightColY += 8;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Address: ', margin + leftColWidth + 2, rightColY);
    const delAddrLabelW = (pdf.getStringUnitWidth('Address: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    const delAddrLines = splitTextToWidth(doc.ci_b_address || '', rightColWidth - 4 - delAddrLabelW);
    delAddrLines.forEach((line, i) => {
      pdf.text(line, margin + leftColWidth + 2 + (i === 0 ? delAddrLabelW : 0), rightColY + i * 3.8);
    });
    rightColY += (delAddrLines.length - 1) * 3.8 + 5;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Contact Per: ', margin + leftColWidth + 2, rightColY);
    const delContactLabelW = (pdf.getStringUnitWidth('Contact Per: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_b_contact || '', margin + leftColWidth + 2 + delContactLabelW, rightColY);
    rightColY += 4;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Mobile: ', margin + leftColWidth + 2, rightColY);
    const delMobLabelW = (pdf.getStringUnitWidth('Mobile: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_b_mobile || '', margin + leftColWidth + 2 + delMobLabelW, rightColY);
    rightColY += 4;

    const secondRowEndY = Math.max(leftColY, rightColY);

    // Draw Master Table Outline
    pdf.rect(margin, masterTableStartY, tableWidth, secondRowEndY - masterTableStartY);
    pdf.line(margin + leftColWidth, masterTableStartY, margin + leftColWidth, secondRowEndY);
    pdf.line(margin, firstRowEndY, pageWidth - margin, firstRowEndY);

    // --------------------------
    // Row 3 - Shipping Details Grid
    // --------------------------
    const shipGridStartY = secondRowEndY;
    const colW = tableWidth / 4;

    // Sub-row 1
    pdf.setFont('helvetica', 'bold');
    pdf.text('Pre-Carriage by:', margin + 2, shipGridStartY + 3.5);
    pdf.text('Place of receipt:', margin + colW + 2, shipGridStartY + 3.5);
    pdf.text('Country of Origin:', margin + colW * 2 + 2, shipGridStartY + 3.5);
    pdf.text('Country of Destination:', margin + colW * 3 + 2, shipGridStartY + 3.5);

    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_pre_carriage || '', margin + 2, shipGridStartY + 7.5);
    pdf.text(doc.ci_receipt_place || '', margin + colW + 2, shipGridStartY + 7.5);
    pdf.text(doc.ci_origin || '', margin + colW * 2 + 2, shipGridStartY + 7.5);
    pdf.text(doc.ci_destination || '', margin + colW * 3 + 2, shipGridStartY + 7.5);

    pdf.line(margin, shipGridStartY + 10, pageWidth - margin, shipGridStartY + 10);

    // Sub-row 2
    const sub2Y = shipGridStartY + 10;
    pdf.setFont('helvetica', 'bold');
    pdf.text('Vessel/Flight No.', margin + 2, sub2Y + 3.5);
    pdf.text('Port of Loading', margin + colW + 2, sub2Y + 3.5);

    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_vessel || '', margin + 2, sub2Y + 7.5);
    pdf.text(doc.ci_port_load || '', margin + colW + 2, sub2Y + 7.5);

    pdf.line(margin, sub2Y + 10, margin + colW * 2, sub2Y + 10);

    // Sub-row 3
    const sub3Y = sub2Y + 10;
    pdf.setFont('helvetica', 'bold');
    pdf.text('Port of Discharge', margin + 2, sub3Y + 3.5);
    pdf.text('Final Port of Delivery', margin + colW + 2, sub3Y + 3.5);

    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_port_discharge || '', margin + 2, sub3Y + 7.5);
    pdf.text(doc.ci_final_dest || '', margin + colW + 2, sub3Y + 7.5);

    // Spanned columns 3 & 4 (Terms & Payment)
    pdf.setFont('helvetica', 'bold');
    pdf.text('Terms of Delivery and Payment:', margin + colW * 2 + 2, sub2Y + 3.5);
    pdf.setFont('helvetica', 'normal');
    const termsLines = splitTextToWidth(doc.ci_terms || '', colW * 2 - 4);
    termsLines.forEach((l, idx) => {
      pdf.text(l, margin + colW * 2 + 2, sub2Y + 7.5 + idx * 3.8);
    });

    // GSTIN in spanned block
    pdf.setFont('helvetica', 'bold');
    pdf.text('GSTIN: ', margin + colW * 2 + 2, sub2Y + 15);
    const gstinLabelW = (pdf.getStringUnitWidth('GSTIN: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.ci_s_gstin || '', margin + colW * 2 + 2 + gstinLabelW, sub2Y + 15);

    const shipGridEndY = sub3Y + 10;

    // Draw grid outlines
    pdf.rect(margin, shipGridStartY, tableWidth, shipGridEndY - shipGridStartY);
    pdf.line(margin + colW, shipGridStartY, margin + colW, shipGridEndY);
    pdf.line(margin + colW * 2, shipGridStartY, margin + colW * 2, shipGridEndY);
    pdf.line(margin + colW * 3, shipGridStartY, margin + colW * 3, sub2Y);

    // --------------------------
    // Product table
    // --------------------------
    yPos = shipGridEndY + 4;
    const productStartY = yPos;
    const productColWidths = [
      tableWidth * 0.10,
      tableWidth * 0.42,
      tableWidth * 0.10,
      tableWidth * 0.10,
      tableWidth * 0.10,
      tableWidth * 0.08,
      tableWidth * 0.10
    ];

    pdf.setFillColor(248, 248, 248);
    pdf.rect(margin, productStartY, tableWidth, 11, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);

    let xCursor = margin;

    // Marks & Nos. - split lines
    pdf.text('Marks', xCursor + productColWidths[0] / 2, productStartY + 5, { align: 'center' });
    pdf.text('& Nos.', xCursor + productColWidths[0] / 2, productStartY + 9, { align: 'center' });
    xCursor += productColWidths[0];

    // Description of Goods.
    pdf.text('Description of Goods.', xCursor + productColWidths[1] / 2, productStartY + 6.5, { align: 'center' });
    xCursor += productColWidths[1];

    // Quantity (Pcs) - split
    pdf.text('Quantity', xCursor + productColWidths[2] / 2, productStartY + 5, { align: 'center' });
    pdf.text('(Pcs)', xCursor + productColWidths[2] / 2, productStartY + 9, { align: 'center' });
    xCursor += productColWidths[2];

    // Net Wt. (Kgs) - split
    pdf.text('Net Wt.', xCursor + productColWidths[3] / 2, productStartY + 5, { align: 'center' });
    pdf.text('(Kgs)', xCursor + productColWidths[3] / 2, productStartY + 9, { align: 'center' });
    xCursor += productColWidths[3];

    // HSN Code
    pdf.text('HSN Code', xCursor + productColWidths[4] / 2, productStartY + 6.5, { align: 'center' });
    xCursor += productColWidths[4];

    // Rate
    pdf.text('Rate', xCursor + productColWidths[5] / 2, productStartY + 5, { align: 'center' });
    pdf.text(`(${currencyLabel})`, xCursor + productColWidths[5] / 2, productStartY + 9, { align: 'center' });
    xCursor += productColWidths[5];

    // Amount
    pdf.text('Amount', xCursor + productColWidths[6] / 2, productStartY + 5, { align: 'center' });
    pdf.text(`(${currencyLabel})`, xCursor + productColWidths[6] / 2, productStartY + 9, { align: 'center' });

    yPos = productStartY + 11.5;

    // Pad to 23 rows
    const paddedChunk = [...chunk];
    while (paddedChunk.length < 23) {
      paddedChunk.push({ marks: '', desc: '', qty: '', wt: '', hsn: '', rate: '', amount: '', isEmpty: true });
    }

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.2);
    paddedChunk.forEach(p => {
      let x = margin;
      const rowHeight = 3.82;
      if (!p.isEmpty) {
        // Marks & Nos
        const marksLines = splitTextToWidth(p.marks || '', productColWidths[0] - 2);
        marksLines.forEach((ml, mi) => {
          pdf.text(ml, x + productColWidths[0] / 2, yPos + (marksLines.length > 1 ? 1.6 + mi * 2.3 : 2.8), { align: 'center' });
        });
        x += productColWidths[0];

        // Description of Goods
        const descLines = splitTextToWidth(p.desc || '', productColWidths[1] - 4);
        descLines.forEach((dl, di) => {
          pdf.text(dl, x + 2, yPos + (descLines.length > 1 ? 1.6 + di * 2.3 : 2.8));
        });
        x += productColWidths[1];

        pdf.text(p.qty?.toString() || '', x + productColWidths[2] / 2, yPos + 2.8, { align: 'center' });
        x += productColWidths[2];

        pdf.text(p.wt?.toString() || '', x + productColWidths[3] / 2, yPos + 2.8, { align: 'center' });
        x += productColWidths[3];

        pdf.text(p.hsn || '', x + productColWidths[4] / 2, yPos + 2.8, { align: 'center' });
        x += productColWidths[4];

        const rateVal = parseFloat(p.price) || 0;
        const amountVal = (parseFloat(p.qty) || 0) * rateVal;

        pdf.text(formatCommercialRate(p.price), x + productColWidths[5] / 2, yPos + 2.8, { align: 'center' });
        x += productColWidths[5];

        pdf.text(amountVal.toFixed(2), x + productColWidths[6] / 2, yPos + 2.8, { align: 'center' });
      }
      yPos += rowHeight;
    });

    // Draw product table borders
    pdf.rect(margin, productStartY, tableWidth, yPos - productStartY);
    let productLineX = margin;
    productColWidths.forEach((w, i) => {
      if (i < productColWidths.length - 1) {
        productLineX += w;
        pdf.line(productLineX, productStartY, productLineX, yPos);
      }
    });
    pdf.line(margin, productStartY + 11, pageWidth - margin, productStartY + 11);

    // --------------------------
    // Footer calculations and declaration (last page only)
    // --------------------------
    if (pageIndex === chunks.length - 1) {
      const footerStartY = yPos;
      const footerLeftWidth = tableWidth * 0.7;
      const footerRightWidth = tableWidth * 0.3;

      // Left column: Dimension & Total text
      let leftFooterY = footerStartY;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      const dimensionLines = splitTextToWidth(doc.ci_dimension || '', footerLeftWidth - 4);
      dimensionLines.forEach(line => {
        pdf.text(line, margin + 2, leftFooterY + 5);
        leftFooterY += 4.5;
      });
      leftFooterY += 2;

      pdf.setFont('helvetica', 'bold');
      const totalSummaryLines = splitTextToWidth(doc.ci_total_text || '', footerLeftWidth - 4);
      totalSummaryLines.forEach(line => {
        pdf.text(line, margin + 2, leftFooterY + 5);
        leftFooterY += 4.5;
      });
      leftFooterY += 5;

      // Right column: Totals calculations
      let rightFooterY = footerStartY;
      const rightFooterX = margin + footerLeftWidth;

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.text(`Total (${currencyLabel}):`, rightFooterX + 2, rightFooterY + 5);
      pdf.text(`${currencySymbol}${Number(calcSubtotal).toFixed(0)}`, pageWidth - margin - 2, rightFooterY + 5, { align: 'right' });
      rightFooterY += 6;

      pdf.text('Freight', rightFooterX + 2, rightFooterY + 5);
      if (freightVal > 0) {
        pdf.text(`${currencySymbol}${Number(freightVal).toFixed(0)}`, pageWidth - margin - 2, rightFooterY + 5, { align: 'right' });
      }
      rightFooterY += 6;

      pdf.text('Insurance:', rightFooterX + 2, rightFooterY + 5);
      if (insuranceVal > 0) {
        pdf.text(`${currencySymbol}${Number(insuranceVal).toFixed(0)}`, pageWidth - margin - 2, rightFooterY + 5, { align: 'right' });
      }
      rightFooterY += 6;

      pdf.text('Discount', rightFooterX + 2, rightFooterY + 5);
      if (discountVal > 0) {
        pdf.text(`${currencySymbol}${Number(discountVal).toFixed(0)}`, pageWidth - margin - 2, rightFooterY + 5, { align: 'right' });
      }
      rightFooterY += 6;

      pdf.setFont('helvetica', 'bold');
      pdf.text(`G.Total (${currencyLabel})`, rightFooterX + 2, rightFooterY + 5);
      pdf.text(`${currencySymbol}${Number(grandTotalVal).toFixed(0)}`, pageWidth - margin - 2, rightFooterY + 5, { align: 'right' });
      rightFooterY += 8;

      const calculationsEndY = rightFooterY;

      // Draw middle horizontal line
      pdf.line(margin, calculationsEndY, pageWidth - margin, calculationsEndY);

      // Draw middle vertical line
      pdf.line(margin + footerLeftWidth, footerStartY, margin + footerLeftWidth, calculationsEndY);

      // Lower Footer Section
      let lowerStartY = calculationsEndY;

      // Amount in words (auto-scaled so that label and words always appear in a single line within the 70% left column)
      const wordsLabel = 'Amount Chargeable in words: ';
      const rawWords = numberToWords(Math.round(grandTotalVal)).toUpperCase().trim();
      const chargeableWords = rawWords.endsWith('ONLY') ? rawWords : (rawWords ? `${rawWords} ONLY` : '');
      const maxLeftColTextWidth = footerLeftWidth - 4;

      // Base font size
      let wordsFontSize = 7.6;
      const labelUnitWidth = pdf.getStringUnitWidth(wordsLabel);
      const wordsUnitWidth = pdf.getStringUnitWidth(chargeableWords);
      const totalLineWidth = ((labelUnitWidth + wordsUnitWidth) * wordsFontSize) / 2.8346;

      // Scale font size down slightly if needed to guarantee single-line fit
      if (totalLineWidth > maxLeftColTextWidth) {
        wordsFontSize = Math.max(5.8, (maxLeftColTextWidth / (totalLineWidth / wordsFontSize)) * 0.98);
      }

      const labelWordsW = (labelUnitWidth * wordsFontSize) / 2.8346;

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(wordsFontSize);
      pdf.text(wordsLabel, margin + 2, lowerStartY + 4.5);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(wordsFontSize);
      pdf.text(chargeableWords, margin + 2 + labelWordsW, lowerStartY + 4.5);

      const wordsEndY = lowerStartY + 5.5;

      let lowerSectionHeight = 29;

      // Declaration Box (Only when REX is applicable, placed dynamically below the words)
      if (isRexApplicableDoc(doc)) {
        const decBoxStartY = wordsEndY + 2;
        const decBoxStartX = margin + 3;
        const decBoxWidth = footerLeftWidth - 6;

        const decBodyText = `The Exporter ${doc.ci_s_name || ''} REX Number: ${doc.ci_s_rex || ''} Date: ${formatDate(doc.ci_inv_date)} of the products covered by this document declares that, except where otherwise clearly indicated, these products are of INDIAN Preferential origin of the generalised system of preferences of the European Union and that the origin criterion met is P (Products wholly obtain) HS Code ${firstHsn}`;

        const innerTextWidth = decBoxWidth - 6;
        const fontSize = 7.5;
        const lineHeight = 3.2;

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(fontSize);
        const boldLabel = 'Declaration: ';
        const boldLabelW = (pdf.getStringUnitWidth(boldLabel) * fontSize) / 2.8346;

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(fontSize);

        // Calculate line 0 words alongside bold "Declaration: "
        const words = decBodyText.split(' ');
        let line0BodyWords = [];
        let remainingWords = [];

        for (let i = 0; i < words.length; i++) {
          const testStr = [...line0BodyWords, words[i]].join(' ');
          const testW = (pdf.getStringUnitWidth(testStr) * fontSize) / 2.8346;
          if (testW <= innerTextWidth - boldLabelW) {
            line0BodyWords.push(words[i]);
          } else {
            remainingWords = words.slice(i);
            break;
          }
        }

        const line0Body = line0BodyWords.join(' ');
        const remainingText = remainingWords.join(' ');
        const remainingLines = remainingText ? splitTextToWidth(remainingText, innerTextWidth) : [];
        const totalLinesCount = 1 + remainingLines.length;

        const decBoxHeight = 2.5 + totalLinesCount * lineHeight + 2.5;

        pdf.setDrawColor(180, 180, 180);
        pdf.rect(decBoxStartX, decBoxStartY, decBoxWidth, decBoxHeight);
        pdf.setDrawColor(0, 0, 0);

        // Center line 0 containing both bold "Declaration: " and initial normal body text
        const boxCenterX = decBoxStartX + decBoxWidth / 2;
        let textY = decBoxStartY + 3.8;

        const line0BodyW = (pdf.getStringUnitWidth(line0Body) * fontSize) / 2.8346;
        const totalLine0W = boldLabelW + line0BodyW;
        const line0StartX = boxCenterX - totalLine0W / 2;

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(fontSize);
        pdf.text(boldLabel, line0StartX, textY);

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(fontSize);
        pdf.text(line0Body, line0StartX + boldLabelW, textY);
        textY += lineHeight;

        // Center all subsequent lines
        remainingLines.forEach((line) => {
          pdf.text(line, boxCenterX, textY, { align: 'center' });
          textY += lineHeight;
        });

        lowerSectionHeight = Math.max(29, (decBoxStartY - lowerStartY) + decBoxHeight + 2.5);
      } else {
        lowerSectionHeight = Math.max(29, (wordsEndY - lowerStartY) + 3);
      }

      // Right column - Signatures (image + Authorized Signatory text) aligned cleanly inside right column
      const authSignatoryY = lowerStartY + lowerSectionHeight - 3.5;
      if (doc.signature) {
        try {
          const imgWidth = 35;
          const imgHeight = 13;
          const imgY = authSignatoryY - imgHeight - 3;
          const imgX = pageWidth - margin - imgWidth - 3;
          pdf.addImage(doc.signature, getSignatureFormat(doc.signature), imgX, imgY, imgWidth, imgHeight);
        } catch (e) {
          console.error('Error adding signature', e);
        }
      }

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.text('Authorized Signatory', pageWidth - margin - 3, authSignatoryY, { align: 'right' });

      const finalFooterEndY = lowerStartY + lowerSectionHeight;

      // Draw overall borders
      pdf.rect(margin, footerStartY, tableWidth, finalFooterEndY - footerStartY);
      pdf.line(margin + footerLeftWidth, calculationsEndY, margin + footerLeftWidth, finalFooterEndY);
    } else {
      // Non-last pages: Draw simple rectangle to finish the layout
      pdf.rect(margin, yPos, tableWidth, 10);
    }
  });

  return pdf;
}

// -------------------------------------------------------------
// 2. Commercial Invoice PDF Template
// -------------------------------------------------------------
export function CommercialInvoicePDF({ doc, sellersList }) {
  const currencyLabel = doc.ci_currency?.split('|')[0] || 'USD';
  const currencySymbol = doc.currencySymbol || '$';

  // HSN code for declaration (dynamically extracted from products table)
  const firstHsn = getRexHsnCodes(doc, '');

  // Chunking logic (23 items per page)
  const items = doc.products || [];
  const chunks = [];
  if (items.length === 0) chunks.push([]);
  for (let i = 0; i < items.length; i += 23) {
    chunks.push(items.slice(i, i + 23));
  }

  const calcSubtotal = doc.subtotal !== undefined
    ? Number(doc.subtotal || 0)
    : (doc.products || []).reduce((sum, item) => sum + ((Number(item.qty) || 0) * (Number(item.price) || 0)), 0);
  const freightVal = Number(doc.ci_freight || 0);
  const insuranceVal = Number(doc.ci_insurance || 0);
  const discountVal = Number(doc.ci_discount || 0);
  const includeFreight = Boolean(doc.ci_include_freight);

  const grandTotalVal = doc.ci_include_freight !== undefined
    ? (includeFreight ? (calcSubtotal + freightVal + insuranceVal - discountVal) : (calcSubtotal + insuranceVal - discountVal))
    : Number(doc.grandTotal !== undefined ? doc.grandTotal : (calcSubtotal + freightVal + insuranceVal - discountVal));

  return (
    <div>
      {chunks.map((chunk, idx) => {
        const isLastPage = idx === chunks.length - 1;
        const paddedChunk = [...chunk];
        while (paddedChunk.length < 23) {
          paddedChunk.push({ marks: '', desc: '', qty: '', wt: '', hsn: '', rate: '', amount: '', isEmpty: true });
        }

        return (
          <div key={idx} className="invoice-page relative" style={{ boxSizing: 'border-box', paddingBottom: '25mm' }}>
            {/* Watermark */}
            <PDFWatermark doc={doc} companyName={doc.ci_s_name} />

            <div style={{ textAlign: 'center', marginBottom: '8px' }}>
              <div style={{ fontSize: '18px', fontWeight: 'bold', letterSpacing: '1px', marginBottom: '2px' }}>EXPORT INVOICE</div>
              <div style={{ fontSize: '10px', fontWeight: 'bold' }}>"SUPPLY MEANT FOR EXPORT ON LUT"</div>
            </div>

            {/* Top Info section */}
            <div id="top-section">
              <table className="pdf-master-table">
                <tbody>
                  <tr>
                    <td className="col-50" rowSpan="2" style={{ paddingRight: '15px', verticalAlign: 'top' }}>
                      <div style={{ display: 'flex', marginBottom: '4px' }}>
                        <strong style={{ width: '80px' }}>Exporter:</strong>
                        <span style={{ flexGrow: 1 }}>{doc.ci_s_name}</span>
                      </div>
                      <div style={{ display: 'flex', marginBottom: '4px' }}>
                        <strong style={{ width: '80px' }}>Contact Per:</strong>
                        <span style={{ flexGrow: 1 }}>{doc.ci_s_contact}</span>
                      </div>
                      <div style={{ display: 'flex', marginBottom: '4px' }}>
                        <strong style={{ width: '80px' }}>Address:</strong>
                        <span className="pre-line" style={{ flexGrow: 1 }}>{doc.ci_s_address}</span>
                      </div>
                      <div style={{ display: 'flex', marginBottom: '4px' }}>
                        <strong style={{ width: '80px' }}>Email:</strong>
                        <span style={{ flexGrow: 1 }}>{doc.ci_s_email}</span>
                      </div>
                      <div style={{ display: 'flex' }}>
                        <strong style={{ width: '80px' }}>Mobile:</strong>
                        <span style={{ flexGrow: 1 }}>{doc.ci_s_mobile}</span>
                      </div>
                    </td>
                    <td className="col-50" style={{ padding: '5px 6px', verticalAlign: 'top' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span><strong>Invoice No:</strong> {doc.ci_inv_number}</span>
                        <span><strong>Date:</strong> {formatDate(doc.ci_inv_date)}</span>
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td className="col-50" style={{ padding: '5px 6px', verticalAlign: 'top' }}>
                      <strong>Other Reference(s):</strong><br />
                      <strong>IEC:</strong> {doc.ci_s_iec}<br />
                      <strong>A.D Code:</strong> {doc.ci_s_ad_code || doc.adCode || ''}<br />
                      <strong>LUT ARN No:</strong> {doc.ci_lut || ''}<br />
                      <strong>IFSC Code:</strong> {getSellerMasterIFSC(doc, sellersList)}
                    </td>
                  </tr>
                  <tr>
                    <td className="col-50" style={{ verticalAlign: 'top' }}>
                      <strong>Consignee:</strong> {doc.ci_b_name}<br />
                      <strong>Address:</strong> <span className="pre-line">{doc.ci_b_address}</span><br />
                      <strong>Contact Per:</strong> {doc.ci_b_contact}<br />
                      <strong>Mobile:</strong> {doc.ci_b_mobile}
                    </td>
                    <td className="col-50" style={{ verticalAlign: 'top' }}>
                      <strong>Deliver To:</strong> {doc.ci_b_name}<br />
                      <strong>Address:</strong> <span className="pre-line">{doc.ci_b_address}</span><br />
                      <strong>Contact Per:</strong> {doc.ci_b_contact}<br />
                      <strong>Mobile:</strong> {doc.ci_b_mobile}
                    </td>
                  </tr>
                </tbody>
              </table>

              <table className="pdf-master-table">
                <tbody>
                  <tr>
                    <td style={{ width: '25%' }}><strong>Pre-Carriage by:</strong><br />{doc.ci_pre_carriage}</td>
                    <td style={{ width: '25%' }}><strong>Place of receipt:</strong><br />{doc.ci_receipt_place}</td>
                    <td style={{ width: '25%' }}><strong>Country of Origin:</strong><br />{doc.ci_origin}</td>
                    <td style={{ width: '25%' }}><strong>Country of Destination:</strong><br />{doc.ci_destination}</td>
                  </tr>
                  <tr>
                    <td><strong>Vessel/Flight No.</strong><br />{doc.ci_vessel}</td>
                    <td><strong>Port of Loading</strong><br />{doc.ci_port_load}</td>
                    <td colSpan="2" rowSpan="2" style={{ verticalAlign: 'top' }}>
                      <strong>Terms of Delivery and Payment:</strong><br />
                      {doc.ci_terms}<br /><br />
                      <strong>GSTIN:</strong> {doc.ci_s_gstin}
                    </td>
                  </tr>
                  <tr>
                    <td><strong>Port of Discharge</strong><br />{doc.ci_port_discharge}</td>
                    <td><strong>Final Port of Delivery</strong><br />{doc.ci_final_dest}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Product wrapper */}
            <div className="products-wrapper" style={{ flexGrow: 1 }}>
              <table className="products-table-pdf" style={{ borderBottom: 'none' }}>
                <thead>
                  <tr style={{ backgroundColor: '#fcfcfc' }}>
                    <th className="pdf-center font-bold" style={{ width: '10%' }}>Marks &amp; Nos.</th>
                    <th className="pdf-center font-bold" style={{ width: '42%' }}>Description of Goods.</th>
                    <th className="pdf-center font-bold" style={{ width: '10%' }}>Quantity (Pcs)</th>
                    <th className="pdf-center font-bold" style={{ width: '10%' }}>Net Wt. (Kgs)</th>
                    <th className="pdf-center font-bold" style={{ width: '10%' }}>HSN Code</th>
                    <th className="pdf-center font-bold" style={{ width: '8%' }}>Rate ({currencyLabel})</th>
                    <th className="pdf-center font-bold" style={{ width: '10%' }}>Amount ({currencyLabel})</th>
                  </tr>
                </thead>
                <tbody className="ci-bind-item_body">
                  {paddedChunk.map((p, pIdx) => (
                    <tr key={pIdx}>
                      {p.isEmpty ? (
                        <>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                        </>
                      ) : (
                        <>
                          <td className="pre-line" style={{ verticalAlign: 'top' }}>{p.marks}</td>
                          <td style={{ verticalAlign: 'top' }}>{p.desc}</td>
                          <td className="pdf-center" style={{ verticalAlign: 'top' }}>{p.qty}</td>
                          <td className="pdf-center" style={{ verticalAlign: 'top' }}>{p.wt}</td>
                          <td className="pdf-center" style={{ verticalAlign: 'top' }}>{p.hsn}</td>
                          <td className="pdf-center" style={{ verticalAlign: 'top' }}>{formatCommercialRate(p.price)}</td>
                          <td className="pdf-center" style={{ verticalAlign: 'top' }}>{((parseFloat(p.qty) || 0) * (parseFloat(p.price) || 0)).toFixed(2)}</td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Bottom section */}
            <div className="bottom-section" style={{ display: isLastPage ? 'block' : 'none' }}>
              <table className="pdf-master-table" style={{ marginBottom: 0 }}>
                <tbody>
                  <tr>
                    <td style={{ width: '70%', padding: '10px 6px', verticalAlign: 'top', borderTop: '1px solid #999 !important' }} rowSpan="5">
                      <div className="pre-line" style={{ marginBottom: '4px', fontWeight: 'normal' }}>
                        {doc.ci_dimension}
                      </div>
                      <div className="pre-line" style={{ fontWeight: 'bold' }}>
                        {doc.ci_total_text}
                      </div>
                    </td>
                    <td style={{ width: '15%', borderTop: '1px solid #999 !important', borderLeft: '1px solid #999 !important' }}>
                      Total ({currencyLabel}):
                    </td>
                    <td style={{ width: '15%', borderTop: '1px solid #999 !important' }} className="pdf-right">
                      {currencySymbol}{Number(calcSubtotal).toFixed(0)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ borderLeft: '1px solid #999 !important' }}>Freight</td>
                    <td className="pdf-right">
                      {freightVal > 0 ? `${currencySymbol}${Number(freightVal).toFixed(0)}` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ borderLeft: '1px solid #999 !important' }}>Insurance:</td>
                    <td className="pdf-right">
                      {insuranceVal > 0 ? `${currencySymbol}${Number(insuranceVal).toFixed(0)}` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ borderLeft: '1px solid #999 !important' }}>Discount</td>
                    <td className="pdf-right">
                      {discountVal > 0 ? `${currencySymbol}${Number(discountVal).toFixed(0)}` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ borderLeft: '1px solid #999 !important', borderBottom: 'none' }}><strong>G.Total ({currencyLabel})</strong></td>
                    <td className="pdf-right" style={{ borderBottom: 'none' }}>
                      <strong>{currencySymbol}{Number(grandTotalVal).toFixed(0)}</strong>
                    </td>
                  </tr>
                  <tr>
                    <td style={{ width: '70%', maxWidth: '70%', padding: '6px 8px', borderBottom: '1px solid #999', verticalAlign: 'top', wordBreak: 'break-word', boxSizing: 'border-box' }}>
                      <div style={{ marginBottom: '4px', fontSize: '9px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: '1.2' }}>
                        <strong>Amount Chargeable in words:</strong> <span style={{ textTransform: 'uppercase' }}>{numberToWords(Math.round(grandTotalVal))}</span>
                      </div>
                      {isRexApplicableDoc(doc) && (
                        <div style={{
                          border: '1px solid #999',
                          padding: '6px 10px',
                          textAlign: 'center',
                          borderRadius: '4px',
                          fontSize: '8.5px',
                          marginTop: '6px',
                          lineHeight: '1.3',
                          boxSizing: 'border-box',
                          wordBreak: 'break-word',
                          overflowWrap: 'break-word',
                          maxWidth: '100%'
                        }}>
                          <strong>Declaration:</strong> The Exporter {doc.ci_s_name} REX Number: {doc.ci_s_rex} Date: {formatDate(doc.ci_inv_date)} of the products covered by this document declares that, except where otherwise clearly indicated, these products are of INDIAN Preferential origin of the generalised system of preferences of the European Union and that the origin criterion met is P (Products wholly obtain) HS Code {firstHsn}
                        </div>
                      )}
                    </td>
                    <td colSpan="2" style={{ width: '30%', minWidth: '30%', verticalAlign: 'bottom', textAlign: 'right', padding: '6px 8px', borderTop: '1px solid #999', borderBottom: '1px solid #999', borderLeft: '1px solid #999 !important', boxSizing: 'border-box' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'flex-end', height: '100%' }}>
                        <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'flex-end' }}>
                          {doc.signature && (
                            <img src={doc.signature} alt="Exporter Signature" style={{ maxHeight: '35px', maxWidth: '120px', objectFit: 'contain', marginBottom: '8px' }} />
                          )}
                          <div style={{ fontSize: '10.5px' }}><strong>Authorized Signatory</strong></div>
                        </div>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// -------------------------------------------------------------
// 3. Packing List PDF Template
// -------------------------------------------------------------
// -------------------------------------------------------------
// 3c. Packing List PDF Generator (jsPDF)
// -------------------------------------------------------------
export function generatePackingListPDF(doc, sellersList = null, options = {}) {
  // HSN code for declaration (dynamically extracted from products table)
  const firstHsn = getRexHsnCodes(doc, '42023120');

  // Chunking logic (20 items per page)
  const items = doc.products || [];
  const chunks = [];
  if (items.length === 0) chunks.push([]);
  for (let i = 0; i < items.length; i += 20) {
    chunks.push(items.slice(i, i + 20));
  }

  // Create jsPDF instance
  const jsPdfConfig = {
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  };
  if (!options?.noEncryption) {
    jsPdfConfig.encryption = {
      userPassword: '',
      ownerPassword: 'gigabull_secure_pdf_2026',
      userPermissions: ['print']
    };
  }
  const pdf = new jsPDF(jsPdfConfig);

  const pageWidth = pdf.internal.pageSize.getWidth();
  const margin = 7;
  const topMargin = 14;

  const splitTextToWidth = (text, maxWidth) => {
    if (!text) return [''];
    const cleanText = text.toString().replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const paragraphs = cleanText.split('\n');
    let result = [];
    paragraphs.forEach(p => {
      const lines = pdf.splitTextToSize(p, maxWidth);
      result = result.concat(lines);
    });
    return result;
  };

  chunks.forEach((chunk, pageIndex) => {
    if (pageIndex > 0) {
      pdf.addPage();
    }

    // Draw Watermark
    renderPDFWatermark(pdf, doc, doc.pl_s_name);

    let yPos = topMargin;

    // Header
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    pdf.text('PACKING LIST', pageWidth / 2, yPos + 2, { align: 'center' });
    pdf.setFontSize(8.5);
    pdf.text('"SUPPLY MEANT FOR EXPORT ON LUT"', pageWidth / 2, yPos + 6, { align: 'center' });
    yPos += 9;

    const masterTableStartY = yPos;
    const tableWidth = pageWidth - margin * 2;
    const leftColWidth = tableWidth * 0.5;
    const rightColWidth = tableWidth * 0.5;

    // Master table
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.15);

    let leftColY = masterTableStartY;
    let rightColY = masterTableStartY;

    // Row 1 - Left Column (Exporter details)
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.text('Exporter: ', margin + 2, leftColY + 4);
    const expLabelW = (pdf.getStringUnitWidth('Exporter: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.pl_s_name || '', margin + 2 + expLabelW, leftColY + 4);
    leftColY += 8;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Contact Per: ', margin + 2, leftColY);
    const plContactLabelW = (pdf.getStringUnitWidth('Contact Per: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.pl_s_contact || '', margin + 2 + plContactLabelW, leftColY);
    leftColY += 4.5;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Address: ', margin + 2, leftColY);
    const addrLabelW = (pdf.getStringUnitWidth('Address: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    const exporterAddrLines = splitTextToWidth(doc.pl_s_address || '', leftColWidth - 4 - addrLabelW);
    exporterAddrLines.forEach((line, i) => {
      pdf.text(line, margin + 2 + (i === 0 ? addrLabelW : 0), leftColY + i * 3.8);
    });
    leftColY += (exporterAddrLines.length - 1) * 3.8 + 5;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Email: ', margin + 2, leftColY);
    const emailLabelW = (pdf.getStringUnitWidth('Email: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.pl_s_email || '', margin + 2 + emailLabelW, leftColY);
    leftColY += 4;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Mobile: ', margin + 2, leftColY);
    const mobLabelW = (pdf.getStringUnitWidth('Mobile: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.pl_s_mobile || '', margin + 2 + mobLabelW, leftColY);
    leftColY += 4;

    // Row 1 - Right Column (Invoice No / Date / Other References)
    pdf.setFont('helvetica', 'bold');
    pdf.text('Invoice No: ', margin + leftColWidth + 2, rightColY + 4);
    const invNoLabelW = (pdf.getStringUnitWidth('Invoice No: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.pl_inv_number || '', margin + leftColWidth + 2 + invNoLabelW, rightColY + 4);

    const dateVal = formatDate(doc.pl_inv_date) || '';
    pdf.setFont('helvetica', 'bold');
    const dateLabelW = (pdf.getStringUnitWidth('Date: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    const dateValW = (pdf.getStringUnitWidth(dateVal) * 8.5) / 2.8346;
    const dateRightMargin = pageWidth - margin - 2;
    const dateX = dateRightMargin - dateValW;
    const labelX = dateX - dateLabelW;
    pdf.setFont('helvetica', 'bold');
    pdf.text('Date: ', labelX, rightColY + 4);
    pdf.setFont('helvetica', 'normal');
    pdf.text(dateVal, dateX, rightColY + 4);
    rightColY += 8;

    pdf.line(margin + leftColWidth, rightColY, pageWidth - margin, rightColY);
    rightColY += 4;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Other Reference(s):', margin + leftColWidth + 2, rightColY);
    rightColY += 4.5;

    pdf.setFont('helvetica', 'normal');
    pdf.text(`IEC: ${doc.pl_s_iec || ''}`, margin + leftColWidth + 2, rightColY);
    rightColY += 4;
    pdf.text(`A.D Code: ${doc.pl_s_ad_code || doc.adCode || ''}`, margin + leftColWidth + 2, rightColY);
    rightColY += 4;
    pdf.text(`LUT ARN No: ${doc.pl_lut || ''}`, margin + leftColWidth + 2, rightColY);
    rightColY += 4;
    const masterIfsc = getSellerMasterIFSC(doc, sellersList);
    pdf.text(`IFSC Code: ${masterIfsc}`, margin + leftColWidth + 2, rightColY);
    rightColY += 4;

    const firstRowEndY = Math.max(leftColY, rightColY);

    // Row 2 - Details (Consignee vs Deliver To)
    const secondRowStartY = firstRowEndY;
    leftColY = secondRowStartY;
    rightColY = secondRowStartY;

    // Consignee details
    pdf.setFont('helvetica', 'bold');
    pdf.text('Consignee: ', margin + 2, leftColY + 4);
    const consLabelW = (pdf.getStringUnitWidth('Consignee: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.pl_b_name || '', margin + 2 + consLabelW, leftColY + 4);
    leftColY += 8;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Address: ', margin + 2, leftColY);
    const consAddrLabelW = (pdf.getStringUnitWidth('Address: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    const consAddrLines = splitTextToWidth(doc.pl_b_address || '', leftColWidth - 4 - consAddrLabelW);
    consAddrLines.forEach((line, i) => {
      pdf.text(line, margin + 2 + (i === 0 ? consAddrLabelW : 0), leftColY + i * 3.8);
    });
    leftColY += (consAddrLines.length - 1) * 3.8 + 5;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Contact Per: ', margin + 2, leftColY);
    const consContactLabelW = (pdf.getStringUnitWidth('Contact Per: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.pl_b_contact || '', margin + 2 + consContactLabelW, leftColY);
    leftColY += 4;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Mobile: ', margin + 2, leftColY);
    const consMobLabelW = (pdf.getStringUnitWidth('Mobile: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.pl_b_mobile || '', margin + 2 + consMobLabelW, leftColY);
    leftColY += 4;

    // Deliver To details
    pdf.setFont('helvetica', 'bold');
    pdf.text('Deliver To: ', margin + leftColWidth + 2, rightColY + 4);
    const delLabelW = (pdf.getStringUnitWidth('Deliver To: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.pl_b_name || '', margin + leftColWidth + 2 + delLabelW, rightColY + 4);
    rightColY += 8;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Address: ', margin + leftColWidth + 2, rightColY);
    const delAddrLabelW = (pdf.getStringUnitWidth('Address: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    const delAddrLines = splitTextToWidth(doc.pl_b_address || '', rightColWidth - 4 - delAddrLabelW);
    delAddrLines.forEach((line, i) => {
      pdf.text(line, margin + leftColWidth + 2 + (i === 0 ? delAddrLabelW : 0), rightColY + i * 3.8);
    });
    rightColY += (delAddrLines.length - 1) * 3.8 + 5;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Contact Per: ', margin + leftColWidth + 2, rightColY);
    const delContactLabelW = (pdf.getStringUnitWidth('Contact Per: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.pl_b_contact || '', margin + leftColWidth + 2 + delContactLabelW, rightColY);
    rightColY += 4;

    pdf.setFont('helvetica', 'bold');
    pdf.text('Mobile: ', margin + leftColWidth + 2, rightColY);
    const delMobLabelW = (pdf.getStringUnitWidth('Mobile: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.pl_b_mobile || '', margin + leftColWidth + 2 + delMobLabelW, rightColY);
    rightColY += 4;

    const secondRowEndY = Math.max(leftColY, rightColY);

    pdf.rect(margin, masterTableStartY, tableWidth, secondRowEndY - masterTableStartY);
    pdf.line(margin + leftColWidth, masterTableStartY, margin + leftColWidth, secondRowEndY);
    pdf.line(margin, firstRowEndY, pageWidth - margin, firstRowEndY);

    // Row 3 - Shipping Grid
    const shipGridStartY = secondRowEndY;
    const colW = tableWidth / 4;

    // Sub-row 1
    pdf.setFont('helvetica', 'bold');
    pdf.text('Pre-Carriage by:', margin + 2, shipGridStartY + 3.5);
    pdf.text('Place of receipt:', margin + colW + 2, shipGridStartY + 3.5);
    pdf.text('Country of Origin:', margin + colW * 2 + 2, shipGridStartY + 3.5);
    pdf.text('Country of Destination:', margin + colW * 3 + 2, shipGridStartY + 3.5);

    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.pl_pre_carriage || '', margin + 2, shipGridStartY + 7.5);
    pdf.text(doc.pl_receipt_place || '', margin + colW + 2, shipGridStartY + 7.5);
    pdf.text(doc.pl_origin || '', margin + colW * 2 + 2, shipGridStartY + 7.5);
    pdf.text(doc.pl_destination || '', margin + colW * 3 + 2, shipGridStartY + 7.5);

    pdf.line(margin, shipGridStartY + 10, pageWidth - margin, shipGridStartY + 10);

    // Sub-row 2
    const sub2Y = shipGridStartY + 10;
    pdf.setFont('helvetica', 'bold');
    pdf.text('Vessel/Flight No.', margin + 2, sub2Y + 3.5);
    pdf.text('Port of Loading', margin + colW + 2, sub2Y + 3.5);

    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.pl_vessel || '', margin + 2, sub2Y + 7.5);
    pdf.text(doc.pl_port_load || '', margin + colW + 2, sub2Y + 7.5);

    pdf.line(margin, sub2Y + 10, margin + colW * 2, sub2Y + 10);

    // Sub-row 3
    const sub3Y = sub2Y + 10;
    pdf.setFont('helvetica', 'bold');
    pdf.text('Port of Discharge', margin + 2, sub3Y + 3.5);
    pdf.text('Final Port of Delivery', margin + colW + 2, sub3Y + 3.5);

    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.pl_port_discharge || '', margin + 2, sub3Y + 7.5);
    pdf.text(doc.pl_final_dest || '', margin + colW + 2, sub3Y + 7.5);

    // Terms
    pdf.setFont('helvetica', 'bold');
    pdf.text('Terms of Delivery and Payment:', margin + colW * 2 + 2, sub2Y + 3.5);
    pdf.setFont('helvetica', 'normal');
    const termsLines = splitTextToWidth(doc.pl_terms || '', colW * 2 - 4);
    termsLines.forEach((l, idx) => {
      pdf.text(l, margin + colW * 2 + 2, sub2Y + 7.5 + idx * 3.8);
    });

    pdf.setFont('helvetica', 'bold');
    pdf.text('GSTIN: ', margin + colW * 2 + 2, sub2Y + 15);
    const gstinLabelW = (pdf.getStringUnitWidth('GSTIN: ') * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    pdf.text(doc.pl_s_gstin || '', margin + colW * 2 + 2 + gstinLabelW, sub2Y + 15);

    const shipGridEndY = sub3Y + 10;

    pdf.rect(margin, shipGridStartY, tableWidth, shipGridEndY - shipGridStartY);
    pdf.line(margin + colW, shipGridStartY, margin + colW, shipGridEndY);
    pdf.line(margin + colW * 2, shipGridStartY, margin + colW * 2, shipGridEndY);
    pdf.line(margin + colW * 3, shipGridStartY, margin + colW * 3, sub2Y);

    // --------------------------
    // Product table
    // --------------------------
    yPos = shipGridEndY + 4;
    const productStartY = yPos;
    const productColWidths = [
      tableWidth * 0.12, // Marks & Nos
      tableWidth * 0.18, // No & Kind of Pkgs
      tableWidth * 0.38, // Description
      tableWidth * 0.10, // Quantity Pcs
      tableWidth * 0.11, // Net weight
      tableWidth * 0.11  // Gross weight
    ];

    pdf.setFillColor(248, 248, 248);
    pdf.rect(margin, productStartY, tableWidth, 11, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);

    let xCursor = margin;

    // Marks & Nos
    pdf.text('Marks & Nos.', xCursor + productColWidths[0] / 2, productStartY + 5, { align: 'center' });
    pdf.text('Container.No.', xCursor + productColWidths[0] / 2, productStartY + 9, { align: 'center' });
    xCursor += productColWidths[0];

    // No. & Kind of Packages
    pdf.text('No. & Kind of', xCursor + productColWidths[1] / 2, productStartY + 5, { align: 'center' });
    pdf.text('Packages.', xCursor + productColWidths[1] / 2, productStartY + 9, { align: 'center' });
    xCursor += productColWidths[1];

    // Description of Goods.
    pdf.text('Description of Goods.', xCursor + productColWidths[2] / 2, productStartY + 6.5, { align: 'center' });
    xCursor += productColWidths[2];

    // Quantity (In Pcs)
    pdf.text('Quantity', xCursor + productColWidths[3] / 2, productStartY + 5, { align: 'center' });
    pdf.text('(In Pcs)', xCursor + productColWidths[3] / 2, productStartY + 9, { align: 'center' });
    xCursor += productColWidths[3];

    // Net Wt. (Kgs)
    pdf.text('Net Wt.', xCursor + productColWidths[4] / 2, productStartY + 5, { align: 'center' });
    pdf.text('(Kgs)', xCursor + productColWidths[4] / 2, productStartY + 9, { align: 'center' });
    xCursor += productColWidths[4];

    // Gross Wt. (Kgs)
    pdf.text('Gross Wt.', xCursor + productColWidths[5] / 2, productStartY + 5, { align: 'center' });
    pdf.text('(Kgs)', xCursor + productColWidths[5] / 2, productStartY + 9, { align: 'center' });

    yPos = productStartY + 12;

    const paddedChunk = [...chunk];
    while (paddedChunk.length < 20) {
      paddedChunk.push({ marks: '', pkgs: '', desc: '', qty: '', nwt: '', gwt: '', isEmpty: true });
    }

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    paddedChunk.forEach(p => {
      let x = margin;
      const rowHeight = 5.2;
      if (!p.isEmpty) {
        // Marks
        const marksLines = splitTextToWidth(p.marks || '', productColWidths[0] - 2);
        marksLines.forEach((ml, mi) => {
          pdf.text(ml, x + productColWidths[0] / 2, yPos + 3.6 + mi * 3, { align: 'center' });
        });
        x += productColWidths[0];

        // Packages
        const pkgsLines = splitTextToWidth(p.pkgs || '', productColWidths[1] - 2);
        pkgsLines.forEach((pl, pi) => {
          pdf.text(pl, x + productColWidths[1] / 2, yPos + 3.6 + pi * 3, { align: 'center' });
        });
        x += productColWidths[1];

        // Description
        const descLines = splitTextToWidth(p.desc || '', productColWidths[2] - 4);
        descLines.forEach((dl, di) => {
          pdf.text(dl, x + 2, yPos + 3.6 + di * 3);
        });
        x += productColWidths[2];

        const formatBlank = (val) => {
          if (val === undefined || val === null || val === '') return '';
          return val.toString().replace(/\.00$/, '');
        };

        pdf.text(formatBlank(p.qty), x + productColWidths[3] / 2, yPos + 3.6, { align: 'center' });
        x += productColWidths[3];

        pdf.text(formatBlank(p.nwt), x + productColWidths[4] / 2, yPos + 3.6, { align: 'center' });
        x += productColWidths[4];

        pdf.text(formatBlank(p.gwt), x + productColWidths[5] / 2, yPos + 3.6, { align: 'center' });
      }
      yPos += rowHeight;
    });

    // Draw product table borders
    pdf.rect(margin, productStartY, tableWidth, yPos - productStartY);
    let productLineX = margin;
    productColWidths.forEach((w, i) => {
      if (i < productColWidths.length - 1) {
        productLineX += w;
        pdf.line(productLineX, productStartY, productLineX, yPos);
      }
    });
    pdf.line(margin, productStartY + 11, pageWidth - margin, productStartY + 11);

    // Bottom totals & signature (last page only)
    if (pageIndex === chunks.length - 1) {
      // Total Row
      const totalRowStartY = yPos;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);

      const colSpannedW = productColWidths[0] + productColWidths[1] + productColWidths[2];
      pdf.text('Total:', margin + colSpannedW - 3, totalRowStartY + 4.5, { align: 'right' });

      // Quantity total
      const qTot = (doc.totalQty !== undefined && doc.totalQty !== null && doc.totalQty !== '') ? doc.totalQty.toString() : '';
      pdf.text(qTot, margin + colSpannedW + productColWidths[3] / 2, totalRowStartY + 4.5, { align: 'center' });
      // Net weight total
      const nTot = (doc.totalNetWeight !== undefined && doc.totalNetWeight !== null && doc.totalNetWeight !== '' && Number(doc.totalNetWeight) > 0) ? Number(doc.totalNetWeight).toFixed(2).replace(/\.00$/, '') : '';
      pdf.text(nTot, margin + colSpannedW + productColWidths[3] + productColWidths[4] / 2, totalRowStartY + 4.5, { align: 'center' });
      // Gross weight total
      const gTot = (doc.totalGrossWeight !== undefined && doc.totalGrossWeight !== null && doc.totalGrossWeight !== '' && Number(doc.totalGrossWeight) > 0) ? Number(doc.totalGrossWeight).toFixed(2).replace(/\.00$/, '') : '';
      pdf.text(gTot, margin + colSpannedW + productColWidths[3] + productColWidths[4] + productColWidths[5] / 2, totalRowStartY + 4.5, { align: 'center' });

      pdf.line(margin, totalRowStartY + 6.4, pageWidth - margin, totalRowStartY + 6.4);
      pdf.line(margin + colSpannedW, totalRowStartY, margin + colSpannedW, totalRowStartY + 6.4);
      pdf.line(margin + colSpannedW + productColWidths[3], totalRowStartY, margin + colSpannedW + productColWidths[3], totalRowStartY + 6.4);
      pdf.line(margin + colSpannedW + productColWidths[3] + productColWidths[4], totalRowStartY, margin + colSpannedW + productColWidths[3] + productColWidths[4], totalRowStartY + 6.4);

      yPos = totalRowStartY + 6.4;

      // Dimension Row
      if (doc.pl_dimension) {
        const dimStartY = yPos;
        pdf.setFont('helvetica', 'normal');
        const dimLines = splitTextToWidth(doc.pl_dimension || '', tableWidth - 4);
        dimLines.forEach((line, i) => {
          pdf.text(line, margin + 2, dimStartY + 4.5 + i * 3.8);
        });
        pdf.line(margin, dimStartY + 10, pageWidth - margin, dimStartY + 10);
        yPos = dimStartY + 10;
      }

      // Lower Footer Section
      const footerStartY = yPos;
      const footerLeftWidth = tableWidth * 0.65;
      const footerRightWidth = tableWidth * 0.35;

      // Declaration Box (Only when REX is applicable)
      let leftFooterHeight = 38;
      if (isRexApplicableDoc(doc)) {
        const decBoxStartX = margin + 3;
        const decBoxWidth = footerLeftWidth - 6; // Leaves 3mm margin from outer border and 3mm before divider line
        const decBoxStartY = footerStartY + 5;

        const decBodyText = `The Exporter ${doc.pl_s_name || ''} REX Number: ${doc.pl_s_rex || ''} Date: ${formatDate(doc.pl_inv_date)} of the products covered by this document declares that, except where otherwise clearly indicated, these products are of INDIAN Preferential origin of the generalised system of preferences of the European Union and that the origin criterion met is P (Products wholly obtain) HS Code ${firstHsn}`;

        const innerTextWidth = decBoxWidth - 6;
        const fontSize = 7.5;
        const lineHeight = 3.2;

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(fontSize);
        const boldLabel = 'Declaration: ';
        const boldLabelW = (pdf.getStringUnitWidth(boldLabel) * fontSize) / 2.8346;

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(fontSize);

        // Calculate line 0 words alongside bold "Declaration: "
        const words = decBodyText.split(' ');
        let line0BodyWords = [];
        let remainingWords = [];

        for (let i = 0; i < words.length; i++) {
          const testStr = [...line0BodyWords, words[i]].join(' ');
          const testW = (pdf.getStringUnitWidth(testStr) * fontSize) / 2.8346;
          if (testW <= innerTextWidth - boldLabelW) {
            line0BodyWords.push(words[i]);
          } else {
            remainingWords = words.slice(i);
            break;
          }
        }

        const line0Body = line0BodyWords.join(' ');
        const remainingText = remainingWords.join(' ');
        const remainingLines = remainingText ? splitTextToWidth(remainingText, innerTextWidth) : [];
        const totalLinesCount = 1 + remainingLines.length;

        const decBoxHeight = 2.5 + totalLinesCount * lineHeight + 2.5;

        pdf.setDrawColor(180, 180, 180);
        pdf.rect(decBoxStartX, decBoxStartY, decBoxWidth, decBoxHeight);
        pdf.setDrawColor(0, 0, 0);

        // Center line 0 containing both bold "Declaration: " and initial normal body text
        const boxCenterX = decBoxStartX + decBoxWidth / 2;
        let textY = decBoxStartY + 3.8;

        const line0BodyW = (pdf.getStringUnitWidth(line0Body) * fontSize) / 2.8346;
        const totalLine0W = boldLabelW + line0BodyW;
        const line0StartX = boxCenterX - totalLine0W / 2;

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(fontSize);
        pdf.text(boldLabel, line0StartX, textY);

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(fontSize);
        pdf.text(line0Body, line0StartX + boldLabelW, textY);
        textY += lineHeight;

        // Center all subsequent lines
        remainingLines.forEach((line) => {
          pdf.text(line, boxCenterX, textY, { align: 'center' });
          textY += lineHeight;
        });

        leftFooterHeight = Math.max(38, (decBoxStartY - footerStartY) + decBoxHeight + 5);
      }

      const finalFooterEndY = footerStartY + leftFooterHeight;

      // Right Column Signatures (only image + Authorized Signatory text)
      const authSignatoryY = finalFooterEndY - 5;
      if (doc.signature) {
        try {
          const imgWidth = 38;
          const imgHeight = 15;
          const imgY = authSignatoryY - imgHeight - 3;
          const imgX = pageWidth - margin - imgWidth - 3;
          pdf.addImage(doc.signature, getSignatureFormat(doc.signature), imgX, imgY, imgWidth, imgHeight);
        } catch (e) {
          console.error('Error adding signature', e);
        }
      }

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.text('Authorized Signatory', pageWidth - margin - 3, authSignatoryY, { align: 'right' });

      // Draw overall borders
      pdf.rect(margin, totalRowStartY, tableWidth, finalFooterEndY - totalRowStartY);
      pdf.line(margin + footerLeftWidth, footerStartY, margin + footerLeftWidth, finalFooterEndY);
    } else {
      pdf.rect(margin, yPos, tableWidth, 10);
    }
  });

  return pdf;
}

export function PackingListPDF({ doc, sellersList }) {
  // Chunking logic (20 items per page)
  const items = doc.products || [];
  const chunks = [];
  if (items.length === 0) chunks.push([]);
  for (let i = 0; i < items.length; i += 20) {
    chunks.push(items.slice(i, i + 20));
  }

  // HSN code for declaration (dynamically extracted from products table)
  const firstHsn = getRexHsnCodes(doc, '42023120');

  return (
    <div>
      {chunks.map((chunk, idx) => {
        const isLastPage = idx === chunks.length - 1;
        const paddedChunk = [...chunk];
        while (paddedChunk.length < 20) {
          paddedChunk.push({ marks: '', pkgs: '', desc: '', qty: '', nwt: '', gwt: '', isEmpty: true });
        }

        return (
          <div key={idx} className="invoice-page relative" style={{ boxSizing: 'border-box' }}>
            {/* Watermark */}
            <PDFWatermark doc={doc} companyName={doc.pl_s_name} />

            <div style={{ textAlign: 'center', marginBottom: '8px' }}>
              <div style={{ fontSize: '18px', fontWeight: 'bold', letterSpacing: '1px', marginBottom: '2px' }}>PACKING LIST</div>
            </div>

            {/* Top section */}
            <div id="top-section">
              <table className="pdf-master-table">
                <tbody>
                  <tr>
                    <td className="col-50" rowSpan="2" style={{ paddingRight: '15px', verticalAlign: 'top' }}>
                      <div style={{ display: 'flex', marginBottom: '4px' }}>
                        <strong style={{ width: '80px' }}>Exporter:</strong>
                        <span style={{ flexGrow: 1 }}>{doc.pl_s_name}</span>
                      </div>
                      <div style={{ display: 'flex', marginBottom: '4px' }}>
                        <strong style={{ width: '80px' }}>Contact Per:</strong>
                        <span style={{ flexGrow: 1 }}>{doc.pl_s_contact}</span>
                      </div>
                      <div style={{ display: 'flex', marginBottom: '4px' }}>
                        <strong style={{ width: '80px' }}>Address:</strong>
                        <span className="pre-line" style={{ flexGrow: 1 }}>{doc.pl_s_address}</span>
                      </div>
                      <div style={{ display: 'flex', marginBottom: '4px' }}>
                        <strong style={{ width: '80px' }}>Email:</strong>
                        <span style={{ flexGrow: 1 }}>{doc.pl_s_email}</span>
                      </div>
                      <div style={{ display: 'flex' }}>
                        <strong style={{ width: '80px' }}>Mobile:</strong>
                        <span style={{ flexGrow: 1 }}>{doc.pl_s_mobile}</span>
                      </div>
                    </td>
                    <td className="col-50" style={{ padding: '5px 6px', verticalAlign: 'top' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span><strong>Invoice No:</strong> {doc.pl_inv_number}</span>
                        <span><strong>Date:</strong> {formatDate(doc.pl_inv_date)}</span>
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td className="col-50" style={{ padding: '5px 6px', verticalAlign: 'top' }}>
                      <strong>Other Reference(s):</strong><br />
                      IEC: {doc.pl_s_iec}<br />
                      A.D Code: {doc.pl_s_ad_code || doc.adCode || ''}<br />
                      LUT ARN No: {doc.pl_lut || ''}<br />
                      IFSC Code: {getSellerMasterIFSC(doc, sellersList)}
                    </td>
                  </tr>
                  <tr>
                    <td className="col-50" style={{ verticalAlign: 'top' }}>
                      <strong>Consignee:</strong> {doc.pl_b_name}<br />
                      <strong>Address:</strong> <span className="pre-line">{doc.pl_b_address}</span><br />
                      <strong>Contact Per:</strong> {doc.pl_b_contact}<br />
                      <strong>Mobile:</strong> {doc.pl_b_mobile}
                    </td>
                    <td className="col-50" style={{ verticalAlign: 'top' }}>
                      <strong>Deliver To:</strong> {doc.pl_b_name}<br />
                      <strong>Address:</strong> <span className="pre-line">{doc.pl_b_address}</span><br />
                      <strong>Contact Per:</strong> {doc.pl_b_contact}<br />
                      <strong>Mobile:</strong> {doc.pl_b_mobile}
                    </td>
                  </tr>
                </tbody>
              </table>

              <table className="pdf-master-table">
                <tbody>
                  <tr>
                    <td style={{ width: '25%' }}><strong>Pre-Carriage by:</strong><br />{doc.pl_pre_carriage}</td>
                    <td style={{ width: '25%' }}><strong>Place of receipt:</strong><br />{doc.pl_receipt_place}</td>
                    <td style={{ width: '25%' }}><strong>Country of Origin:</strong><br />{doc.pl_origin}</td>
                    <td style={{ width: '25%' }}><strong>Country of Destination:</strong><br />{doc.pl_destination}</td>
                  </tr>
                  <tr>
                    <td><strong>Vessel/Flight No.</strong><br />{doc.pl_vessel}</td>
                    <td><strong>Port of Loading</strong><br />{doc.pl_port_load}</td>
                    <td colSpan="2" rowSpan="2" style={{ verticalAlign: 'top' }}>
                      <strong>Terms of Delivery and Payment:</strong><br />
                      {doc.pl_terms}<br /><br />
                      <strong>GSTIN:</strong> {doc.pl_s_gstin}
                    </td>
                  </tr>
                  <tr>
                    <td><strong>Port of Discharge</strong><br />{doc.pl_port_discharge}</td>
                    <td><strong>Final Port of Delivery</strong><br />{doc.pl_final_dest}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Product items */}
            <div className="products-wrapper" style={{ flexGrow: 1 }}>
              <table className="products-table-pdf">
                <thead>
                  <tr style={{ backgroundColor: '#fcfcfc' }}>
                    <th className="pdf-center font-bold" style={{ width: '12%' }}>Marks &amp; Nos.</th>
                    <th className="pdf-center font-bold" style={{ width: '18%' }}>No &amp; Kind of Pkgs.</th>
                    <th className="pdf-center font-bold" style={{ width: '38%' }}>Description of Goods.</th>
                    <th className="pdf-center font-bold" style={{ width: '10%' }}>Quantity (In Pcs)</th>
                    <th className="pdf-center font-bold" style={{ width: '11%' }}>Net Wt. (Kgs)</th>
                    <th className="pdf-center font-bold" style={{ width: '11%' }}>Gross Wt. (Kgs)</th>
                  </tr>
                </thead>
                <tbody className="pl-bind-item_body">
                  {paddedChunk.map((p, pIdx) => (
                    <tr key={pIdx}>
                      {p.isEmpty ? (
                        <>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                          <td>&nbsp;</td>
                        </>
                      ) : (
                        <>
                          <td className="pre-line" style={{ verticalAlign: 'top' }}>{p.marks || ''}</td>
                          <td className="pre-line" style={{ verticalAlign: 'top' }}>{p.pkgs || ''}</td>
                          <td style={{ verticalAlign: 'top' }}>{p.desc || ''}</td>
                          <td className="pdf-center" style={{ verticalAlign: 'top' }}>{p.qty !== undefined && p.qty !== null && p.qty !== '' ? p.qty : ''}</td>
                          <td className="pdf-center" style={{ verticalAlign: 'top' }}>{p.nwt !== undefined && p.nwt !== null && p.nwt !== '' ? p.nwt.toString().replace(/\.00$/, '') : ''}</td>
                          <td className="pdf-center" style={{ verticalAlign: 'top' }}>{p.gwt !== undefined && p.gwt !== null && p.gwt !== '' ? p.gwt.toString().replace(/\.00$/, '') : ''}</td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Bottom section */}
            <div className="bottom-section" style={{ display: isLastPage ? 'block' : 'none' }}>
              <table className="pdf-master-table" style={{ marginBottom: 0 }}>
                <tbody className="pl-bind-footer_rows">
                  {/* Total row gets appended here */}
                  {isLastPage && (
                    <>
                      <tr>
                        <td colSpan="3" className="pdf-right font-bold" style={{ borderTop: '1px solid #999 !important', borderBottom: '1px solid #999 !important', paddingRight: '15px' }}>Total:</td>
                        <td className="pdf-center font-bold" style={{ borderTop: '1px solid #999 !important', borderBottom: '1px solid #999 !important' }}>{doc.totalQty !== undefined && doc.totalQty !== null && doc.totalQty !== '' ? doc.totalQty : ''}</td>
                        <td className="pdf-center font-bold" style={{ borderTop: '1px solid #999 !important', borderBottom: '1px solid #999 !important' }}>{(doc.totalNetWeight !== undefined && doc.totalNetWeight !== null && doc.totalNetWeight !== '' && Number(doc.totalNetWeight) > 0) ? Number(doc.totalNetWeight).toFixed(2).replace(/\.00$/, '') : ''}</td>
                        <td className="pdf-center font-bold" style={{ borderTop: '1px solid #999 !important', borderBottom: '1px solid #999 !important' }}>{(doc.totalGrossWeight !== undefined && doc.totalGrossWeight !== null && doc.totalGrossWeight !== '' && Number(doc.totalGrossWeight) > 0) ? Number(doc.totalGrossWeight).toFixed(2).replace(/\.00$/, '') : ''}</td>
                      </tr>
                      {doc.pl_dimension && (
                        <tr>
                          <td colSpan="6" className="pre-line" style={{ textAlign: 'left', fontWeight: 'normal', padding: '8px 6px' }}>
                            {doc.pl_dimension}
                          </td>
                        </tr>
                      )}
                    </>
                  )}
                </tbody>
              </table>

              <table className="pdf-master-table" style={{ borderTop: 'none', marginBottom: 0, tableLayout: 'fixed', width: '100%' }}>
                <tbody>
                  <tr>
                    <td style={{ padding: '8px 10px', verticalAlign: 'middle', width: '65%', boxSizing: 'border-box' }}>
                      {isRexApplicableDoc(doc) && (
                        <div style={{
                          border: '1px solid #999',
                          padding: '8px 12px',
                          textAlign: 'center',
                          borderRadius: '4px',
                          fontSize: '9px',
                          lineHeight: '1.35',
                          margin: '0 auto',
                          boxSizing: 'border-box',
                          wordBreak: 'break-word',
                          overflowWrap: 'break-word',
                          maxWidth: '100%'
                        }}>
                          <strong>Declaration:</strong> The Exporter {doc.pl_s_name} REX Number: {doc.pl_s_rex} Date: {formatDate(doc.pl_inv_date)} of the products covered by this document declares that, except where otherwise clearly indicated, these products are of INDIAN Preferential origin of the generalised system of preferences of the European Union and that the origin criterion met is P (Products wholly obtain) HS Code {firstHsn}
                        </div>
                      )}
                    </td>
                    <td style={{ verticalAlign: 'bottom', textAlign: 'right', padding: '8px 10px', width: '35%', boxSizing: 'border-box' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'flex-end', height: '100%' }}>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ height: '65px', display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
                            {doc.signature && (
                              <img src={doc.signature} alt="Exporter Signature" style={{ maxHeight: '60px', maxWidth: '160px', margin: '0 0 5px auto' }} />
                            )}
                          </div>
                          <strong>Authorized Signatory</strong>
                        </div>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// -------------------------------------------------------------
// 4. Purchase Order PDF Template
// -------------------------------------------------------------
export function PurchaseOrderPDF({ doc }) {
  const currencyLabel = doc.po_currency?.split('|')[0] || 'USD';
  const currencySymbol = doc.currencySymbol || '$';

  // Chunking logic (15 items per page)
  const items = doc.products || [];
  const chunks = [];
  if (items.length === 0) chunks.push([]);
  for (let i = 0; i < items.length; i += 15) {
    chunks.push(items.slice(i, i + 15));
  }

  return (
    <div>
      {chunks.map((chunk, idx) => {
        const isLastPage = idx === chunks.length - 1;
        const paddedChunk = [...chunk];
        while (paddedChunk.length < 15) {
          paddedChunk.push({ desc: '', qty: '', price: '', amount: '', isEmpty: true });
        }

        return (
          <div key={idx} className="invoice-page relative" style={{ boxSizing: 'border-box' }}>
            {/* Watermark */}
            <PDFWatermark doc={doc} companyName={doc.po_v_name} />

            {/* Header info */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '15px', fontFamily: "'Bookman Old Style', Arial", color: '#252396' }}>
              <div style={{ textAlign: 'left', width: '65%' }}>
                <h1 style={{ margin: '0 0 2px 0', fontSize: '24px', fontWeight: 'bold', letterSpacing: '1px', lineHeight: '1' }}>
                  {(doc.po_v_name || '').toUpperCase()}
                </h1>
                <p style={{ margin: '2px 0', fontSize: '11px' }}>
                  <strong>Email:</strong> {doc.po_v_email}<br />
                  <strong>Contact:</strong> {doc.po_v_mobile}
                </p>
                <p style={{ margin: '2px 0', fontSize: '11px' }}>
                  <strong>Address:</strong> {doc.po_v_address}
                </p>
              </div>
              <div style={{ textAlign: 'right', width: '35%', fontSize: '12px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', marginTop: '5px' }}>
                <p style={{ margin: '0' }}><strong>Page {idx + 1} of {chunks.length}</strong></p>
              </div>
            </div>

            {/* Master details table */}
            <table className="pdf-master-table">
              <tbody>
                <tr>
                  <td className="col-50" rowSpan="2" style={{ padding: '5px' }}>
                    <strong>Vendor Details</strong><br />
                    <strong>Name:</strong> {doc.po_v_name}<br />
                    <strong>Address:</strong> {doc.po_v_address}<br />
                    <strong>Email:</strong> {doc.po_v_email}<br />
                    <strong>Contact Per:</strong> {doc.po_v_contact}<br />
                    <strong>Mobile No:</strong> {doc.po_v_mobile}
                  </td>
                  <td className="col-50 pdf-center" style={{ verticalAlign: 'middle', padding: '5px' }}>
                    <strong style={{ fontSize: '18px', letterSpacing: '1px' }}>PURCHASE ORDER</strong>
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '5px' }}>
                    <strong>P.O. Number:</strong> {doc.po_number}<br /><br />
                    <strong>Date:</strong> {formatDate(doc.po_date)}
                  </td>
                </tr>
                <tr>
                  <td className="col-50" style={{ padding: '5px' }}>
                    <strong>Buyer Details</strong><br />
                    <strong>Name:</strong> {doc.po_c_name}<br />
                    <strong>Address:</strong> {doc.po_c_address}<br />
                    <strong>Email:</strong> {doc.po_c_email}<br />
                    <strong>Contact Per:</strong> {doc.po_c_contact}<br />
                    <strong>Mobile No:</strong> {doc.po_c_mobile}
                  </td>
                  <td className="col-50" style={{ padding: '5px' }}>
                    <strong>Ship To Details</strong><br />
                    <strong>Name:</strong> {doc.po_d_name}<br />
                    <strong>Address:</strong> {doc.po_d_address}<br />
                    <strong>Contact Per:</strong> {doc.po_d_contact}<br />
                    <strong>Mobile No:</strong> {doc.po_d_mobile}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Shipping Info */}
            <table className="pdf-master-table">
              <tbody>
                <tr style={{ backgroundColor: '#fcfcfc' }}>
                  <th style={{ width: '25%' }} className="pdf-center font-bold">Shipping Method</th>
                  <th style={{ width: '25%' }} className="pdf-center font-bold">Shipping Terms</th>
                  <th style={{ width: '25%' }} className="pdf-center font-bold">Delivery Date</th>
                  <th style={{ width: '25%' }} className="pdf-center font-bold">Currency</th>
                </tr>
                <tr>
                  <td className="pdf-center">{doc.po_ship_method}</td>
                  <td className="pdf-center">{doc.po_ship_term}</td>
                  <td className="pdf-center">{formatDate(doc.po_del_date)}</td>
                  <td className="pdf-center">{currencyLabel}</td>
                </tr>
              </tbody>
            </table>

            {/* Item Grid */}
            <div className="products-wrapper" style={{ flexGrow: 1 }}>
              <table className="products-table-pdf">
                <thead>
                  <tr style={{ backgroundColor: '#fcfcfc' }}>
                    <th className="pdf-center font-bold" style={{ width: '10%' }}>S.No.</th>
                    <th className="pdf-center font-bold" style={{ width: '50%' }}>Description</th>
                    <th className="pdf-center font-bold" style={{ width: '12%' }}>Quantity (Pcs)</th>
                    <th className="pdf-center font-bold" style={{ width: '14%' }}>Unit Price ({currencyLabel})</th>
                    <th className="pdf-center font-bold" style={{ width: '14%' }}>Total Amount ({currencyLabel})</th>
                  </tr>
                </thead>
                <tbody className="po-bind-item_body">
                  {paddedChunk.map((p, pIdx) => {
                    const globalSlNo = (idx * 15) + pIdx + 1;
                    return (
                      <tr key={pIdx}>
                        {p.isEmpty ? (
                          <>
                            <td>&nbsp;</td>
                            <td>&nbsp;</td>
                            <td>&nbsp;</td>
                            <td>&nbsp;</td>
                            <td>&nbsp;</td>
                          </>
                        ) : (
                          <>
                            <td className="pdf-center">{globalSlNo}</td>
                            <td className="pdf-center">{p.desc}</td>
                            <td className="pdf-center">{p.qty}</td>
                            <td className="pdf-center">{Number(p.price).toFixed(2)}</td>
                            <td className="pdf-center">{Number(p.qty * p.price).toFixed(2)}</td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Bottom section */}
            <div id="bottom-section">
              <table className="pdf-master-table" style={{ marginBottom: 0 }}>
                <tbody>
                  <tr>
                    <td rowSpan="5" style={{ width: '60%', padding: 0, verticalAlign: 'top' }}>
                      <div style={{ padding: '6px', borderBottom: '1px solid #999', minHeight: '40px' }}>
                        <strong>Payment Terms</strong><br />
                        <span className="pre-line">{doc.po_pay_terms}</span>
                      </div>
                      <div style={{ padding: '8px', display: 'flex', gap: '30px', alignItems: 'center', minHeight: '100px' }}>
                        {/* Stamp section removed - kept blank */}
                      </div>
                    </td>
                    <td style={{ width: '20%' }}><strong>Subtotal ({currencyLabel})</strong></td>
                    <td style={{ width: '20%' }} className="pdf-right">{Number(doc.subtotal || 0).toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td>Shipping &amp; Handling</td>
                    <td className="pdf-right">
                      {doc.po_ship_charge > 0 ? `${currencySymbol}${Number(doc.po_ship_charge).toFixed(2)}` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td>Other / Tax Cost</td>
                    <td className="pdf-right">
                      {doc.po_tax_cost > 0 ? `${currencySymbol}${Number(doc.po_tax_cost).toFixed(2)}` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td><strong>Total Amount ({currencyLabel})</strong></td>
                    <td className="pdf-right"><strong>{Number(doc.grandTotal || 0).toFixed(2)}</strong></td>
                  </tr>
                  <tr>
                    <td colSpan="2" style={{ verticalAlign: 'bottom', height: '90px', textAlign: 'right', padding: '10px' }}>
                      <div style={{ height: '65px', display: 'flex', justifyContent: 'flex-end', alignItems: 'center', marginBottom: '8px' }}>
                        {doc.signature && (
                          <img src={doc.signature} alt="PO Signature" style={{ maxHeight: '60px', maxWidth: '160px' }} />
                        )}
                      </div>
                      <strong>Authorized Signatory</strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Resolve GST rates & amounts strictly synced with From vs Bill To state codes
function resolveLocalInvoiceTaxes(doc) {
  const supplyType = detectGstSupplyType(doc.s_state_name, doc.b_state_name, doc.s_gstin, doc.b_gstin);
  const items = Array.isArray(doc.products) ? doc.products : [];
  const computedSub = items.reduce((sum, p) => sum + ((Number(p.qty) || 0) * (Number(p.rate) || 0)), 0);
  const subtotal = doc.subtotal !== undefined && doc.subtotal !== null ? Number(doc.subtotal) : computedSub;

  const rawCgst = Number(doc.cgst_rate || 0);
  const rawSgst = Number(doc.sgst_rate || 0);
  const rawIgst = Number(doc.igst_rate || 0);

  if (supplyType === 'intra') {
    let cgstRate = rawCgst;
    let sgstRate = rawSgst;
    if (cgstRate === 0 && sgstRate === 0) {
      const half = rawIgst > 0 ? Number((rawIgst / 2).toFixed(2)) : 9;
      cgstRate = half;
      sgstRate = half;
    }
    const cgstAmount = subtotal * (cgstRate / 100);
    const sgstAmount = subtotal * (sgstRate / 100);
    return {
      supplyType,
      isInterState: false,
      subtotal,
      cgstRate,
      sgstRate,
      igstRate: 0,
      cgstAmount,
      sgstAmount,
      igstAmount: 0,
      grandTotal: subtotal + cgstAmount + sgstAmount
    };
  }

  if (supplyType === 'inter') {
    const igstRate = rawIgst > 0
      ? rawIgst
      : (rawCgst + rawSgst > 0 ? Number((rawCgst + rawSgst).toFixed(2)) : 18);
    const igstAmount = subtotal * (igstRate / 100);
    return {
      supplyType,
      isInterState: true,
      subtotal,
      cgstRate: 0,
      sgstRate: 0,
      igstRate,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount,
      grandTotal: subtotal + igstAmount
    };
  }

  const isInterState = rawIgst > 0;
  const cgstAmount = doc.cgst_amount !== undefined ? Number(doc.cgst_amount) : subtotal * (rawCgst / 100);
  const sgstAmount = doc.sgst_amount !== undefined ? Number(doc.sgst_amount) : subtotal * (rawSgst / 100);
  const igstAmount = doc.igst_amount !== undefined ? Number(doc.igst_amount) : subtotal * (rawIgst / 100);
  return {
    supplyType,
    isInterState,
    subtotal,
    cgstRate: rawCgst,
    sgstRate: rawSgst,
    igstRate: rawIgst,
    cgstAmount,
    sgstAmount,
    igstAmount,
    grandTotal: doc.grandTotal !== undefined ? Number(doc.grandTotal) : (subtotal + cgstAmount + sgstAmount + igstAmount)
  };
}

// Extract structured Transport Mode & Vehicle No (plus single-line formatted text & legacy fallback)
function getLocalTransportParts(doc) {
  if (!doc) return { mode: '', vehicle: '', legacy: '' };
  const rawMode = String(doc.transport_mode || '').trim();
  const rawVehicle = String(doc.vehicle_no || '').trim();
  const mode = rawMode && rawMode.toUpperCase() !== 'N/A' ? rawMode : '';
  const vehicle = rawVehicle && rawVehicle.toUpperCase() !== 'N/A' ? rawVehicle : '';
  const rawLegacy = String(doc.transport || '').trim();
  const legacy = rawLegacy && rawLegacy.toUpperCase() !== 'N/A' ? rawLegacy : '';
  return { mode, vehicle, legacy };
}

function formatLocalTransportDetails(doc) {
  const { mode, vehicle, legacy } = getLocalTransportParts(doc);
  if (mode || vehicle) {
    const parts = [];
    if (mode) parts.push(`Transport Mode: ${mode}`);
    if (vehicle) parts.push(`Vehicle No: ${vehicle}`);
    return parts.join('     ');
  }
  return legacy;
}

// Resolve E-Way Bill No display when entered or mandatory (Total Invoice > 50,000)
function resolveLocalEwayBill(doc, grandTotal) {
  const raw = String(doc?.eway_bill || '').trim();
  const hasVal = Boolean(raw && raw.toUpperCase() !== 'N/A');
  const shouldShow = hasVal || Number(grandTotal || 0) > 50000;
  return {
    show: shouldShow,
    value: hasVal ? raw : 'N/A'
  };
}

// Format Bank Details strictly for Local Invoice PDFs:
// Bank Name, Account Name, Account No, Branch Name, IFSC only (discard SWIFT, Address & other fields).
function getLocalInvoiceBankDetails(doc, sellersList = null) {
  if (!doc) return '';
  const rawBank = String(doc.bank_details || '').trim();
  if (!rawBank) return '';

  let sellers = sellersList;
  if ((!sellers || !Array.isArray(sellers) || sellers.length === 0) && typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem('exporthub_sellers');
      if (raw) sellers = JSON.parse(raw);
    } catch {
      sellers = null;
    }
  }
  const matchedSeller = Array.isArray(sellers) && sellers.length > 0
    ? findMatchingSeller(doc.s_name || doc.exporterType || '', sellers)
    : null;

  let bankName = '';
  let accountName = '';
  let accountNo = '';
  let branchName = '';
  let ifsc = '';

  const normalized = rawBank.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const labelDefs = [
    { key: 'bankName', patterns: [/Bank\s*Name\s*:/i] },
    { key: 'accountName', patterns: [/Account\s*Name\s*:/i, /A\/[cC]\s*Name\s*:/i] },
    { key: 'accountNo', patterns: [/Account\s*No\.?\s*:/i, /A\/[cC]\s*No\.?\s*:/i, /A\/[cC]\s*:/i] },
    { key: 'branchName', patterns: [/Branch\s*Name\s*:/i, /Branch\s*:/i] },
    { key: 'ifsc', patterns: [/IFSC\s*Code\s*:/i, /IFSC\/SWIFT\s*:/i, /SWIFT\/IFSC\s*:/i, /IFSC\s*:/i] },
    { key: 'discard', patterns: [/SWIFT\s*Code\s*:/i, /SWIFT\s*:/i, /Bank\s*Address\s*:/i, /Address\s*:/i, /MICR\s*(?:Code)?\s*:/i, /AD\s*Code\s*:/i, /IBAN\s*:/i] }
  ];

  const matches = [];
  labelDefs.forEach((def) => {
    def.patterns.forEach((pattern) => {
      const re = new RegExp(pattern.source, 'gi');
      let match;
      while ((match = re.exec(normalized)) !== null) {
        matches.push({ key: def.key, index: match.index, length: match[0].length });
      }
    });
  });

  matches.sort((a, b) => a.index - b.index || b.length - a.length);
  const orderedMatches = [];
  let lastEnd = -1;
  matches.forEach((m) => {
    if (m.index >= lastEnd) {
      orderedMatches.push(m);
      lastEnd = m.index + m.length;
    }
  });

  const cleanSlice = (s) => s
    .replace(/^[\s,|]+/, '')
    .replace(/[\s,|]+$/, '')
    .trim();

  if (orderedMatches.length > 0) {
    const leading = cleanSlice(normalized.substring(0, orderedMatches[0].index));
    if (leading) bankName = leading;

    for (let i = 0; i < orderedMatches.length; i++) {
      const m = orderedMatches[i];
      const start = m.index + m.length;
      const end = i + 1 < orderedMatches.length ? orderedMatches[i + 1].index : normalized.length;
      let val = cleanSlice(normalized.substring(start, end));

      if (m.key === 'bankName' && !bankName) bankName = val;
      if (m.key === 'accountName' && !accountName) accountName = val;
      if (m.key === 'accountNo' && !accountNo) accountNo = val;
      if (m.key === 'branchName' && !branchName) branchName = val;
      if (m.key === 'ifsc' && !ifsc) {
        if (val.includes('/') || val.includes('|')) {
          val = val.split(/[|/]/)[0].trim();
        }
        ifsc = val;
      }
    }
  }

  if (!bankName && matchedSeller?.bankName) bankName = String(matchedSeller.bankName).trim();
  if (!accountName) {
    accountName = String(matchedSeller?.accountName || matchedSeller?.name || doc.s_name || '').trim();
  }
  if (!accountNo && matchedSeller?.accountNo) accountNo = String(matchedSeller.accountNo).trim();
  if (!branchName && matchedSeller?.branchName) branchName = String(matchedSeller.branchName).trim();
  if (!ifsc && (matchedSeller?.ifscCode || matchedSeller?.ifsc)) {
    ifsc = String(matchedSeller.ifscCode || matchedSeller.ifsc).trim();
  }

  const lines = [];
  if (bankName) lines.push(`Bank Name: ${bankName}`);
  if (accountName) lines.push(`A/c Name: ${accountName}`);
  if (accountNo) lines.push(`A/c No: ${accountNo}`);
  if (branchName) lines.push(`Branch : ${branchName}`);
  if (ifsc) lines.push(`IFSC: ${ifsc}`);

  return lines.length > 0 ? lines.join('\n') : rawBank;
}

// -------------------------------------------------------------
// 5. Local Invoice (Tax Invoice) PDF Template
// -------------------------------------------------------------
export function LocalInvoicePDF({ doc }) {
  const taxes = resolveLocalInvoiceTaxes(doc);
  const transportParts = getLocalTransportParts(doc);
  const transportText = formatLocalTransportDetails(doc);
  const ewayInfo = resolveLocalEwayBill(doc, taxes.grandTotal);
  const items = doc.products || [];
  const chunks = [];
  if (items.length === 0) chunks.push([]);
  for (let i = 0; i < items.length; i += 15) {
    chunks.push(items.slice(i, i + 15));
  }

  return (
    <div>
      {chunks.map((chunk, idx) => {
        const isLastPage = idx === chunks.length - 1;
        const paddedChunk = [...chunk];
        while (paddedChunk.length < 15) {
          paddedChunk.push({ desc: '', hsn: '', qty: '', unit: '', rate: '', isEmpty: true });
        }

        return (
          <div key={idx} className="invoice-page relative" style={{ boxSizing: 'border-box' }}>
            {/* Watermark */}
            <PDFWatermark doc={doc} companyName={doc.s_name} />

            {/* TAX INVOICE Title */}
            <div style={{ textAlign: 'center', marginBottom: '8px' }}>
              <div style={{ fontSize: '20px', fontWeight: 'bold', letterSpacing: '1px', marginBottom: '2px', fontFamily: "'Bookman Old Style', Arial", color: '#000' }}>TAX INVOICE</div>
              <div style={{ fontSize: '10px', fontWeight: 'bold', color: '#000', letterSpacing: '0.5px' }}>DOMESTIC SUPPLY UNDER GST</div>
            </div>

            {/* Top master section */}
            <div id="top-section">
              <table className="pdf-master-table">
                <tbody>
                  <tr>
                    <td className="col-50 font-bold" style={{ verticalAlign: 'top', padding: '6px' }}>
                      <span style={{ fontSize: '12px', color: '#000' }}>{doc.s_name?.toUpperCase()}</span><br />
                      <span className="font-normal" style={{ fontSize: '10px', display: 'block', marginTop: '2px', color: '#333' }}>
                        {doc.s_address}<br />
                        <strong>GSTIN:</strong> {doc.s_gstin}<br />
                        <strong>PAN:</strong> {doc.s_pan}<br />
                        <strong>State Name (Code):</strong> {doc.s_state_name || 'N/A'}<br />
                        <strong>Email Id:</strong> {doc.s_contact || 'N/A'}
                      </span>
                    </td>
                    <td className="col-50" style={{ padding: 0 }}>
                      <table style={{ width: '100%', height: '100%', borderCollapse: 'collapse', border: 'none' }}>
                        <tbody>
                          <tr style={{ borderBottom: '1px solid #999' }}>
                            <td style={{ width: '50%', padding: '5px 6px', borderRight: '1px solid #999' }}>
                              <strong>Invoice No:</strong><br />
                              <span style={{ fontSize: '10px', fontWeight: 'bold' }}>{doc.inv_number}</span>
                            </td>
                            <td style={{ width: '50%', padding: '5px 6px' }}>
                              <strong>Date:</strong><br />
                              <span style={{ fontSize: '10px', fontWeight: 'bold' }}>{formatDate(doc.inv_date)}</span>
                            </td>
                          </tr>
                          {ewayInfo.show ? (
                            <tr style={{ borderBottom: '1px solid #999' }}>
                              <td style={{ width: '50%', padding: '5px 6px', borderRight: '1px solid #999' }}>
                                {(transportParts.mode || transportParts.vehicle || !transportParts.legacy) ? (
                                  <div style={{ fontSize: '10px', lineHeight: 1.4 }}>
                                    <div><strong>Transport Mode:</strong> {transportParts.mode || 'N/A'}</div>
                                    <div><strong>Vehicle No:</strong> {transportParts.vehicle || 'N/A'}</div>
                                  </div>
                                ) : (
                                  <span style={{ fontSize: '10px' }}>{transportText}</span>
                                )}
                              </td>
                              <td style={{ width: '50%', padding: '5px 6px' }}>
                                <strong>E-Way Bill No:</strong><br />
                                <span style={{ fontSize: '10px' }}>{ewayInfo.value}</span>
                              </td>
                            </tr>
                          ) : (
                            <tr style={{ borderBottom: '1px solid #999' }}>
                              {(transportParts.mode || transportParts.vehicle || !transportParts.legacy) ? (
                                <>
                                  <td style={{ width: '50%', padding: '5px 6px', borderRight: '1px solid #999' }}>
                                    <strong>Transport Mode:</strong><br />
                                    <span style={{ fontSize: '10px' }}>{transportParts.mode || 'N/A'}</span>
                                  </td>
                                  <td style={{ width: '50%', padding: '5px 6px' }}>
                                    <strong>Vehicle No:</strong><br />
                                    <span style={{ fontSize: '10px' }}>{transportParts.vehicle || 'N/A'}</span>
                                  </td>
                                </>
                              ) : (
                                <td colSpan="2" style={{ padding: '5px 6px' }}>
                                  <span style={{ fontSize: '10px' }}>{transportText || 'N/A'}</span>
                                </td>
                              )}
                            </tr>
                          )}
                          <tr>
                            <td colSpan="2" style={{ padding: '5px 6px' }}>
                              <strong>Place of Supply:</strong><br />
                              <span style={{ fontSize: '10px' }}>{stripStateCode(doc.place_supply && doc.place_supply !== 'N/A' ? doc.place_supply : doc.b_state_name) || 'N/A'}</span>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td className="col-50" style={{ padding: 0, verticalAlign: 'top' }}>
                      <div style={{ backgroundColor: '#f8fafc', padding: '4px 6px', fontWeight: 'bold', fontSize: '9px', borderBottom: '1px solid #999', color: '#333' }}>
                        DETAILS OF RECEIVER (BILLED TO):
                      </div>
                      <div style={{ padding: '6px', fontSize: '10px' }}>
                        <strong>{doc.b_name}</strong><br />
                        <span className="pre-line" style={{ color: '#333' }}>{doc.b_address}</span>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', borderTop: '1px dashed #eee', paddingTop: '4px', gap: '8px', flexWrap: 'wrap' }}>
                          <span><strong>GSTIN:</strong> {doc.b_gstin || 'N/A'}</span>
                          <span><strong>State Name (Code):</strong> {doc.b_state_name || 'N/A'}</span>
                        </div>
                      </div>
                    </td>
                    <td className="col-50" style={{ padding: 0, verticalAlign: 'top' }}>
                      <div style={{ backgroundColor: '#f8fafc', padding: '4px 6px', fontWeight: 'bold', fontSize: '9px', borderBottom: '1px solid #999', color: '#333' }}>
                        DETAILS OF CONSIGNEE (SHIPPED TO):
                      </div>
                      <div style={{ padding: '6px', fontSize: '10px' }}>
                        <strong>{doc.ship_name || doc.b_name}</strong><br />
                        <span className="pre-line" style={{ color: '#333' }}>{doc.ship_address || doc.b_address}</span>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', borderTop: '1px dashed #eee', paddingTop: '4px', gap: '8px', flexWrap: 'wrap' }}>
                          <span><strong>GSTIN:</strong> {doc.ship_gstin || doc.b_gstin || 'N/A'}</span>
                          <span><strong>State Name (Code):</strong> {doc.ship_state_name || doc.b_state_name || 'N/A'}</span>
                        </div>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Products Table */}
            <div className="products-wrapper" style={{ flexGrow: 1 }}>
              <table className="products-table-pdf">
                <thead>
                  <tr style={{ backgroundColor: '#fcfcfc' }}>
                    <th className="pdf-center font-bold" style={{ width: '6%' }}>S.N.</th>
                    <th className="pdf-center font-bold" style={{ width: '48%' }}>Description of Goods</th>
                    <th className="pdf-center font-bold" style={{ width: '12%' }}>HSN/SAC</th>
                    <th className="pdf-center font-bold" style={{ width: '10%' }}>Quantity</th>
                    <th className="pdf-center font-bold" style={{ width: '8%' }}>Unit</th>
                    <th className="pdf-center font-bold" style={{ width: '8%' }}>Rate (₹)</th>
                    <th className="pdf-center font-bold" style={{ width: '8%' }}>Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="bind-item_body">
                  {paddedChunk.map((p, pIdx) => {
                    const globalSlNo = (idx * 15) + pIdx + 1;
                    return (
                      <tr key={pIdx}>
                        {p.isEmpty ? (
                          <>
                            <td>&nbsp;</td>
                            <td>&nbsp;</td>
                            <td>&nbsp;</td>
                            <td>&nbsp;</td>
                            <td>&nbsp;</td>
                            <td>&nbsp;</td>
                            <td>&nbsp;</td>
                          </>
                        ) : (
                          <>
                            <td className="pdf-center">{globalSlNo}</td>
                            <td style={{ textAlign: 'left', paddingLeft: '8px' }}>{p.desc}</td>
                            <td className="pdf-center">{p.hsn || 'N/A'}</td>
                            <td className="pdf-center">{p.qty}</td>
                            <td className="pdf-center">{p.unit}</td>
                            <td className="pdf-right" style={{ paddingRight: '8px' }}>{Number(p.rate).toFixed(2)}</td>
                            <td className="pdf-right" style={{ paddingRight: '8px' }}>{Number(p.qty * p.rate).toFixed(2)}</td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Bottom section */}
            <div className="bottom-section" style={{ display: isLastPage ? 'block' : 'none' }}>
              <table className="pdf-master-table" style={{ marginBottom: 0 }}>
                <tbody>
                  <tr>
                    <td rowSpan="5" style={{ width: '60%', padding: '8px', verticalAlign: 'top' }}>
                      <div style={{ marginBottom: '8px', fontSize: '9px' }}>
                        <strong>Amount Chargeable (in words):</strong><br />
                        <span style={{ fontWeight: 'bold' }}>INR {formatLocalAmountInWords(taxes.grandTotal)}</span>
                      </div>
                      <div style={{ marginBottom: '8px', borderTop: '1px dashed #ccc', paddingTop: '4px', fontSize: '9px' }}>
                        <strong>Bank Account details:</strong><br />
                        <span className="pre-line">{getLocalInvoiceBankDetails(doc)}</span>
                      </div>
                      <div style={{ borderTop: '1px dashed #ccc', paddingTop: '4px', fontSize: '8px', color: '#555' }}>
                        <strong>Declaration:</strong> {doc.declaration}
                      </div>
                    </td>
                    <td style={{ width: '25%', fontSize: '9px', fontWeight: 'bold' }}>Total Taxable Value (₹):</td>
                    <td style={{ width: '15%', fontSize: '10px', fontWeight: 'bold' }} className="pdf-right">
                      {Number(taxes.subtotal || 0).toFixed(2)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ fontSize: '9px' }}>CGST ({taxes.cgstRate}%):</td>
                    <td style={{ fontSize: '9px' }} className="pdf-right">{Number(taxes.cgstAmount || 0).toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td style={{ fontSize: '9px' }}>SGST ({taxes.sgstRate}%):</td>
                    <td style={{ fontSize: '9px' }} className="pdf-right">{Number(taxes.sgstAmount || 0).toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td style={{ fontSize: '9px', fontWeight: taxes.igstRate > 0 ? 'bold' : 'normal' }}>IGST ({taxes.igstRate}%):</td>
                    <td style={{ fontSize: '9px', fontWeight: taxes.igstRate > 0 ? 'bold' : 'normal' }} className="pdf-right">{Number(taxes.igstAmount || 0).toFixed(2)}</td>
                  </tr>
                  <tr style={{ color: '#0022AA' }}>
                    <td style={{ fontSize: '10px', fontWeight: 'bold', borderTop: '1px solid #999' }}>Grand Total (INR):</td>
                    <td style={{ fontSize: '11px', fontWeight: 'bold', borderTop: '1px solid #999' }} className="pdf-right">
                      ₹{Number(taxes.grandTotal || 0).toFixed(2)}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan="3" style={{ padding: '6px 10px', borderTop: '1px solid #999', verticalAlign: 'top' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'flex-end', height: '100%', minHeight: '85px' }}>
                        <div style={{ textAlign: 'right', minWidth: '220px' }}>
                          <p style={{ margin: '0 0 4px 0', fontSize: '9px' }}><strong>For {(doc.s_name || '').toUpperCase()}</strong></p>
                          <div style={{ height: '45px', display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
                            {doc.signature && (
                              <img src={doc.signature} alt="Exporter Signature" style={{ maxHeight: '42px', maxWidth: '140px', margin: '0 0 2px auto' }} />
                            )}
                          </div>
                          <p style={{ margin: '2px 0 0 0', borderTop: '1px dashed #999', paddingTop: '2px', fontSize: '9px', fontWeight: 'bold' }}>Authorized Signatory</p>
                        </div>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Centered Page Footer number */}
            <div style={{ position: 'absolute', bottom: '5px', left: 0, right: 0, textAlign: 'center', fontSize: '9px', color: '#888' }}>
              Page {idx + 1} of {chunks.length}
            </div>

          </div>
        );
      })}
    </div>
  );
}

// -------------------------------------------------------------
// jsPDF Vector HD Implementation for Local Invoice (Tax Invoice)
// -------------------------------------------------------------
export function generateLocalInvoicePDF(doc, sellersList = null, options = {}) {
  const taxes = resolveLocalInvoiceTaxes(doc);
  const items = doc.products || [];
  const chunks = [];
  if (items.length === 0) chunks.push([]);
  for (let i = 0; i < items.length; i += 15) {
    chunks.push(items.slice(i, i + 15));
  }

  const jsPdfConfig = {
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  };
  if (!options?.noEncryption) {
    jsPdfConfig.encryption = {
      userPassword: '',
      ownerPassword: 'gigabull_secure_pdf_2026',
      userPermissions: ['print']
    };
  }
  const pdf = new jsPDF(jsPdfConfig);

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 7;
  const topMargin = 14;
  const bottomMargin = 12;
  const tableWidth = pageWidth - margin * 2;
  const leftColWidth = tableWidth * 0.5;
  const rightColWidth = tableWidth * 0.5;

  const splitTextToWidth = (text, maxWidth) => {
    if (!text) return [''];
    const cleanText = text.toString().replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const paragraphs = cleanText.split('\n');
    let result = [];
    paragraphs.forEach(p => {
      const lines = pdf.splitTextToSize(p, maxWidth);
      result = result.concat(lines);
    });
    return result.length > 0 ? result : [''];
  };

  // Resolve signature fallback from sellersList if missing on document
  let resolvedSignature = doc.signature || '';
  if (!resolvedSignature && Array.isArray(sellersList) && sellersList.length > 0) {
    const matchedSeller = findMatchingSeller(doc.s_name || doc.exporterType || '', sellersList);
    if (matchedSeller?.signature) {
      resolvedSignature = matchedSeller.signature;
    }
  }

  chunks.forEach((chunk, pageIndex) => {
    if (pageIndex > 0) {
      pdf.addPage();
    }

    const isLastPage = pageIndex === chunks.length - 1;

    // Draw Watermark
    renderPDFWatermark(pdf, doc, doc.s_name);

    let yPos = topMargin;

    // --------------------------
    // Header Title + Page Number
    // --------------------------
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(15);
    pdf.setTextColor(0, 0, 0);
    pdf.text('TAX INVOICE', pageWidth / 2, yPos + 1.5, { align: 'center' });

    pdf.setFontSize(8.5);
    pdf.text('DOMESTIC SUPPLY UNDER GST', pageWidth / 2, yPos + 5.8, { align: 'center' });

    pdf.setFontSize(9);
    pdf.text(`Page ${pageIndex + 1} of ${chunks.length}`, pageWidth - margin, topMargin + 1.5, { align: 'right' });

    yPos += 9;
    const masterTableStartY = yPos;

    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.15);

    // --------------------------
    // Row 1: Seller Details (left) + Invoice Metadata Grid (right)
    // --------------------------
    let leftColY = masterTableStartY + 4.5;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text((doc.s_name || '').toUpperCase(), margin + 2, leftColY);
    leftColY += 4.5;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.2);
    const sellerAddrLines = splitTextToWidth(doc.s_address || '', leftColWidth - 4);
    sellerAddrLines.forEach((line) => {
      pdf.text(line, margin + 2, leftColY);
      leftColY += 3.6;
    });
    leftColY += 0.6;

    const drawInlineField = (x, y, label, value, fontSize = 8.2) => {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(fontSize);
      pdf.text(label, x, y);
      const labelW = (pdf.getStringUnitWidth(label) * fontSize) / 2.8346;
      pdf.setFont('helvetica', 'normal');
      const valText = String(value || 'N/A');
      const valLines = splitTextToWidth(valText, leftColWidth - 4 - labelW);
      valLines.forEach((line, idx) => {
        pdf.text(line, x + (idx === 0 ? labelW : 0), y + idx * 3.6);
      });
      return y + valLines.length * 3.8;
    };

    leftColY = drawInlineField(margin + 2, leftColY, 'GSTIN: ', doc.s_gstin || 'N/A');
    leftColY = drawInlineField(margin + 2, leftColY, 'PAN: ', doc.s_pan || 'N/A');
    leftColY = drawInlineField(margin + 2, leftColY, 'State Name (Code): ', doc.s_state_name || 'N/A');
    leftColY = drawInlineField(margin + 2, leftColY, 'Email Id: ', doc.s_contact || 'N/A');
    leftColY += 1;

    // Right Column: 3 x 2 sub-grid
    const rightHalfW = rightColWidth / 2;
    const rightX1 = margin + leftColWidth;
    const rightX2 = rightX1 + rightHalfW;
    const transportParts = getLocalTransportParts(doc);
    const hasStructuredTransport = Boolean(transportParts.mode || transportParts.vehicle || !transportParts.legacy);
    const ewayInfo = resolveLocalEwayBill(doc, taxes.grandTotal);
    const metaRows = [
      [
        { label: 'Invoice No:', value: doc.inv_number || '', boldVal: true },
        { label: 'Date:', value: formatDate(doc.inv_date) || '', boldVal: true }
      ],
      ewayInfo.show
        ? [
          hasStructuredTransport
            ? {
              inlinePairs: [
                { label: 'Transport Mode: ', value: transportParts.mode || 'N/A' },
                { label: 'Vehicle No: ', value: transportParts.vehicle || 'N/A' }
              ]
            }
            : { label: 'Transport:', value: transportParts.legacy || 'N/A' },
          { label: 'E-Way Bill No:', value: ewayInfo.value }
        ]
        : (hasStructuredTransport
          ? [
            { label: 'Transport Mode:', value: transportParts.mode || 'N/A' },
            { label: 'Vehicle No:', value: transportParts.vehicle || 'N/A' }
          ]
          : [
            { label: 'Transport:', value: transportParts.legacy || 'N/A', fullWidth: true }
          ]),
      [
        { label: 'Place of Supply:', value: stripStateCode(doc.place_supply && doc.place_supply !== 'N/A' ? doc.place_supply : doc.b_state_name) || 'N/A', fullWidth: true }
      ]
    ];

    const minRow1Height = Math.max(leftColY - masterTableStartY, 34);
    const metaSubRowH = minRow1Height / 3;
    const row1EndY = masterTableStartY + minRow1Height;

    metaRows.forEach((pair, rIdx) => {
      const subY = masterTableStartY + rIdx * metaSubRowH;
      if (rIdx > 0) {
        pdf.line(rightX1, subY, pageWidth - margin, subY);
      }
      pair.forEach((cell, cIdx) => {
        const cellX = cIdx === 0 ? rightX1 : rightX2;
        const maxCellW = cell.fullWidth ? rightColWidth - 4 : rightHalfW - 4;
        if (cell.inlinePairs) {
          cell.inlinePairs.forEach((entry, eIdx) => {
            const lineY = subY + 4.2 + eIdx * 4.3;
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(7.6);
            pdf.text(entry.label, cellX + 2, lineY);
            const lblW = (pdf.getStringUnitWidth(entry.label) * 7.6) / 2.8346;
            pdf.setFont('helvetica', 'normal');
            const valLines = splitTextToWidth(entry.value, Math.max(10, maxCellW - lblW));
            pdf.text(valLines[0] || '', cellX + 2 + lblW, lineY);
          });
        } else {
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(8);
          pdf.text(cell.label, cellX + 2, subY + 4);

          pdf.setFont('helvetica', cell.boldVal ? 'bold' : 'normal');
          pdf.setFontSize(8.2);
          const valLines = splitTextToWidth(cell.value, maxCellW);
          pdf.text(valLines[0] || '', cellX + 2, subY + 8);
        }
      });
    });

    // Vertical divider splitting top Invoice No. / Date row (and Row 2 when split into 2 cells)
    const splitRow2 = metaRows[1].length > 1;
    pdf.line(rightX2, masterTableStartY, rightX2, masterTableStartY + metaSubRowH * (splitRow2 ? 2 : 1));
    // Vertical divider between Seller and Right Meta Grid
    pdf.line(rightX1, masterTableStartY, rightX1, row1EndY);
    // Horizontal divider below Row 1
    pdf.line(margin, row1EndY, pageWidth - margin, row1EndY);

    // --------------------------
    // Row 2: Billed To (Left 50%) & Shipped To (Right 50%)
    // --------------------------
    const row2HeaderY = row1EndY;
    pdf.setFillColor(244, 246, 248);
    pdf.rect(margin, row2HeaderY, tableWidth, 5.2, 'F');
    pdf.line(margin, row2HeaderY + 5.2, pageWidth - margin, row2HeaderY + 5.2);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.8);
    pdf.text('DETAILS OF RECEIVER (BILLED TO):', margin + 2, row2HeaderY + 3.6);
    pdf.text('DETAILS OF CONSIGNEE (SHIPPED TO):', rightX1 + 2, row2HeaderY + 3.6);

    const drawPartyBlock = (colStartX, colW, name, address) => {
      let cy = row2HeaderY + 8.8;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.8);
      const nameLines = splitTextToWidth(name || '', colW - 4);
      nameLines.forEach((line) => {
        pdf.text(line, colStartX + 2, cy);
        cy += 3.8;
      });

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.8);
      const addrLines = splitTextToWidth(address || '', colW - 4);
      addrLines.forEach((line) => {
        pdf.text(line, colStartX + 2, cy);
        cy += 3.5;
      });
      return cy;
    };

    const billAfterAddrY = drawPartyBlock(margin, leftColWidth, doc.b_name, doc.b_address);
    const shipAfterAddrY = drawPartyBlock(
      rightX1,
      rightColWidth,
      doc.ship_name || doc.b_name,
      doc.ship_address || doc.b_address
    );

    const row2MetaSepY = Math.max(billAfterAddrY, shipAfterAddrY) + 0.5;
    pdf.setDrawColor(180, 180, 180);
    pdf.setLineWidth(0.1);
    pdf.line(margin + 2, row2MetaSepY, rightX1 - 2, row2MetaSepY);
    pdf.line(rightX1 + 2, row2MetaSepY, pageWidth - margin - 2, row2MetaSepY);
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.15);

    const row2MetaY = row2MetaSepY + 3.4;
    const drawPartyGstinState = (colStartX, colW, gstinVal, stateVal) => {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.6);
      pdf.text('GSTIN: ', colStartX + 2, row2MetaY);
      const gstLblW = (pdf.getStringUnitWidth('GSTIN: ') * 7.6) / 2.8346;
      pdf.setFont('helvetica', 'normal');
      pdf.text(gstinVal || 'N/A', colStartX + 2 + gstLblW, row2MetaY);

      const stY = row2MetaY + 3.5;
      const stPrefix = 'State Name (Code): ';
      const stDisplay = stateVal || 'N/A';
      pdf.setFont('helvetica', 'bold');
      pdf.text(stPrefix, colStartX + 2, stY);
      const stPrefixW = (pdf.getStringUnitWidth(stPrefix) * 7.6) / 2.8346;
      pdf.setFont('helvetica', 'normal');
      const stLines = splitTextToWidth(stDisplay, colW - 4 - stPrefixW);
      stLines.forEach((line, idx) => {
        pdf.text(line, colStartX + 2 + (idx === 0 ? stPrefixW : 0), stY + idx * 3.4);
      });
      return stY + (stLines.length - 1) * 3.4;
    };

    const billEndY = drawPartyGstinState(margin, leftColWidth, doc.b_gstin, doc.b_state_name);
    const shipEndY = drawPartyGstinState(
      rightX1,
      rightColWidth,
      doc.ship_gstin || doc.b_gstin,
      doc.ship_state_name || doc.b_state_name
    );

    const masterTableEndY = Math.max(billEndY, shipEndY) + 2.4;
    // Center vertical divider splitting Billed To & Shipped To
    pdf.line(rightX1, row2HeaderY, rightX1, masterTableEndY);
    pdf.rect(margin, masterTableStartY, tableWidth, masterTableEndY - masterTableStartY);

    // --------------------------
    // Products Table (15 line items per page)
    // --------------------------
    yPos = masterTableEndY + 3;
    const productStartY = yPos;
    const productColWidths = [
      10,  // S.N.
      92,  // Description of Goods
      24,  // HSN/SAC
      16,  // Qty
      14,  // Unit
      20,  // Rate (INR)
      20   // Amount (INR)
    ];

    const headerH = 8.5;
    pdf.setFillColor(248, 248, 248);
    pdf.rect(margin, productStartY, tableWidth, headerH, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.2);

    const headers = [
      { l1: 'S.N.', l2: '' },
      { l1: 'Description of Goods', l2: '' },
      { l1: 'HSN/SAC', l2: '' },
      { l1: 'Quantity', l2: '' },
      { l1: 'Unit', l2: '' },
      { l1: 'Rate', l2: '(INR)' },
      { l1: 'Amount', l2: '(INR)' }
    ];

    let xCursor = margin;
    headers.forEach((h, i) => {
      const colCenter = xCursor + productColWidths[i] / 2;
      if (h.l2) {
        pdf.text(h.l1, colCenter, productStartY + 3.6, { align: 'center' });
        pdf.text(h.l2, colCenter, productStartY + 7.0, { align: 'center' });
      } else {
        pdf.text(h.l1, colCenter, productStartY + 5.2, { align: 'center' });
      }
      xCursor += productColWidths[i];
    });
    pdf.line(margin, productStartY + headerH, pageWidth - margin, productStartY + headerH);

    yPos = productStartY + headerH;

    // Pad to 15 rows matching Proforma Invoice & Purchase Order
    const paddedChunk = [...chunk];
    while (paddedChunk.length < 15) {
      paddedChunk.push({ desc: '', hsn: '', qty: '', unit: '', rate: '', isEmpty: true });
    }

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    paddedChunk.forEach((p, pIdx) => {
      const globalSlNo = (pageIndex * 15) + pIdx + 1;
      const descLines = p.isEmpty ? [''] : splitTextToWidth(p.desc || '', productColWidths[1] - 4);
      const rowHeight = Math.max(5.2, descLines.length * 3.5 + 1.7);

      if (!p.isEmpty) {
        let colX = margin;
        const textY = yPos + 3.6;

        // S.N.
        pdf.text(String(globalSlNo), colX + productColWidths[0] / 2, textY, { align: 'center' });
        colX += productColWidths[0];

        // Description
        descLines.forEach((line, lIdx) => {
          pdf.text(line, colX + 2, textY + lIdx * 3.5);
        });
        colX += productColWidths[1];

        // HSN/SAC
        pdf.text(String(p.hsn || 'N/A'), colX + productColWidths[2] / 2, textY, { align: 'center' });
        colX += productColWidths[2];

        // Qty
        pdf.text(String(p.qty ?? ''), colX + productColWidths[3] / 2, textY, { align: 'center' });
        colX += productColWidths[3];

        // Unit
        pdf.text(String(p.unit || ''), colX + productColWidths[4] / 2, textY, { align: 'center' });
        colX += productColWidths[4];

        // Rate
        pdf.text(Number(p.rate || 0).toFixed(2), colX + productColWidths[5] - 2, textY, { align: 'right' });
        colX += productColWidths[5];

        // Amount
        pdf.text(Number((p.qty || 0) * (p.rate || 0)).toFixed(2), colX + productColWidths[6] - 2, textY, { align: 'right' });
      }

      yPos += rowHeight;
      if (pIdx < paddedChunk.length - 1) {
        pdf.setDrawColor(210, 210, 210);
        pdf.setLineWidth(0.08);
        pdf.line(margin, yPos, pageWidth - margin, yPos);
        pdf.setDrawColor(0, 0, 0);
        pdf.setLineWidth(0.15);
      }
    });

    // Outer & column lines for Products Table
    pdf.rect(margin, productStartY, tableWidth, yPos - productStartY);
    let productLineX = margin;
    productColWidths.forEach((w, i) => {
      if (i < productColWidths.length - 1) {
        productLineX += w;
        pdf.line(productLineX, productStartY, productLineX, yPos);
      }
    });

    // --------------------------
    // Footer Section (Last Page Only)
    // --------------------------
    if (isLastPage) {
      const footerStartY = yPos + 3;
      const footerLeftW = tableWidth * 0.58;
      const footerRightW = tableWidth * 0.42;
      const rightColStartX = margin + footerLeftW;
      const taxLabelW = footerRightW * 0.62;
      const taxValStartX = rightColStartX + taxLabelW;

      // Left Footer Content: Amount in words, Bank Details, Declaration (ONCE)
      let leftY = footerStartY + 4;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.2);
      pdf.text('Amount Chargeable (in words):', margin + 2, leftY);
      leftY += 4;

      const wordsText = `INR ${formatLocalAmountInWords(taxes.grandTotal)}`;
      const wordsLines = splitTextToWidth(wordsText, footerLeftW - 4);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.2);
      wordsLines.forEach((line) => {
        pdf.text(line, margin + 2, leftY);
        leftY += 3.8;
      });

      leftY += 0.5;
      pdf.setDrawColor(180, 180, 180);
      pdf.setLineWidth(0.1);
      pdf.line(margin + 2, leftY, rightColStartX - 2, leftY);
      pdf.setDrawColor(0, 0, 0);
      pdf.setLineWidth(0.15);
      leftY += 4;

      // Bank Account details
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.2);
      pdf.text('Bank Account details:', margin + 2, leftY);
      leftY += 3.8;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      const formattedBank = getLocalInvoiceBankDetails(doc, sellersList) || '';
      const bankLines = splitTextToWidth(formattedBank, footerLeftW - 4);
      bankLines.forEach((line) => {
        pdf.text(line, margin + 2, leftY);
        leftY += 3.6;
      });

      leftY += 0.5;
      pdf.setDrawColor(180, 180, 180);
      pdf.setLineWidth(0.1);
      pdf.line(margin + 2, leftY, rightColStartX - 2, leftY);
      pdf.setDrawColor(0, 0, 0);
      pdf.setLineWidth(0.15);
      leftY += 4;

      // Declaration (Only appears here, NOT in Authorized Signatory section)
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.text('Declaration:', margin + 2, leftY);
      leftY += 3.6;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.6);
      pdf.setTextColor(70, 70, 70);
      const declLines = splitTextToWidth(doc.declaration || '', footerLeftW - 4);
      declLines.forEach((line) => {
        pdf.text(line, margin + 2, leftY);
        leftY += 3.4;
      });
      pdf.setTextColor(0, 0, 0);
      leftY += 1.5;

      const upperFooterH = Math.max(leftY - footerStartY, 36);
      const upperFooterEndY = footerStartY + upperFooterH;

      // Right Column: 5 GST rows cleanly spanning upperFooterH
      const taxRows = [
        { label: 'Total Taxable Value (INR):', val: Number(taxes.subtotal || 0).toFixed(2), bold: true },
        { label: `CGST (${taxes.cgstRate}%):`, val: Number(taxes.cgstAmount || 0).toFixed(2), bold: false },
        { label: `SGST (${taxes.sgstRate}%):`, val: Number(taxes.sgstAmount || 0).toFixed(2), bold: false },
        { label: `IGST (${taxes.igstRate}%):`, val: Number(taxes.igstAmount || 0).toFixed(2), bold: taxes.igstRate > 0 },
        { label: 'Grand Total (INR):', val: `Rs. ${Number(taxes.grandTotal || 0).toFixed(2)}`, bold: true, highlight: true }
      ];

      const taxRowH = upperFooterH / taxRows.length;
      taxRows.forEach((row, idx) => {
        const rTop = footerStartY + idx * taxRowH;
        const rTextY = rTop + taxRowH / 2 + 1.2;

        if (idx > 0) {
          if (row.highlight) {
            pdf.setDrawColor(0, 0, 0);
            pdf.setLineWidth(0.15);
          } else {
            pdf.setDrawColor(200, 200, 200);
            pdf.setLineWidth(0.1);
          }
          pdf.line(rightColStartX, rTop, pageWidth - margin, rTop);
          pdf.setDrawColor(0, 0, 0);
          pdf.setLineWidth(0.15);
        }

        if (row.highlight) {
          pdf.setTextColor(0, 34, 170);
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(9.2);
        } else {
          pdf.setTextColor(0, 0, 0);
          pdf.setFont('helvetica', row.bold ? 'bold' : 'normal');
          pdf.setFontSize(8.2);
        }

        pdf.text(row.label, rightColStartX + 2, rTextY);
        pdf.text(row.val, pageWidth - margin - 2, rTextY, { align: 'right' });
        pdf.setTextColor(0, 0, 0);
      });

      // Vertical divider between Tax Labels and Amounts
      pdf.line(taxValStartX, footerStartY, taxValStartX, upperFooterEndY);
      // Vertical divider between Left Info and Right Tax Columns
      pdf.line(rightColStartX, footerStartY, rightColStartX, upperFooterEndY);
      // Divider below upper footer
      pdf.line(margin, upperFooterEndY, pageWidth - margin, upperFooterEndY);

      // Lower Block: Authorized Signatory Only (No duplicate declaration text)
      const targetBottomY = pageHeight - bottomMargin;
      const sigEndY = Math.max(upperFooterEndY + 28, targetBottomY);

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.text(`For ${(doc.s_name || '').toUpperCase()}`, pageWidth - margin - 3, upperFooterEndY + 5, { align: 'right' });

      if (resolvedSignature) {
        try {
          const imgWidth = 42;
          const imgHeight = 16;
          pdf.addImage(
            resolvedSignature,
            getSignatureFormat(resolvedSignature),
            pageWidth - margin - imgWidth - 3,
            sigEndY - 22,
            imgWidth,
            imgHeight
          );
        } catch (e) {
          console.error('Error adding Local Invoice signature image', e);
        }
      }

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.text('Authorized Signatory', pageWidth - margin - 3, sigEndY - 3, { align: 'right' });

      // Outer box around entire footer
      pdf.rect(margin, footerStartY, tableWidth, sigEndY - footerStartY);
    }
  });

  return pdf;
}

// -------------------------------------------------------------
// jsPDF Vector HD Modern Design for Local Invoice (INV-001 Style)
// Keeps original generateLocalInvoicePDF completely intact.
// -------------------------------------------------------------
export function generateModernLocalInvoicePDF(doc, sellersList = null, options = {}) {
  const jsPdfConfig = {
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  };
  if (!options?.noEncryption) {
    jsPdfConfig.encryption = {
      userPassword: '',
      ownerPassword: 'gigabull_secure_pdf_2026',
      userPermissions: ['print']
    };
  }
  const pdf = new jsPDF(jsPdfConfig);

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2; // 182mm

  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const formatReadableDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    const parts = String(dateStr).split('-');
    if (parts.length === 3) {
      const mIdx = parseInt(parts[1], 10) - 1;
      if (mIdx >= 0 && mIdx < 12) {
        return `${parts[2]} ${MONTHS_SHORT[mIdx]} ${parts[0]}`;
      }
    }
    return String(dateStr);
  };

  const formatIN = (val) => {
    const num = Number(val || 0);
    return num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const splitTextToWidth = (text, maxWidth) => {
    if (!text) return [];
    const cleanText = text.toString().replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const paragraphs = cleanText.split('\n');
    let result = [];
    paragraphs.forEach(p => {
      if (p.trim() === '') return;
      const lines = pdf.splitTextToSize(p, maxWidth);
      result = result.concat(lines);
    });
    return result;
  };

  // Resolve Seller master record for optional phone & signature fallback
  let matchedSeller = null;
  let sellers = sellersList;
  if ((!sellers || !Array.isArray(sellers) || sellers.length === 0) && typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem('exporthub_sellers');
      if (raw) sellers = JSON.parse(raw);
    } catch {
      sellers = null;
    }
  }
  if (Array.isArray(sellers) && sellers.length > 0) {
    matchedSeller = findMatchingSeller(doc.s_name || doc.exporterType || '', sellers);
  }
  const sellerPhone = doc.s_mobile || matchedSeller?.mobile || '';
  const resolvedSignature = doc.signature || matchedSeller?.signature || '';

  // Determine Inter-State (IGST) vs Intra-State (CGST + SGST) strictly synced with State Codes
  const resolvedTaxes = resolveLocalInvoiceTaxes(doc);
  const {
    isInterState,
    subtotal: subtotalVal,
    cgstRate: cgstRateVal,
    sgstRate: sgstRateVal,
    igstRate: igstRateVal,
    cgstAmount: cgstAmountVal,
    sgstAmount: sgstAmountVal,
    igstAmount: igstAmountVal,
    grandTotal: grandTotalVal
  } = resolvedTaxes;
  const effectiveTotalTaxRate = isInterState ? igstRateVal : (cgstRateVal + sgstRateVal);

  // Colors matching attached modern INV-001 style
  const BLUE = [37, 99, 235];        // #2563eb
  const DARK = [15, 23, 42];         // #0f172a
  const BODY = [51, 65, 85];         // #334155
  const MUTED = [100, 116, 139];     // #64748b
  const BORDER = [226, 232, 240];    // #e2e8f0

  // --------------------------
  // Header Block
  // --------------------------
  let yPos = 22;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(20);
  pdf.setTextColor(...BLUE);
  pdf.text('TAX INVOICE', margin, yPos);

  const metaX = margin + contentWidth * 0.66;
  const ewayInfo = resolveLocalEwayBill(doc, grandTotalVal);
  const metaRows = [
    { label: 'INVOICE NO.', val: doc.inv_number || '' },
    { label: 'INVOICE DATE', val: formatReadableDate(doc.inv_date) }
  ];
  if (ewayInfo.show) {
    metaRows.push({ label: 'E-WAY BILL NO.', val: ewayInfo.value });
  }
  if (doc.due_date || doc.del_date) {
    metaRows.push({ label: 'DUE DATE', val: formatReadableDate(doc.due_date || doc.del_date) });
  }

  let metaY = 17;
  metaRows.forEach((m) => {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(...MUTED);
    pdf.text(m.label, metaX, metaY);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...DARK);
    pdf.text(String(m.val || ''), pageWidth - margin, metaY, { align: 'right' });
    metaY += 5.6;
  });

  const headerLineY = Math.max(yPos + 12, metaY + 2);
  pdf.setDrawColor(...BLUE);
  pdf.setLineWidth(0.65);
  pdf.line(margin, headerLineY, pageWidth - margin, headerLineY);

  // --------------------------
  // FROM & BILL TO (+ optional SHIP TO)
  // --------------------------
  const partyStartY = headerLineY + 8;
  const colGap = 10;
  const colW = (contentWidth - colGap) / 2;
  const rightColX = margin + colW + colGap;

  // Left: FROM (Company Name -> Address -> State Name (Code) -> GSTIN -> Phone -> Email)
  let fromY = partyStartY;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.8);
  pdf.setTextColor(...BLUE);
  pdf.text('FROM', margin, fromY);
  fromY += 5.5;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.setTextColor(...DARK);
  const sNameLines = splitTextToWidth(doc.s_name || '', colW);
  sNameLines.forEach((line) => {
    pdf.text(line, margin, fromY);
    fromY += 4.8;
  });
  fromY += 0.5;

  if (doc.s_address) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...BODY);
    splitTextToWidth(doc.s_address, colW).forEach((line) => {
      pdf.text(line, margin, fromY);
      fromY += 4.3;
    });
    fromY += 0.4;
  }

  const drawLabelValue = (x, y, maxW, label, value, allowEmptyNA = false) => {
    const strVal = String(value || '').trim();
    if (!allowEmptyNA && (!strVal || strVal.toUpperCase() === 'N/A')) return y;
    const displayVal = strVal || 'N/A';
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...BODY);
    pdf.text(label, x, y);
    const lblW = (pdf.getStringUnitWidth(label) * 8.5) / 2.8346;
    pdf.setFont('helvetica', 'normal');
    const lines = splitTextToWidth(displayVal, maxW - lblW);
    lines.forEach((line, idx) => {
      pdf.text(line, x + (idx === 0 ? lblW : 0), y + idx * 4.2);
    });
    return y + Math.max(1, lines.length) * 4.6;
  };

  fromY = drawLabelValue(margin, fromY, colW, 'State Name (Code): ', doc.s_state_name, true);
  fromY = drawLabelValue(margin, fromY, colW, 'GSTIN: ', doc.s_gstin);
  if (sellerPhone) {
    fromY = drawLabelValue(margin, fromY, colW, 'Phone: ', sellerPhone);
  }
  if (doc.s_contact) {
    fromY = drawLabelValue(margin, fromY, colW, 'Email Id: ', doc.s_contact);
  }

  // Right: BILL TO (Company Name -> Address -> State Name (Code) -> GSTIN -> Place of Supply) + optional SHIP TO
  let billY = partyStartY;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.8);
  pdf.setTextColor(...BLUE);
  pdf.text('BILL TO', rightColX, billY);
  billY += 5.5;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.setTextColor(...DARK);
  splitTextToWidth(doc.b_name || '', colW).forEach((line) => {
    pdf.text(line, rightColX, billY);
    billY += 4.8;
  });
  billY += 0.5;

  if (doc.b_address) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...BODY);
    splitTextToWidth(doc.b_address, colW).forEach((line) => {
      pdf.text(line, rightColX, billY);
      billY += 4.3;
    });
    billY += 0.4;
  }

  billY = drawLabelValue(rightColX, billY, colW, 'State Name (Code): ', doc.b_state_name, true);
  billY = drawLabelValue(rightColX, billY, colW, 'GSTIN: ', doc.b_gstin);

  const rawPosValue = doc.place_supply && doc.place_supply !== 'N/A'
    ? doc.place_supply
    : (doc.b_state_name && doc.b_state_name !== 'N/A' ? doc.b_state_name : 'N/A');
  const posValue = stripStateCode(rawPosValue) || 'N/A';
  billY = drawLabelValue(rightColX, billY, colW, 'Place of Supply: ', posValue, true);

  const hasCustomShipTo = Boolean(
    doc.ship_name &&
    (doc.ship_name !== doc.b_name ||
      (doc.ship_address || '') !== (doc.b_address || '') ||
      (doc.ship_gstin || '') !== (doc.b_gstin || '') ||
      (doc.ship_state_name || '') !== (doc.b_state_name || ''))
  );

  if (hasCustomShipTo) {
    billY += 2.5;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.8);
    pdf.setTextColor(...BLUE);
    pdf.text('SHIP TO', rightColX, billY);
    billY += 4.8;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.2);
    pdf.setTextColor(...DARK);
    splitTextToWidth(doc.ship_name || '', colW).forEach((line) => {
      pdf.text(line, rightColX, billY);
      billY += 4.2;
    });

    if (doc.ship_address) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.3);
      pdf.setTextColor(...BODY);
      splitTextToWidth(doc.ship_address, colW).forEach((line) => {
        pdf.text(line, rightColX, billY);
        billY += 4;
      });
    }
    billY = drawLabelValue(rightColX, billY, colW, 'State Name (Code): ', doc.ship_state_name, true);
    if (doc.ship_gstin && doc.ship_gstin !== 'N/A') {
      billY = drawLabelValue(rightColX, billY, colW, 'GSTIN: ', doc.ship_gstin);
    }
  }

  // --------------------------
  // Optional Transport / Supply Pill Line above Item Grid (No Reverse Charge banner)
  // --------------------------
  yPos = Math.max(fromY, billY) + 5;
  const pillLabel = isInterState ? 'Inter-State - IGST' : 'Intra-State - CGST + SGST';
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  const pillTextW = (pdf.getStringUnitWidth(pillLabel) * 7.5) / 2.8346;
  const pillW = pillTextW + 5;
  if (isInterState) {
    pdf.setFillColor(254, 243, 199); // #fef3c7
  } else {
    pdf.setFillColor(209, 250, 229); // #d1fae5
  }
  pdf.roundedRect(margin, yPos - 3.5, pillW, 5.5, 1, 1, 'F');
  if (isInterState) {
    pdf.setTextColor(146, 64, 14); // #92400e
  } else {
    pdf.setTextColor(6, 95, 70);   // #065f46
  }
  pdf.text(pillLabel, margin + 2.5, yPos + 0.2);

  const { mode: tMode, vehicle: tVehicle, legacy: tLegacy } = getLocalTransportParts(doc);
  const transportSegments = [];
  if (tMode) transportSegments.push({ label: 'Transport Mode: ', val: tMode });
  if (tVehicle) transportSegments.push({ label: 'Vehicle No: ', val: tVehicle });

  if (transportSegments.length > 0) {
    const startX = margin + pillW + 6;
    const availW = pageWidth - margin - startX;
    let fontSize = 8;
    const segmentGap = 7;

    const measureTotalW = (fs) => {
      let total = 0;
      transportSegments.forEach((seg, sIdx) => {
        pdf.setFont('helvetica', 'bold');
        total += (pdf.getStringUnitWidth(seg.label) * fs) / 2.8346;
        pdf.setFont('helvetica', 'normal');
        total += (pdf.getStringUnitWidth(seg.val) * fs) / 2.8346;
        if (sIdx > 0) total += segmentGap;
      });
      return total;
    };

    while (fontSize > 6.5 && measureTotalW(fontSize) > availW) {
      fontSize -= 0.4;
    }

    let curX = startX;
    transportSegments.forEach((seg, sIdx) => {
      if (sIdx > 0) curX += segmentGap;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(fontSize);
      pdf.setTextColor(...BODY);
      pdf.text(seg.label, curX, yPos + 0.2);
      curX += (pdf.getStringUnitWidth(seg.label) * fontSize) / 2.8346;

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(fontSize);
      pdf.setTextColor(...MUTED);
      pdf.text(seg.val, curX, yPos + 0.2);
      curX += (pdf.getStringUnitWidth(seg.val) * fontSize) / 2.8346;
    });
  } else if (tLegacy) {
    const availW = contentWidth - pillW - 6;
    let fontSize = 8;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(fontSize);
    while (fontSize > 6.5 && (pdf.getStringUnitWidth(tLegacy) * fontSize) / 2.8346 > availW) {
      fontSize -= 0.4;
      pdf.setFontSize(fontSize);
    }
    pdf.setTextColor(...MUTED);
    pdf.text(tLegacy, margin + pillW + 6, yPos + 0.2);
  }

  // --------------------------
  // Modern Blue Items Table
  // --------------------------
  yPos += 5;
  const colDefs = [
    { label: '#', w: 9, align: 'left' },
    { label: 'DESCRIPTION', w: 51, align: 'left' },
    { label: 'QTY', w: 17, align: 'right' },
    { label: 'HSN/SAC.', w: 19, align: 'center' },
    { label: 'RATE', w: 22, align: 'center' },
    { label: 'GST Rate', w: 17, align: 'right' },
    { label: isInterState ? 'IGST' : 'GST', w: 22, align: 'right' },
    { label: 'AMOUNT', w: 25, align: 'right' }
  ]; // Sum = 182mm

  const getCellAnchorX = (colX, col) => {
    if (col.align === 'right') return colX + col.w - 2.5;
    if (col.align === 'center') return colX + col.w / 2;
    return colX + 2.5;
  };

  const drawAlignedCell = (colX, col, text, textY, fontSize = 8.3) => {
    const str = String(text ?? '');
    const maxW = Math.max(6, col.w - 3);
    let fs = fontSize;
    pdf.setFontSize(fs);
    while (fs > 6.2 && (pdf.getStringUnitWidth(str) * fs) / 2.8346 > maxW) {
      fs -= 0.4;
      pdf.setFontSize(fs);
    }
    pdf.text(str, getCellAnchorX(colX, col), textY, { align: col.align });
  };

  const drawTableHeader = (headerTopY) => {
    const hH = 9.5;
    pdf.setFillColor(...BLUE);
    pdf.rect(margin, headerTopY, contentWidth, hH, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.6);
    pdf.setTextColor(255, 255, 255);

    let cx = margin;
    colDefs.forEach((c) => {
      const textY = headerTopY + 6;
      pdf.text(c.label, getCellAnchorX(cx, c), textY, { align: c.align });
      cx += c.w;
    });
    return headerTopY + hH;
  };

  yPos = drawTableHeader(yPos);

  const items = Array.isArray(doc.products) ? doc.products : [];
  items.forEach((p, idx) => {
    const descLines = splitTextToWidth(p.desc || '', colDefs[1].w - 4);
    const descCount = Math.max(1, descLines.length);
    const rowH = Math.max(9.5, descCount * 4.2 + 4);

    if (yPos + rowH > pageHeight - 55) {
      pdf.addPage();
      yPos = drawTableHeader(18);
    }

    const lineSubtotal = (Number(p.qty) || 0) * (Number(p.rate) || 0);
    const lineTax = lineSubtotal * (effectiveTotalTaxRate / 100);
    const qtyLabel = p.unit ? `${p.qty || 0} ${p.unit}` : String(p.qty || 0);
    const hsnVal = p.hsn && String(p.hsn).trim() !== '' ? String(p.hsn).trim() : 'N/A';

    let cx = margin;
    const baseTextY = yPos + 6;

    // #
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(...BODY);
    drawAlignedCell(cx, colDefs[0], String(idx + 1), baseTextY, 8.3);
    cx += colDefs[0].w;

    // DESCRIPTION
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...DARK);
    const descX = getCellAnchorX(cx, colDefs[1]);
    (descLines.length > 0 ? descLines : ['']).forEach((line, lIdx) => {
      pdf.text(line, descX, baseTextY + lIdx * 4.2, { align: colDefs[1].align });
    });
    cx += colDefs[1].w;

    // QTY
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(...BODY);
    drawAlignedCell(cx, colDefs[2], qtyLabel, baseTextY, 8.3);
    cx += colDefs[2].w;

    // HSN/SAC. (right after QTY)
    drawAlignedCell(cx, colDefs[3], hsnVal, baseTextY, 8.3);
    cx += colDefs[3].w;

    // RATE
    drawAlignedCell(cx, colDefs[4], formatIN(p.rate), baseTextY, 8.3);
    cx += colDefs[4].w;

    // GST Rate
    drawAlignedCell(cx, colDefs[5], `${effectiveTotalTaxRate}%`, baseTextY, 8.3);
    cx += colDefs[5].w;

    // IGST / GST
    drawAlignedCell(cx, colDefs[6], formatIN(lineTax), baseTextY, 8.3);
    cx += colDefs[6].w;

    // AMOUNT
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(...DARK);
    drawAlignedCell(cx, colDefs[7], formatIN(lineSubtotal), baseTextY, 8.3);

    yPos += rowH;
    pdf.setDrawColor(...BORDER);
    pdf.setLineWidth(0.2);
    pdf.line(margin, yPos, pageWidth - margin, yPos);
  });

  // --------------------------
  // Totals Summary Block (Right-Aligned directly below Item Grid)
  // --------------------------
  const summaryRows = [
    { label: 'Sub Total', val: `Rs. ${formatIN(subtotalVal)}` }
  ];
  if (isInterState) {
    summaryRows.push({ label: `IGST (${igstRateVal}%)`, val: `Rs. ${formatIN(igstAmountVal)}` });
  } else {
    summaryRows.push({ label: `CGST (${cgstRateVal}%)`, val: `Rs. ${formatIN(cgstAmountVal)}` });
    summaryRows.push({ label: `SGST (${sgstRateVal}%)`, val: `Rs. ${formatIN(sgstAmountVal)}` });
  }

  const summaryNeededH = summaryRows.length * 10 + 16;
  if (yPos + summaryNeededH > pageHeight - 18) {
    pdf.addPage();
    yPos = 22;
  }

  yPos += 8;
  const summaryStartX = margin + contentWidth * 0.56;
  summaryRows.forEach((row) => {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.8);
    pdf.setTextColor(...MUTED);
    pdf.text(row.label, summaryStartX, yPos);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.8);
    pdf.setTextColor(...DARK);
    pdf.text(row.val, pageWidth - margin, yPos, { align: 'right' });

    yPos += 3.8;
    pdf.setDrawColor(...BORDER);
    pdf.setLineWidth(0.2);
    pdf.line(summaryStartX, yPos, pageWidth - margin, yPos);
    yPos += 6;
  });

  // Bold blue divider above TOTAL
  pdf.setDrawColor(...BLUE);
  pdf.setLineWidth(0.6);
  pdf.line(summaryStartX, yPos - 6.2, pageWidth - margin, yPos - 6.2);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(...BLUE);
  pdf.text('TOTAL', summaryStartX, yPos);
  pdf.text(`Rs. ${formatIN(grandTotalVal)}`, pageWidth - margin, yPos, { align: 'right' });

  // --------------------------
  // Minimal Below-Grid Footer: Amount in Words, Bank Details, Terms & Conditions, Authorized Signatory
  // --------------------------
  const wordsText = `INR ${formatLocalAmountInWords(grandTotalVal)}`;
  const wordsLines = splitTextToWidth(wordsText, contentWidth);

  const hasBankDetails = Boolean(doc.bank_details && String(doc.bank_details).trim());
  const formattedBank = hasBankDetails
    ? getLocalInvoiceBankDetails(doc, sellers)
    : '';
  const leftDetailsW = contentWidth * 0.58;
  const bankLines = hasBankDetails ? splitTextToWidth(formattedBank, leftDetailsW) : [];

  const termsText = doc.declaration && doc.declaration.trim()
    ? doc.declaration
    : 'We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.';
  const termsLines = splitTextToWidth(termsText, leftDetailsW);

  const wordsBlockH = 5 + wordsLines.length * 4.2 + 4;
  const leftColsH =
    (hasBankDetails ? 6 + bankLines.length * 4 + 4.5 : 0) +
    (6 + termsLines.length * 4.1);
  const minSignatoryH = 28;
  const detailsRowH = Math.max(leftColsH, minSignatoryH);
  const fullFooterNeededH = 10 + wordsBlockH + detailsRowH + 14;

  if (yPos + fullFooterNeededH > pageHeight - 14) {
    pdf.addPage();
    yPos = 22;
  } else {
    yPos += 9;
  }

  // Subtle top hairline
  pdf.setDrawColor(...BORDER);
  pdf.setLineWidth(0.3);
  pdf.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 5.5;

  // 1. Amount Chargeable (in words)
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(...MUTED);
  pdf.text('Amount Chargable (In words)', margin, yPos);
  yPos += 4.5;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.8);
  pdf.setTextColor(...DARK);
  wordsLines.forEach((line) => {
    pdf.text(line, margin, yPos);
    yPos += 4.2;
  });

  yPos += 2;
  pdf.setDrawColor(...BORDER);
  pdf.setLineWidth(0.25);
  pdf.line(margin, yPos, pageWidth - margin, yPos);
  yPos += 6;

  // 2. Left Column: Bank Details + Terms & Conditions | Right Column: Authorized Signatory
  const sectionTopY = yPos;
  let leftY = sectionTopY;

  if (hasBankDetails) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(...MUTED);
    pdf.text('Company Bank Details', margin, leftY);
    leftY += 4.5;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.1);
    pdf.setTextColor(...BODY);
    bankLines.forEach((line) => {
      pdf.text(line, margin, leftY);
      leftY += 4;
    });
    leftY += 4;
  }

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(...MUTED);
  pdf.text('Declaration', margin, leftY);
  leftY += 4.5;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.1);
  pdf.setTextColor(...BODY);
  termsLines.forEach((line) => {
    pdf.text(line, margin, leftY);
    leftY += 4;
  });

  // Right: Clean Minimal Authorized Signatory (right-aligned, open whitespace)
  const sigBottomY = Math.max(leftY - 2, sectionTopY + minSignatoryH);
  const companySigLabel = `For ${(doc.s_name || 'SELLER').toUpperCase()}`;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.3);
  pdf.setTextColor(...DARK);
  pdf.text(companySigLabel, pageWidth - margin, sigBottomY - 22, { align: 'right' });

  if (resolvedSignature) {
    try {
      const imgWidth = 36;
      const imgHeight = 13;
      pdf.addImage(
        resolvedSignature,
        getSignatureFormat(resolvedSignature),
        pageWidth - margin - imgWidth,
        sigBottomY - 20,
        imgWidth,
        imgHeight
      );
    } catch (e) {
      console.error('Error adding Modern Local Invoice signature image', e);
    }
  }

  const sigRuleY = sigBottomY - 5.5;
  pdf.setDrawColor(148, 163, 184); // #94a3b8
  pdf.setLineWidth(0.25);
  pdf.line(pageWidth - margin - 48, sigRuleY, pageWidth - margin, sigRuleY);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(...MUTED);
  pdf.text('Authorized Signatory', pageWidth - margin, sigRuleY + 4, { align: 'right' });

  // --------------------------
  // Page Footer Bar on All Pages
  // --------------------------
  const totalPages = pdf.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    const footerLineY = pageHeight - 13;
    pdf.setDrawColor(...BORDER);
    pdf.setLineWidth(0.25);
    pdf.line(margin, footerLineY, pageWidth - margin, footerLineY);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...MUTED);
    pdf.text('This is a computer-generated Tax Invoice.', margin, footerLineY + 4.5);
    pdf.text(`Page ${p} of ${totalPages}`, pageWidth - margin, footerLineY + 4.5, { align: 'right' });
  }

  return pdf;
}

// -------------------------------------------------------------
// Material Issue Challan / Job-Work Slip PDF Generator (jsPDF)
// -------------------------------------------------------------
export function generateMaterialIssuePDF(issue, sellersList = []) {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 10;
  const tableWidth = pageWidth - margin * 2;
  const company = Array.isArray(sellersList) && sellersList.length > 0 ? sellersList[0] : {};

  let yPos = 15;

  // Company Header
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  pdf.setTextColor(37, 35, 150);
  pdf.text((company.name || 'EXPORTHUB ENTERPRISES').toUpperCase(), margin, yPos);
  yPos += 6;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(80, 80, 80);
  if (company.address) {
    pdf.text(`Address: ${company.address}`, margin, yPos);
    yPos += 4.2;
  }
  if (company.email || company.mobile) {
    pdf.text(`Email: ${company.email || '—'}   |   Contact: ${company.mobile || '—'}`, margin, yPos);
    yPos += 4.2;
  }

  // Title Bar
  yPos += 2;
  pdf.setFillColor(240, 244, 248);
  pdf.rect(margin, yPos, tableWidth, 10, 'F');
  pdf.setDrawColor(0, 0, 0);
  pdf.setLineWidth(0.2);
  pdf.rect(margin, yPos, tableWidth, 10);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(0, 0, 0);
  pdf.text('RAW MATERIAL ISSUE SLIP / JOB-WORK CHALLAN', pageWidth / 2, yPos + 6.5, { align: 'center' });
  yPos += 14;

  // Info Grid (Vendor vs Challan Details)
  const colW = tableWidth / 2;
  const boxStartY = yPos;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.text('Issued To (Vendor / Job-Worker):', margin + 2.5, yPos + 5);
  pdf.text('Challan Details:', margin + colW + 2.5, yPos + 5);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.text(`Vendor Name: ${issue.vendorName || '—'}`, margin + 2.5, yPos + 11);
  pdf.text(`Phone / Contact: ${issue.vendorPhone || '—'}`, margin + 2.5, yPos + 16);
  pdf.text(
    `Target Product: ${issue.targetProductName || 'General Job Work'}${issue.expectedOutputQty > 0 ? ` (Exp: ${issue.expectedOutputQty} ${issue.targetProductUnit || 'PCS'})` : ''}`,
    margin + 2.5,
    yPos + 21
  );

  pdf.text(`Challan No: ${issue.issueCode || '—'}`, margin + colW + 2.5, yPos + 11);
  pdf.text(`Issue Date: ${formatDate(issue.date) || '—'}`, margin + colW + 2.5, yPos + 16);
  pdf.text(`Expected Return: ${issue.expectedReturnDate ? formatDate(issue.expectedReturnDate) : 'Not Specified'}   |   Status: ${issue.status || 'Issued'}`, margin + colW + 2.5, yPos + 21);

  const infoHeight = 25;
  pdf.rect(margin, boxStartY, tableWidth, infoHeight);
  pdf.line(margin + colW, boxStartY, margin + colW, boxStartY + infoHeight);
  yPos = boxStartY + infoHeight + 6;

  // Materials Table Header
  const colWidths = [12, 26, 74, 26, 22, 30]; // sum = 190 (A4 210 - 2*10 margin)
  const headers = ['#', 'Code', 'Raw Material Description', 'Issued Qty', 'Unit', 'Est. Value (INR)'];

  pdf.setFillColor(248, 248, 248);
  pdf.rect(margin, yPos, tableWidth, 8, 'F');
  pdf.rect(margin, yPos, tableWidth, 8);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);

  let cx = margin;
  headers.forEach((h, i) => {
    const align = i === 3 || i === 5 ? 'right' : i === 0 || i === 1 || i === 4 ? 'center' : 'left';
    const tx = align === 'center' ? cx + colWidths[i] / 2 : align === 'right' ? cx + colWidths[i] - 2 : cx + 2;
    pdf.text(h, tx, yPos + 5.5, { align });
    if (i < headers.length - 1) {
      pdf.line(cx + colWidths[i], yPos, cx + colWidths[i], yPos + 8);
    }
    cx += colWidths[i];
  });
  yPos += 8;

  // Rows
  const items = issue.items || [];
  const rowH = 7;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);

  items.forEach((it, idx) => {
    const lineVal = (Number(it.qty) || 0) * (Number(it.unitCost) || 0);
    pdf.rect(margin, yPos, tableWidth, rowH);
    let rx = margin;
    const vals = [
      String(idx + 1),
      it.rawMaterialCode || '—',
      it.materialName || '',
      Number(it.qty || 0).toFixed(2),
      it.baseUnit || 'METERS',
      `Rs. ${lineVal.toFixed(2)}`
    ];
    vals.forEach((v, i) => {
      const align = i === 3 || i === 5 ? 'right' : i === 0 || i === 1 || i === 4 ? 'center' : 'left';
      const tx = align === 'center' ? rx + colWidths[i] / 2 : align === 'right' ? rx + colWidths[i] - 2 : rx + 2;
      pdf.text(v, tx, yPos + 4.8, { align });
      if (i < colWidths.length - 1) {
        pdf.line(rx + colWidths[i], yPos, rx + colWidths[i], yPos + rowH);
      }
      rx += colWidths[i];
    });
    yPos += rowH;
  });

  // Total Row
  pdf.setFont('helvetica', 'bold');
  pdf.rect(margin, yPos, tableWidth, 8);
  pdf.text('Total Estimated Material Value', margin + colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3] + colWidths[4] - 2, yPos + 5.5, { align: 'right' });
  pdf.line(margin + tableWidth - colWidths[5], yPos, margin + tableWidth - colWidths[5], yPos + 8);
  pdf.text(`Rs. ${Number(issue.totalValue || 0).toFixed(2)}`, pageWidth - margin - 2, yPos + 5.5, { align: 'right' });
  yPos += 14;

  // Notes / Instructions
  if (issue.notes) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.text('Job-Work Instructions / Remarks:', margin, yPos);
    yPos += 4.5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    const noteLines = pdf.splitTextToSize(issue.notes, tableWidth);
    pdf.text(noteLines, margin, yPos);
    yPos += noteLines.length * 4 + 8;
  }

  // Signature Footer
  const sigY = Math.max(yPos + 20, pageHeight - 30);
  pdf.setDrawColor(120, 120, 120);
  pdf.line(margin, sigY, margin + 65, sigY);
  pdf.line(pageWidth - margin - 65, sigY, pageWidth - margin, sigY);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(0, 0, 0);
  pdf.text('Issued By (Warehouse Storekeeper)', margin, sigY + 5);
  pdf.text(`Received By (${issue.vendorName || 'Vendor'})`, pageWidth - margin - 65, sigY + 5);

  return pdf;
}
