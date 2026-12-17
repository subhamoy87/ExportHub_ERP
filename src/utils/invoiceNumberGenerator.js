/**
 * Returns the Indian fiscal year code (Apr–Mar) in "YY-YY" format, e.g. "26-27".
 */
export function getCurrentFiscalYearCode(dateInput = new Date()) {
  let d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) {
    d = new Date();
  }
  const year = d.getFullYear();
  const month = d.getMonth(); // 0 = Jan, 3 = Apr
  const startYear = month >= 3 ? year : year - 1;
  const endYear = startYear + 1;
  return `${String(startYear).slice(-2)}-${String(endYear).slice(-2)}`;
}

/**
 * Generates the next sequential Local Invoice number in the format "SPD-001/26-27"
 * by checking existing Local Invoices ("docType === 'local'") for the current fiscal year.
 */
export function generateNextLocalInvoiceNumber(documentsList, dateInput = new Date()) {
  const fiscalYear = getCurrentFiscalYearCode(dateInput);

  let docs = documentsList;
  if (!Array.isArray(docs) && typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem('exporthub_docs');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) docs = parsed;
      }
    } catch {
      docs = [];
    }
  }
  if (!Array.isArray(docs)) {
    docs = [];
  }

  const escapedFy = fiscalYear.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^SPD-(\\d+)\\/${escapedFy}$`, 'i');

  let maxSeq = 0;
  docs.forEach((doc) => {
    if (!doc || doc.docType !== 'local') return;
    const invNo = String(doc.inv_number || doc.docNumber || '').trim();
    const match = invNo.match(pattern);
    if (match) {
      const seq = parseInt(match[1], 10);
      if (!Number.isNaN(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  });

  const nextSeq = maxSeq + 1;
  return `SPD-${String(nextSeq).padStart(3, '0')}/${fiscalYear}`;
}

/**
 * Formats the Local (Tax) Invoice PDF filename without the fiscal year suffix,
 * e.g. "SPD-001/26-27" -> "Tax_Invoice SPD-001.pdf".
 */
export function formatLocalInvoiceFilename(docNo) {
  const cleanNo = String(docNo || 'document').replace(/\/\d{2,4}-\d{2,4}$/, '').trim() || 'document';
  return `Tax_Invoice ${cleanNo}.pdf`;
}
