/**
 * Official Indian GST State & Union Territory Codes
 * Format matches "State Name (Code)" used across Domestic Tax Invoices.
 */
export const INDIAN_GST_STATES = [
  { code: '35', name: 'Andaman and Nicobar Islands', label: 'Andaman and Nicobar Islands (35)' },
  { code: '37', name: 'Andhra Pradesh', label: 'Andhra Pradesh (37)' },
  { code: '12', name: 'Arunachal Pradesh', label: 'Arunachal Pradesh (12)' },
  { code: '18', name: 'Assam', label: 'Assam (18)' },
  { code: '10', name: 'Bihar', label: 'Bihar (10)' },
  { code: '04', name: 'Chandigarh', label: 'Chandigarh (04)' },
  { code: '22', name: 'Chhattisgarh', label: 'Chhattisgarh (22)' },
  { code: '26', name: 'Dadra and Nagar Haveli and Daman and Diu', label: 'Dadra and Nagar Haveli and Daman and Diu (26)' },
  { code: '25', name: 'Daman and Diu', label: 'Daman and Diu (25)' },
  { code: '07', name: 'Delhi', label: 'Delhi (07)' },
  { code: '30', name: 'Goa', label: 'Goa (30)' },
  { code: '24', name: 'Gujarat', label: 'Gujarat (24)' },
  { code: '06', name: 'Haryana', label: 'Haryana (06)' },
  { code: '02', name: 'Himachal Pradesh', label: 'Himachal Pradesh (02)' },
  { code: '01', name: 'Jammu and Kashmir', label: 'Jammu and Kashmir (01)' },
  { code: '20', name: 'Jharkhand', label: 'Jharkhand (20)' },
  { code: '29', name: 'Karnataka', label: 'Karnataka (29)' },
  { code: '32', name: 'Kerala', label: 'Kerala (32)' },
  { code: '38', name: 'Ladakh', label: 'Ladakh (38)' },
  { code: '31', name: 'Lakshadweep', label: 'Lakshadweep (31)' },
  { code: '23', name: 'Madhya Pradesh', label: 'Madhya Pradesh (23)' },
  { code: '27', name: 'Maharashtra', label: 'Maharashtra (27)' },
  { code: '14', name: 'Manipur', label: 'Manipur (14)' },
  { code: '17', name: 'Meghalaya', label: 'Meghalaya (17)' },
  { code: '15', name: 'Mizoram', label: 'Mizoram (15)' },
  { code: '13', name: 'Nagaland', label: 'Nagaland (13)' },
  { code: '21', name: 'Odisha', label: 'Odisha (21)' },
  { code: '34', name: 'Puducherry', label: 'Puducherry (34)' },
  { code: '03', name: 'Punjab', label: 'Punjab (03)' },
  { code: '08', name: 'Rajasthan', label: 'Rajasthan (08)' },
  { code: '11', name: 'Sikkim', label: 'Sikkim (11)' },
  { code: '33', name: 'Tamil Nadu', label: 'Tamil Nadu (33)' },
  { code: '36', name: 'Telangana', label: 'Telangana (36)' },
  { code: '16', name: 'Tripura', label: 'Tripura (16)' },
  { code: '09', name: 'Uttar Pradesh', label: 'Uttar Pradesh (09)' },
  { code: '05', name: 'Uttarakhand', label: 'Uttarakhand (05)' },
  { code: '19', name: 'West Bengal', label: 'West Bengal (19)' },
  { code: '97', name: 'Other Territory', label: 'Other Territory (97)' }
];

/**
 * Extract 2-digit GST State Code from a state string like "Delhi (07)" or from GSTIN prefix.
 */
export function extractStateCode(stateValue = '', gstin = '') {
  const val = String(stateValue || '').trim();
  if (val && val.toUpperCase() !== 'N/A') {
    const parenMatch = val.match(/\((\d{2})\)/);
    if (parenMatch) return parenMatch[1];

    const leadingMatch = val.match(/^(\d{2})\b/);
    if (leadingMatch) return leadingMatch[1];

    const byName = INDIAN_GST_STATES.find(
      (s) => s.name.toLowerCase() === val.toLowerCase() || s.label.toLowerCase() === val.toLowerCase()
    );
    if (byName) return byName.code;
  }

  const gstinTrimmed = String(gstin || '').trim();
  if (/^\d{2}[A-Z0-9]/i.test(gstinTrimmed)) {
    return gstinTrimmed.slice(0, 2);
  }

  return '';
}

/**
 * Resolve any state name, "State (Code)" value, or GSTIN into a canonical INDIAN_GST_STATES label.
 */
export function resolveStateOption(stateValue = '', gstin = '') {
  const val = String(stateValue || '').trim();
  if (val && val.toUpperCase() !== 'N/A') {
    const exactLabel = INDIAN_GST_STATES.find((s) => s.label.toLowerCase() === val.toLowerCase());
    if (exactLabel) return exactLabel.label;

    const parenMatch = val.match(/\((\d{2})\)/);
    if (parenMatch) {
      const byCode = INDIAN_GST_STATES.find((s) => s.code === parenMatch[1]);
      if (byCode) return byCode.label;
      return val;
    }

    const byName = INDIAN_GST_STATES.find((s) => s.name.toLowerCase() === val.toLowerCase());
    if (byName) return byName.label;
  }

  const codeFromGstin = extractStateCode('', gstin);
  if (codeFromGstin) {
    const byGstinCode = INDIAN_GST_STATES.find((s) => s.code === codeFromGstin);
    if (byGstinCode) return byGstinCode.label;
  }

  return val && val.toUpperCase() !== 'N/A' ? val : '';
}

/**
 * Strip GST State Code suffix like " (07)" to get plain State Name for Place of Supply.
 */
export function stripStateCode(stateValue = '') {
  const val = String(stateValue || '').trim();
  if (!val || val.toUpperCase() === 'N/A') return '';
  return val.replace(/\s*\(\d{2}\)\s*$/, '').trim();
}

/**
 * Determine GST supply type ('intra' | 'inter' | 'unknown') from seller & receiver state/GSTIN.
 */
export function detectGstSupplyType(sellerState, receiverState, sellerGstin = '', receiverGstin = '') {
  const sCode = extractStateCode(sellerState, sellerGstin);
  const bCode = extractStateCode(receiverState, receiverGstin);
  if (!sCode || !bCode) return 'unknown';
  return sCode === bCode ? 'intra' : 'inter';
}

const EMAIL_EXTRACT_REGEX = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const STRICT_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Extract an email address from legacy contact strings (e.g. "Name / user@domain.com").
 */
export function extractEmailOnly(value = '') {
  const match = String(value || '').match(EMAIL_EXTRACT_REGEX);
  return match ? match[0].trim() : '';
}

/**
 * Validate strict Email ID format.
 */
export function isValidEmail(value = '') {
  return STRICT_EMAIL_REGEX.test(String(value || '').trim());
}

/**
 * Validate that a GST No starts with the selected 2-digit State Code (if GST No is provided).
 */
export function validateGstinMatchesState(gstin = '', stateName = '') {
  const gst = String(gstin || '').trim().toUpperCase();
  if (!gst || gst === 'N/A' || gst === 'UNREGISTERED') {
    return { valid: true, error: '', expectedCode: '' };
  }

  const expectedCode = extractStateCode(stateName, '');
  if (expectedCode) {
    if (!gst.startsWith(expectedCode)) {
      return {
        valid: false,
        expectedCode,
        error: `GST No must start with state code ${expectedCode} (${stateName}).`
      };
    }
    return { valid: true, expectedCode, error: '' };
  }

  const prefix = gst.slice(0, 2);
  if (!/^\d{2}$/.test(prefix) || !INDIAN_GST_STATES.some((s) => s.code === prefix)) {
    return {
      valid: false,
      expectedCode: '',
      error: 'GST No must start with a valid 2-digit state code.'
    };
  }

  return { valid: true, expectedCode: prefix, error: '' };
}
