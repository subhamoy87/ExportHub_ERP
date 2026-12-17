/**
 * Entity Matching & Synchronization Utility
 * Links documents (Commercial Invoice, Packing List, Proforma Invoice, Purchase Order)
 * to master Seller and Customer records, ensuring all corresponding fields are
 * automatically populated when creating or editing/updating documents.
 */

/**
 * Finds a matching seller from the master sellersList.
 * Matches by exact name, code (e.g. SELL-0001), case-insensitively or via substring.
 */
export function findMatchingSeller(identifier, sellersList = []) {
  if (!identifier || !Array.isArray(sellersList) || sellersList.length === 0) return null;
  const rawId = typeof identifier === 'object' && identifier !== null ? (identifier.name || identifier.code || '') : identifier;
  const raw = rawId ? String(rawId).trim().toLowerCase() : '';
  if (!raw) return null;

  // 1. Exact name match (case-insensitive)
  let found = sellersList.find(s => s.name && s.name.trim().toLowerCase() === raw);
  if (found) return found;

  // 2. Exact code match (e.g. SELL-0001)
  found = sellersList.find(s => s.code && s.code.trim().toLowerCase() === raw);
  if (found) return found;

  // 3. Substring / contains match
  found = sellersList.find(s => {
    const sName = (s.name || '').trim().toLowerCase();
    const sCode = (s.code || '').trim().toLowerCase();
    return (sCode && (raw.includes(sCode) || sCode.includes(raw))) ||
           (sName && (raw.includes(sName) || sName.includes(raw)));
  });

  return found || null;
}

/**
 * Finds a matching customer from the master customersList.
 * Matches by name, code (e.g. CUST-0001), address content, or substring.
 */
export function findMatchingCustomer(identifier, address = '', customersList = []) {
  if (!Array.isArray(customersList) || customersList.length === 0) return null;

  const rawId = typeof identifier === 'object' && identifier !== null ? (identifier.name || identifier.code || '') : identifier;
  const raw = rawId ? String(rawId).trim().toLowerCase() : '';
  const rawAddr = address ? String(address).trim().toLowerCase() : '';

  if (raw) {
    // 1. Exact name match
    let found = customersList.find(c => c.name && c.name.trim().toLowerCase() === raw);
    if (found) return found;

    // 2. Exact code match (e.g. CUST-0001)
    found = customersList.find(c => c.code && c.code.trim().toLowerCase() === raw);
    if (found) return found;

    // 3. Substring match
    found = customersList.find(c => {
      const cName = (c.name || '').trim().toLowerCase();
      const cCode = (c.code || '').trim().toLowerCase();
      return (cCode && (raw.includes(cCode) || cCode.includes(raw))) ||
             (cName && (raw.includes(cName) || cName.includes(raw)));
    });
    if (found) return found;
  }

  // 4. Search address if it mentions customer code or name (e.g. "CUST-0001 - London, UK")
  if (rawAddr) {
    let found = customersList.find(c => c.code && rawAddr.includes(c.code.trim().toLowerCase()));
    if (found) return found;

    found = customersList.find(c => c.name && rawAddr.includes(c.name.trim().toLowerCase()));
    if (found) return found;
  }

  return null;
}

/**
 * Formats full customer address including city and country if not already in street address
 */
export function formatCustomerAddress(customer) {
  if (!customer) return '';
  if (typeof customer === 'string') return customer.trim();

  const baseAddr = (customer.address || '').trim();
  const addrLower = baseAddr.toLowerCase();

  const extraParts = [];
  const city = (customer.city || '').trim();
  const state = (customer.state || '').trim();
  const zip = (customer.zipCode || '').trim();
  const country = (customer.country || '').trim();

  if (city && !addrLower.includes(city.toLowerCase())) extraParts.push(city);
  if (state && !addrLower.includes(state.toLowerCase()) && state.toLowerCase() !== city.toLowerCase()) extraParts.push(state);
  if (zip && !addrLower.includes(zip.toLowerCase())) extraParts.push(zip);
  if (country && !addrLower.includes(country.toLowerCase())) extraParts.push(country);

  if (extraParts.length === 0) return baseAddr;
  if (!baseAddr) return extraParts.join(', ');
  return `${baseAddr}, ${extraParts.join(', ')}`;
}

/**
 * Formats bank details string from seller record
 */
export function formatSellerBankDetails(seller) {
  if (!seller) return '';
  const lines = [];
  if (seller.bankName) lines.push(`Bank Name: ${seller.bankName}`);
  if (seller.accountName || seller.name) lines.push(`Account Name: ${seller.accountName || seller.name}`);
  if (seller.accountNo) lines.push(`Account No: ${seller.accountNo}`);
  if (seller.ifscCode && seller.swiftCode) {
    lines.push(`IFSC Code: ${seller.ifscCode}`);
    lines.push(`SWIFT Code: ${seller.swiftCode}`);
  } else if (seller.swiftCode) {
    lines.push(`SWIFT Code: ${seller.swiftCode}`);
  } else if (seller.ifscCode) {
    lines.push(`IFSC/SWIFT: ${seller.ifscCode}`);
  }
  if (seller.branchName) lines.push(`Branch: ${seller.branchName}`);
  if (seller.bankAddress) {
    lines.push(`Address: ${seller.bankAddress}`);
  } else if (seller.bankName) {
    lines.push(`Address: ${seller.bankName} Ltd`);
  }
  return lines.join('\n');
}

/**
 * Resolves Seller fields for Commercial Invoice
 */
export function getCommercialInvoiceSellerFields(matchedSeller, existing = {}) {
  const sellerName = matchedSeller?.name || existing.ci_s_name || existing.s_name || existing.sellerName || '';

  if (!matchedSeller) {
    return {
      ci_s_name: sellerName,
      ci_s_contact: existing.ci_s_contact || existing.s_contact || '',
      ci_s_email: existing.ci_s_email || existing.s_email || '',
      ci_s_mobile: existing.ci_s_mobile || existing.s_mobile || '',
      ci_s_address: existing.ci_s_address || existing.s_address || '',
      ci_s_gstin: existing.ci_s_gstin || existing.s_gstin || '',
      ci_s_iec: existing.ci_s_iec || existing.s_iec || '',
      ci_s_rex: existing.ci_s_rex || existing.s_rex || '',
      ci_s_ad_code: existing.ci_s_ad_code || existing.s_ad_code || '',
      ci_lut: existing.ci_lut || existing.lutArn || '',
      ci_s_ifsc: existing.ci_s_ifsc || existing.ci_ifsc || existing.ifscCode || existing.ifsc || '',
      ci_s_swift: existing.ci_s_swift || existing.ci_swift || existing.swiftCode || existing.swift || '',
      signature: existing.signature || ''
    };
  }

  return {
    ci_s_name: matchedSeller.name,
    ci_s_contact: matchedSeller.contactPerson || existing.ci_s_contact || existing.s_contact || '',
    ci_s_email: matchedSeller.email || existing.ci_s_email || existing.s_email || '',
    ci_s_mobile: matchedSeller.mobile || existing.ci_s_mobile || existing.s_mobile || '',
    ci_s_address: matchedSeller.address || existing.ci_s_address || existing.s_address || '',
    ci_s_gstin: matchedSeller.gstin || existing.ci_s_gstin || existing.s_gstin || '',
    ci_s_iec: matchedSeller.iec || existing.ci_s_iec || existing.s_iec || '',
    ci_s_rex: matchedSeller.rexCode || matchedSeller.rex || existing.ci_s_rex || existing.s_rex || '',
    ci_s_ad_code: matchedSeller.adCode || matchedSeller.ad_code || existing.ci_s_ad_code || existing.s_ad_code || '',
    ci_lut: matchedSeller.lutArn || matchedSeller.lut || existing.ci_lut || existing.lutArn || '',
    ci_s_ifsc: matchedSeller.ifscCode || matchedSeller.ifsc || existing.ci_s_ifsc || existing.ci_ifsc || existing.ifscCode || existing.ifsc || '',
    ci_s_swift: matchedSeller.swiftCode || matchedSeller.swift || existing.ci_s_swift || existing.ci_swift || existing.swiftCode || existing.swift || '',
    signature: matchedSeller.signature || existing.signature || ''
  };
}

/**
 * Resolves Customer fields for Commercial Invoice
 */
export function getCommercialInvoiceCustomerFields(matchedCustomer, existing = {}) {
  const custName = matchedCustomer?.name || existing.ci_b_name || existing.b_name || existing.buyerName || '';

  if (!matchedCustomer) {
    return {
      ci_b_name: custName,
      ci_b_contact: existing.ci_b_contact || existing.b_contact || '',
      ci_b_email: existing.ci_b_email || existing.b_email || '',
      ci_b_mobile: existing.ci_b_mobile || existing.b_mobile || '',
      ci_b_address: existing.ci_b_address || existing.b_address || '',
      ci_port_discharge: existing.ci_port_discharge || '',
      ci_final_dest: existing.ci_final_dest || ''
    };
  }

  return {
    ci_b_name: matchedCustomer.name,
    ci_b_contact: matchedCustomer.contactPerson || existing.ci_b_contact || existing.b_contact || '',
    ci_b_email: matchedCustomer.email || existing.ci_b_email || existing.b_email || '',
    ci_b_mobile: matchedCustomer.mobile || existing.ci_b_mobile || existing.b_mobile || '',
    ci_b_address: formatCustomerAddress(matchedCustomer) || existing.ci_b_address || existing.b_address || '',
    ci_port_discharge: matchedCustomer.portDischarge || existing.ci_port_discharge || '',
    ci_final_dest: matchedCustomer.finalDestination || existing.ci_final_dest || ''
  };
}

/**
 * Resolves Seller fields for Packing List
 */
export function getPackingListSellerFields(matchedSeller, existing = {}) {
  const sellerName = matchedSeller?.name || existing.pl_s_name || existing.s_name || existing.sellerName || '';

  if (!matchedSeller) {
    return {
      pl_s_name: sellerName,
      pl_s_contact: existing.pl_s_contact || existing.s_contact || '',
      pl_s_email: existing.pl_s_email || existing.s_email || '',
      pl_s_mobile: existing.pl_s_mobile || existing.s_mobile || '',
      pl_s_address: existing.pl_s_address || existing.s_address || '',
      pl_s_gstin: existing.pl_s_gstin || existing.s_gstin || '',
      pl_s_iec: existing.pl_s_iec || existing.s_iec || '',
      pl_s_rex: existing.pl_s_rex || existing.s_rex || '',
      pl_s_ad_code: existing.pl_s_ad_code || existing.s_ad_code || '',
      pl_lut: existing.pl_lut || existing.lutArn || '',
      pl_s_ifsc: existing.pl_s_ifsc || existing.pl_ifsc || existing.ifscCode || existing.ifsc || '',
      pl_s_swift: existing.pl_s_swift || existing.pl_swift || existing.swiftCode || existing.swift || '',
      signature: existing.signature || ''
    };
  }

  return {
    pl_s_name: matchedSeller.name,
    pl_s_contact: matchedSeller.contactPerson || existing.pl_s_contact || existing.s_contact || '',
    pl_s_email: matchedSeller.email || existing.pl_s_email || existing.s_email || '',
    pl_s_mobile: matchedSeller.mobile || existing.pl_s_mobile || existing.s_mobile || '',
    pl_s_address: matchedSeller.address || existing.pl_s_address || existing.s_address || '',
    pl_s_gstin: matchedSeller.gstin || existing.pl_s_gstin || existing.s_gstin || '',
    pl_s_iec: matchedSeller.iec || existing.pl_s_iec || existing.s_iec || '',
    pl_s_rex: matchedSeller.rexCode || matchedSeller.rex || existing.pl_s_rex || existing.s_rex || '',
    pl_s_ad_code: matchedSeller.adCode || matchedSeller.ad_code || existing.pl_s_ad_code || existing.s_ad_code || '',
    pl_lut: matchedSeller.lutArn || matchedSeller.lut || existing.pl_lut || existing.lutArn || '',
    pl_s_ifsc: matchedSeller.ifscCode || matchedSeller.ifsc || existing.pl_s_ifsc || existing.pl_ifsc || existing.ifscCode || existing.ifsc || '',
    pl_s_swift: matchedSeller.swiftCode || matchedSeller.swift || existing.pl_s_swift || existing.pl_swift || existing.swiftCode || existing.swift || '',
    signature: matchedSeller.signature || existing.signature || ''
  };
}

/**
 * Resolves Customer fields for Packing List
 */
export function getPackingListCustomerFields(matchedCustomer, existing = {}) {
  const custName = matchedCustomer?.name || existing.pl_b_name || existing.b_name || existing.buyerName || '';

  if (!matchedCustomer) {
    return {
      pl_b_name: custName,
      pl_b_contact: existing.pl_b_contact || existing.b_contact || '',
      pl_b_email: existing.pl_b_email || existing.b_email || '',
      pl_b_mobile: existing.pl_b_mobile || existing.b_mobile || '',
      pl_b_address: existing.pl_b_address || existing.b_address || '',
      pl_port_discharge: existing.pl_port_discharge || '',
      pl_final_dest: existing.pl_final_dest || ''
    };
  }

  return {
    pl_b_name: matchedCustomer.name,
    pl_b_contact: matchedCustomer.contactPerson || existing.pl_b_contact || existing.b_contact || '',
    pl_b_email: matchedCustomer.email || existing.pl_b_email || existing.b_email || '',
    pl_b_mobile: matchedCustomer.mobile || existing.pl_b_mobile || existing.b_mobile || '',
    pl_b_address: formatCustomerAddress(matchedCustomer) || existing.pl_b_address || existing.b_address || '',
    pl_port_discharge: matchedCustomer.portDischarge || existing.pl_port_discharge || '',
    pl_final_dest: matchedCustomer.finalDestination || existing.pl_final_dest || ''
  };
}

/**
 * Resolves Seller fields for Proforma Invoice
 */
export function getProformaSellerFields(matchedSeller, existing = {}) {
  const sellerName = matchedSeller?.name || existing.s_name || existing.ci_s_name || existing.pl_s_name || existing.po_v_name || existing.sellerName || '';

  if (!matchedSeller) {
    return {
      s_name: sellerName,
      s_contact: existing.s_contact || existing.ci_s_contact || existing.pl_s_contact || '',
      s_email: existing.s_email || existing.ci_s_email || existing.pl_s_email || '',
      s_mobile: existing.s_mobile || existing.ci_s_mobile || existing.pl_s_mobile || '',
      s_address: existing.s_address || existing.ci_s_address || existing.pl_s_address || '',
      bank_details: existing.bank_details || '',
      signature: existing.signature || ''
    };
  }

  return {
    s_name: matchedSeller.name,
    s_contact: matchedSeller.contactPerson || existing.s_contact || existing.ci_s_contact || '',
    s_email: matchedSeller.email || existing.s_email || existing.ci_s_email || '',
    s_mobile: matchedSeller.mobile || existing.s_mobile || existing.ci_s_mobile || '',
    s_address: matchedSeller.address || existing.s_address || existing.ci_s_address || '',
    bank_details: formatSellerBankDetails(matchedSeller) || existing.bank_details || '',
    signature: matchedSeller.signature || existing.signature || ''
  };
}

/**
 * Resolves Customer fields for Proforma Invoice
 */
export function getProformaCustomerFields(matchedCustomer, existing = {}) {
  const custName = matchedCustomer?.name || existing.b_name || existing.ci_b_name || existing.pl_b_name || existing.buyerName || '';

  if (!matchedCustomer) {
    return {
      b_name: custName,
      b_contact: existing.b_contact || existing.ci_b_contact || existing.pl_b_contact || '',
      b_email: existing.b_email || existing.ci_b_email || existing.pl_b_email || '',
      b_mobile: existing.b_mobile || existing.ci_b_mobile || existing.pl_b_mobile || '',
      b_address: existing.b_address || existing.ci_b_address || existing.pl_b_address || '',
      port_discharge: existing.port_discharge || existing.ci_port_discharge || existing.pl_port_discharge || ''
    };
  }

  return {
    b_name: matchedCustomer.name,
    b_contact: matchedCustomer.contactPerson || existing.b_contact || existing.ci_b_contact || '',
    b_email: matchedCustomer.email || existing.b_email || existing.ci_b_email || '',
    b_mobile: matchedCustomer.mobile || existing.ci_b_mobile || existing.ci_b_mobile || '',
    b_address: formatCustomerAddress(matchedCustomer) || existing.b_address || existing.ci_b_address || '',
    port_discharge: matchedCustomer.portDischarge || existing.port_discharge || existing.ci_port_discharge || ''
  };
}

/**
 * Resolves Vendor (Seller) fields for Purchase Order
 */
export function getPurchaseOrderVendorFields(matchedSeller, existing = {}) {
  const vendorName = matchedSeller?.name || existing.po_v_name || existing.s_name || existing.vendorName || existing.sellerName || '';

  if (!matchedSeller) {
    return {
      po_v_name: vendorName,
      po_v_contact: existing.po_v_contact || existing.s_contact || '',
      po_v_email: existing.po_v_email || existing.s_email || '',
      po_v_mobile: existing.po_v_mobile || existing.s_mobile || '',
      po_v_address: existing.po_v_address || existing.s_address || '',
      signature: existing.signature || '',
      cust_stamp: existing.cust_stamp || ''
    };
  }

  return {
    po_v_name: matchedSeller.name,
    po_v_contact: matchedSeller.contactPerson || existing.po_v_contact || existing.s_contact || '',
    po_v_email: matchedSeller.email || existing.po_v_email || existing.s_email || '',
    po_v_mobile: matchedSeller.mobile || existing.po_v_mobile || existing.s_mobile || '',
    po_v_address: matchedSeller.address || existing.po_v_address || existing.s_address || '',
    signature: matchedSeller.signature || existing.signature || '',
    cust_stamp: matchedSeller.stamp || existing.cust_stamp || ''
  };
}

/**
 * Resolves Buyer (Customer) fields for Purchase Order
 */
export function getPurchaseOrderCustomerFields(matchedCustomer, existing = {}) {
  const custName = matchedCustomer?.name || existing.po_c_name || existing.b_name || existing.buyerName || '';

  if (!matchedCustomer) {
    return {
      po_c_name: custName,
      po_c_contact: existing.po_c_contact || existing.b_contact || '',
      po_c_email: existing.po_c_email || existing.b_email || '',
      po_c_mobile: existing.po_c_mobile || existing.b_mobile || '',
      po_c_address: existing.po_c_address || existing.b_address || ''
    };
  }

  return {
    po_c_name: matchedCustomer.name,
    po_c_contact: matchedCustomer.contactPerson || existing.po_c_contact || existing.b_contact || '',
    po_c_email: matchedCustomer.email || existing.po_c_email || existing.b_email || '',
    po_c_mobile: matchedCustomer.mobile || existing.po_c_mobile || existing.b_mobile || '',
    po_c_address: formatCustomerAddress(matchedCustomer) || existing.po_c_address || existing.b_address || ''
  };
}
