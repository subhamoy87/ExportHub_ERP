import React, { useState, useEffect, useRef } from 'react';
import { Save, X, Plus, Trash2, Calendar, FileText, Upload } from 'lucide-react';
import { compressImageFile, compressBase64Image } from '../utils/imageCompressor';
import { findMatchingSeller, findMatchingCustomer } from '../utils/entityMatcher';
import {
  INDIAN_GST_STATES,
  resolveStateOption,
  stripStateCode,
  detectGstSupplyType,
  extractEmailOnly,
  isValidEmail,
  validateGstinMatchesState
} from '../utils/indianStates';
import { generateNextLocalInvoiceNumber } from '../utils/invoiceNumberGenerator';

export default function LocalInvoiceForm({ sellersList = [], customersList = [], documentsList, initialData, onSave, onCancel }) {
  const [exporter, setExporter] = useState('');

  // State variables for form fields
  const [sName, setSName] = useState('');
  const [sAddress, setSAddress] = useState('');
  const [sGstin, setSGstin] = useState('');
  const [sPan, setSPan] = useState('');
  const [sStateName, setSStateName] = useState('');
  const [sContact, setSContact] = useState('');
  const [bankDetails, setBankDetails] = useState('');

  const [invNumber, setInvNumber] = useState('');
  const [invDate, setInvDate] = useState('');
  const [ewayBill, setEwayBill] = useState('');
  const [transportMode, setTransportMode] = useState('');
  const [vehicleNo, setVehicleNo] = useState('');
  const [placeSupply, setPlaceSupply] = useState('');

  const [bName, setBName] = useState('');
  const [bAddress, setBAddress] = useState('');
  const [bGstin, setBGstin] = useState('');
  const [bStateName, setBStateName] = useState('');

  const [sameAsBilledTo, setSameAsBilledTo] = useState(true);
  const [shipName, setShipName] = useState('');
  const [shipAddress, setShipAddress] = useState('');
  const [shipGstin, setShipGstin] = useState('');
  const [shipStateName, setShipStateName] = useState('');

  const [products, setProducts] = useState([
    { desc: '', hsn: 'N/A', qty: 1, unit: 'PCS', rate: 0 }
  ]);

  const [cgstRate, setCgstRate] = useState(9);
  const [sgstRate, setSgstRate] = useState(9);
  const [igstRate, setIgstRate] = useState(0);

  const [declaration, setDeclaration] = useState('We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.');
  const [signature, setSignature] = useState('');

  const supplyType = detectGstSupplyType(sStateName, bStateName, sGstin, bGstin);
  const taxRatesRef = useRef({ cgst: cgstRate, sgst: sgstRate, igst: igstRate });
  const hasInitializedNewInvRef = useRef(false);

  useEffect(() => {
    taxRatesRef.current = { cgst: cgstRate, sgst: sgstRate, igst: igstRate };
  }, [cgstRate, sgstRate, igstRate]);

  // Auto-sync CGST/SGST vs IGST whenever From or Bill To state code resolves
  useEffect(() => {
    if (supplyType === 'inter') {
      const { cgst, sgst, igst } = taxRatesRef.current;
      const combinedRate = (Number(cgst) || 0) + (Number(sgst) || 0);
      const nextIgst = Number(igst) > 0
        ? Number(igst)
        : (combinedRate > 0 ? Number(combinedRate.toFixed(2)) : 18);
      setCgstRate(0);
      setSgstRate(0);
      setIgstRate(nextIgst);
    } else if (supplyType === 'intra') {
      const { cgst, sgst, igst } = taxRatesRef.current;
      const currentIgst = Number(igst) || 0;
      if ((Number(cgst) || 0) === 0 && (Number(sgst) || 0) === 0) {
        const half = currentIgst > 0 ? Number((currentIgst / 2).toFixed(2)) : 9;
        setCgstRate(half);
        setSgstRate(half);
      }
      setIgstRate(0);
    }
  }, [supplyType]);

  // Keep helper for direct synchronous state-change handlers too
  const applySupplyTypeTax = (nextSellerState, nextReceiverState, nextSellerGstin = sGstin, nextReceiverGstin = bGstin) => {
    const nextSupply = detectGstSupplyType(nextSellerState, nextReceiverState, nextSellerGstin, nextReceiverGstin);
    if (nextSupply === 'inter') {
      const combinedRate = (Number(cgstRate) || 0) + (Number(sgstRate) || 0);
      const nextIgst = Number(igstRate) > 0
        ? Number(igstRate)
        : (combinedRate > 0 ? Number(combinedRate.toFixed(2)) : 18);
      setCgstRate(0);
      setSgstRate(0);
      setIgstRate(nextIgst);
    } else if (nextSupply === 'intra') {
      const currentIgst = Number(igstRate) || 0;
      if ((Number(cgstRate) || 0) === 0 && (Number(sgstRate) || 0) === 0) {
        const half = currentIgst > 0 ? Number((currentIgst / 2).toFixed(2)) : 9;
        setCgstRate(half);
        setSgstRate(half);
      }
      setIgstRate(0);
    }
  };

  // Handle auto-fill when Exporter changes
  const handleSellerChange = (code) => {
    const selected = sellersList.find(s => s.code === code);
    if (selected) {
      const nextGstin = selected.gstin || '';
      const resolvedState = resolveStateOption(selected.stateCodeName || selected.state || '', nextGstin);
      setSName(selected.name);
      setSAddress(selected.address || '');
      setSGstin(nextGstin);
      setSPan(selected.pan || 'N/A');
      setSStateName(resolvedState);
      setSContact(extractEmailOnly(selected.email || selected.contact || ''));
      setBankDetails(`${selected.bankName || ''} | A/c No: ${selected.accountNo || ''} | IFSC: ${selected.ifscCode || ''}${selected.swiftCode ? ` | SWIFT: ${selected.swiftCode}` : ''} | Branch: ${selected.branchName || ''}`);
      setSignature(selected.signature || '');
      applySupplyTypeTax(resolvedState, bStateName, nextGstin, bGstin);
    }
  };

  useEffect(() => {
    if (!initialData && sellersList.length > 0) {
      const defaultSeller = sellersList[0];
      const nextGstin = defaultSeller.gstin || '';
      const resolvedState = resolveStateOption(defaultSeller.stateCodeName || defaultSeller.state || '', nextGstin);
      setExporter(defaultSeller.code);
      setSName(defaultSeller.name);
      setSAddress(defaultSeller.address || '');
      setSGstin(nextGstin);
      setSPan(defaultSeller.pan || 'N/A');
      setSStateName(resolvedState);
      setSContact(extractEmailOnly(defaultSeller.email || defaultSeller.contact || ''));
      setBankDetails(`${defaultSeller.bankName || ''} | A/c No: ${defaultSeller.accountNo || ''} | IFSC: ${defaultSeller.ifscCode || ''}${defaultSeller.swiftCode ? ` | SWIFT: ${defaultSeller.swiftCode}` : ''} | Branch: ${defaultSeller.branchName || ''}`);
      if (defaultSeller.signature) {
        setSignature(defaultSeller.signature);
      }
    }
  }, [initialData, sellersList]);

  // Update customer details when customer is selected
  const handleCustomerChange = (name) => {
    const selected = customersList.find(c => c.name === name);
    if (selected) {
      const nextGstin = selected.vatGstin || '';
      const resolvedState = resolveStateOption(selected.stateCodeName || selected.state || '', nextGstin);
      setBName(selected.name);
      setBAddress(selected.address || '');
      setBGstin(nextGstin);
      setBStateName(resolvedState);
      applySupplyTypeTax(sStateName, resolvedState, sGstin, nextGstin);
    }
  };

  // Set initial data for editing
  useEffect(() => {
    if (initialData) {
      if (initialData.exporterType) setExporter(initialData.exporterType);
      setSName(initialData.s_name || '');
      setSAddress(initialData.s_address || '');
      setSGstin(initialData.s_gstin || '');
      setSPan(initialData.s_pan || '');
      setSStateName(resolveStateOption(initialData.s_state_name || '', initialData.s_gstin || ''));
      setSContact(extractEmailOnly(initialData.s_contact || ''));
      setBankDetails(initialData.bank_details || '');

      setInvNumber(initialData.inv_number || '');
      setInvDate(initialData.inv_date || '');
      setEwayBill(initialData.eway_bill && String(initialData.eway_bill).trim().toUpperCase() !== 'N/A' ? initialData.eway_bill : '');
      const initMode = initialData.transport_mode !== undefined
        ? (initialData.transport_mode && String(initialData.transport_mode).trim().toUpperCase() !== 'N/A' ? initialData.transport_mode : '')
        : (initialData.transport && String(initialData.transport).trim().toUpperCase() !== 'N/A' ? initialData.transport : '');
      const initVehicle = initialData.vehicle_no && String(initialData.vehicle_no).trim().toUpperCase() !== 'N/A' ? initialData.vehicle_no : '';
      setTransportMode(initMode);
      setVehicleNo(initVehicle);
      setPlaceSupply(stripStateCode(resolveStateOption(
        (initialData.place_supply && initialData.place_supply !== 'N/A' ? initialData.place_supply : '') || initialData.b_state_name || '',
        initialData.b_gstin || ''
      )));

      setBName(initialData.b_name || '');
      setBAddress(initialData.b_address || '');
      setBGstin(initialData.b_gstin || '');
      setBStateName(resolveStateOption(initialData.b_state_name || '', initialData.b_gstin || ''));

      const initShipName = initialData.ship_name || '';
      const initShipAddr = initialData.ship_address || '';
      const initShipGstin = initialData.ship_gstin || '';
      const initShipState = resolveStateOption(initialData.ship_state_name || '', initialData.ship_gstin || '');
      const hasSeparateShipTo = initialData.same_as_billed_to === false ||
        (Boolean(initShipName && initShipName !== (initialData.b_name || '')) ||
          Boolean(initShipAddr && initShipAddr !== (initialData.b_address || '')));
      setSameAsBilledTo(!hasSeparateShipTo);
      setShipName(initShipName || initialData.b_name || '');
      setShipAddress(initShipAddr || initialData.b_address || '');
      setShipGstin(initShipGstin || initialData.b_gstin || '');
      setShipStateName(initShipState || resolveStateOption(initialData.b_state_name || '', initialData.b_gstin || ''));

      if (initialData.products) setProducts(initialData.products);

      setCgstRate(initialData.cgst_rate !== undefined ? initialData.cgst_rate : 9);
      setSgstRate(initialData.sgst_rate !== undefined ? initialData.sgst_rate : 9);
      setIgstRate(initialData.igst_rate !== undefined ? initialData.igst_rate : 0);

      setDeclaration(initialData.declaration !== undefined ? initialData.declaration : 'We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.');
      setSignature(initialData.signature || '');

      // Sync with master tables if matching records exist
      const rawSeller = initialData.s_name || initialData.exporterType || '';
      const matchedSeller = findMatchingSeller(rawSeller, sellersList);
      if (matchedSeller) {
        setExporter(matchedSeller.code);
        setSName(matchedSeller.name);
        setSAddress(matchedSeller.address || initialData.s_address || '');
        setSGstin(matchedSeller.gstin || initialData.s_gstin || '');
        setSPan(matchedSeller.pan || initialData.s_pan || 'N/A');
        setSStateName(resolveStateOption(
          matchedSeller.stateCodeName || matchedSeller.state || initialData.s_state_name || '',
          matchedSeller.gstin || initialData.s_gstin || ''
        ));
        setSContact(extractEmailOnly(matchedSeller.email || initialData.s_contact || ''));
        setBankDetails(`${matchedSeller.bankName || ''} | A/c No: ${matchedSeller.accountNo || ''} | IFSC: ${matchedSeller.ifscCode || ''}${matchedSeller.swiftCode ? ` | SWIFT: ${matchedSeller.swiftCode}` : ''} | Branch: ${matchedSeller.branchName || ''}`);
        if (!initialData.signature && matchedSeller.signature) setSignature(matchedSeller.signature);
      }

      const rawCustomer = initialData.b_name || '';
      const matchedCustomer = findMatchingCustomer(rawCustomer, initialData.b_address || '', customersList);
      if (matchedCustomer) {
        setBName(matchedCustomer.name);
        setBAddress(matchedCustomer.address || initialData.b_address || '');
        setBGstin(matchedCustomer.vatGstin || initialData.b_gstin || '');
        setBStateName(resolveStateOption(
          matchedCustomer.stateCodeName || matchedCustomer.state || initialData.b_state_name || '',
          matchedCustomer.vatGstin || initialData.b_gstin || ''
        ));
      }
    } else if (!hasInitializedNewInvRef.current) {
      hasInitializedNewInvRef.current = true;
      setInvNumber(generateNextLocalInvoiceNumber(documentsList, new Date()));
      setInvDate(new Date().toISOString().split('T')[0]);
    }
  }, [initialData, sellersList, customersList, documentsList]);

  // Keep Shipped To synced when "Same as Billed To" is enabled
  useEffect(() => {
    if (sameAsBilledTo) {
      setShipName(bName);
      setShipAddress(bAddress);
      setShipGstin(bGstin);
      setShipStateName(bStateName);
    }
  }, [sameAsBilledTo, bName, bAddress, bGstin, bStateName]);

  // Auto-populate Place of Supply (state name only, without state code) from selected Bill To State
  useEffect(() => {
    setPlaceSupply(stripStateCode(bStateName));
  }, [bStateName]);

  // Handle signature upload
  const handleSignatureUpload = async (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        alert('File size too large. Please select an image under 10MB.');
        return;
      }
      try {
        const compressed = await compressImageFile(file, { maxWidth: 600, maxHeight: 300, quality: 0.75 });
        setSignature(compressed);
      } catch (err) {
        console.warn('Signature compression failed, using standard reader:', err);
        const reader = new FileReader();
        reader.onloadend = () => {
          setSignature(reader.result);
        };
        reader.readAsDataURL(file);
      }
    }
  };

  // Grid products actions
  const handleAddProduct = () => {
    setProducts([...products, { desc: '', hsn: 'N/A', qty: 1, unit: 'PCS', rate: 0 }]);
  };

  const handleProductChange = (index, field, val) => {
    const updated = products.map((p, idx) => {
      if (idx === index) {
        let parsedVal = val;
        if (field === 'qty') parsedVal = parseInt(val) || 0;
        if (field === 'rate') parsedVal = parseFloat(val) || 0;
        return { ...p, [field]: parsedVal };
      }
      return p;
    });
    setProducts(updated);
  };

  const handleRemoveProduct = (index) => {
    if (products.length === 1) return;
    setProducts(products.filter((_, idx) => idx !== index));
  };

  // Calculations
  const getSubtotal = () => {
    return products.reduce((sum, p) => sum + ((p.qty || 0) * (p.rate || 0)), 0);
  };

  const subtotal = getSubtotal();
  const effectiveCgstRate = supplyType === 'inter' ? 0 : cgstRate;
  const effectiveSgstRate = supplyType === 'inter' ? 0 : sgstRate;
  const effectiveIgstRate = supplyType === 'intra' ? 0 : igstRate;
  const cgstAmount = subtotal * (effectiveCgstRate / 100);
  const sgstAmount = subtotal * (effectiveSgstRate / 100);
  const igstAmount = subtotal * (effectiveIgstRate / 100);
  const grandTotal = subtotal + cgstAmount + sgstAmount + igstAmount;
  const isEwayBillRequired = grandTotal > 50000;
  const trimmedEwayBill = String(ewayBill || '').trim();
  const isEwayBillValid = !isEwayBillRequired || Boolean(trimmedEwayBill && trimmedEwayBill.toUpperCase() !== 'N/A');
  const isEmailValid = !sContact.trim() || isValidEmail(sContact);
  const billGstinCheck = validateGstinMatchesState(bGstin, bStateName);
  const shipGstinCheck = sameAsBilledTo
    ? { valid: true, error: '', expectedCode: '' }
    : validateGstinMatchesState(shipGstin, shipStateName);

  // Handle submit form
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!invNumber) { alert('Invoice Number is required.'); return; }
    if (!invDate) { alert('Invoice Date is required.'); return; }
    if (!isEwayBillValid) {
      alert('E-Way Bill No is mandatory when Total Invoice value exceeds ₹50,000.');
      return;
    }
    if (sContact.trim() && !isValidEmail(sContact)) {
      alert('Please enter a valid Email Id for the Seller (e.g. accounts@company.com).');
      return;
    }
    if (!bName) { alert('Receiver (Billed To) Name is required.'); return; }
    if (!bAddress) { alert('Receiver (Billed To) Address is required.'); return; }
    if (!billGstinCheck.valid) {
      alert(`Receiver (Billed To): ${billGstinCheck.error}`);
      return;
    }
    if (!sameAsBilledTo) {
      if (!shipName) { alert('Consignee (Shipped To) Name is required.'); return; }
      if (!shipAddress) { alert('Consignee (Shipped To) Address is required.'); return; }
      if (!shipGstinCheck.valid) {
        alert(`Consignee (Shipped To): ${shipGstinCheck.error}`);
        return;
      }
    }

    let finalSignature = signature;
    if (finalSignature && finalSignature.length > 40000) {
      try {
        finalSignature = await compressBase64Image(finalSignature, { maxWidth: 600, maxHeight: 300, quality: 0.75 });
      } catch (err) {
        console.warn('Signature compression in handleSubmit failed:', err);
      }
    }

    const cleanTransportMode = String(transportMode || '').trim();
    const cleanVehicleNo = String(vehicleNo || '').trim().toUpperCase();
    const transportParts = [];
    if (cleanTransportMode && cleanTransportMode.toUpperCase() !== 'N/A') {
      transportParts.push(`Transport Mode: ${cleanTransportMode}`);
    }
    if (cleanVehicleNo && cleanVehicleNo.toUpperCase() !== 'N/A') {
      transportParts.push(`Vehicle No: ${cleanVehicleNo}`);
    }
    const combinedTransport = transportParts.length > 0 ? transportParts.join('     ') : 'N/A';

    const formData = {
      docType: 'local',
      exporterType: exporter,
      s_name: sName,
      s_address: sAddress,
      s_gstin: sGstin,
      s_pan: sPan,
      s_state_name: sStateName || 'N/A',
      s_contact: sContact.trim(),
      bank_details: bankDetails,

      inv_number: invNumber,
      inv_date: invDate,
      eway_bill: trimmedEwayBill && trimmedEwayBill.toUpperCase() !== 'N/A' ? trimmedEwayBill : 'N/A',
      transport_mode: cleanTransportMode,
      vehicle_no: cleanVehicleNo,
      transport: combinedTransport,
      place_supply: placeSupply || stripStateCode(bStateName) || 'N/A',

      b_name: bName,
      b_address: bAddress,
      b_gstin: bGstin,
      b_state_name: bStateName || 'N/A',

      same_as_billed_to: sameAsBilledTo,
      ship_name: sameAsBilledTo ? bName : shipName,
      ship_address: sameAsBilledTo ? bAddress : shipAddress,
      ship_gstin: sameAsBilledTo ? bGstin : shipGstin,
      ship_state_name: (sameAsBilledTo ? bStateName : shipStateName) || 'N/A',

      products,
      cgst_rate: effectiveCgstRate,
      sgst_rate: effectiveSgstRate,
      igst_rate: effectiveIgstRate,
      subtotal,
      cgst_amount: cgstAmount,
      sgst_amount: sgstAmount,
      igst_amount: igstAmount,
      grandTotal,

      declaration,
      signature: finalSignature,
      status: initialData?.status || 'Draft',
      date: invDate
    };

    onSave(formData);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden max-w-5xl mx-auto animate-fade-in pb-8">
      {/* Form Header */}
      <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 bg-emerald-50 text-emerald-700 rounded-lg flex items-center justify-center">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800">
              {initialData ? 'Edit Local Invoice (Tax Invoice)' : 'Create Local Invoice (Tax Invoice)'}
            </h2>
            <p className="text-xs text-slate-400">Domestic supply invoices complying with GST rules</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 text-xs font-semibold text-slate-500 hover:text-slate-700 bg-white border border-slate-200 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" /> Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" /> Save Invoice
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">

        {/* Section 1: Seller Details */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Seller Details</h3>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 font-bold uppercase">Select Exporter:</span>
              <select
                value={exporter}
                onChange={(e) => {
                  setExporter(e.target.value);
                  handleSellerChange(e.target.value);
                }}
                className="p-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600"
              >
                {exporter && !sellersList.some(s => s.code === exporter) && (
                  <option value={exporter}>{sName || exporter}</option>
                )}
                {sellersList.map(s => (
                  <option key={s.code} value={s.code}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Company Name</label>
              <input
                type="text"
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">GSTIN</label>
              <input
                type="text"
                value={sGstin}
                onChange={(e) => {
                  const val = e.target.value;
                  setSGstin(val);
                  const matched = INDIAN_GST_STATES.find(st => st.code === val.trim().slice(0, 2));
                  if (matched) {
                    setSStateName(matched.label);
                    applySupplyTypeTax(matched.label, bStateName, val, bGstin);
                  }
                }}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Address</label>
              <input
                type="text"
                value={sAddress}
                onChange={(e) => setSAddress(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">PAN</label>
              <input
                type="text"
                value={sPan}
                onChange={(e) => setSPan(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">State Name (Code)</label>
              <select
                value={sStateName}
                onChange={(e) => {
                  const nextState = e.target.value;
                  setSStateName(nextState);
                  applySupplyTypeTax(nextState, bStateName, sGstin, bGstin);
                }}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              >
                <option value="">-- Select State (Code) --</option>
                {sStateName && !INDIAN_GST_STATES.some(st => st.label === sStateName) && (
                  <option value={sStateName}>{sStateName}</option>
                )}
                {INDIAN_GST_STATES.map(st => (
                  <option key={st.code} value={st.label}>{st.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email Id</label>
              <input
                type="email"
                inputMode="email"
                placeholder="e.g. accounts@company.com"
                value={sContact}
                onChange={(e) => setSContact(e.target.value.replace(/\s+/g, ''))}
                pattern="[^\s@]+@[^\s@]+\.[^\s@]+"
                className={`w-full p-2.5 bg-white border rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 transition-shadow ${isEmailValid
                  ? 'border-slate-200 focus:ring-emerald-600 focus:border-emerald-600'
                  : 'border-rose-400 focus:ring-rose-500 focus:border-rose-500'
                  }`}
              />
              {!isEmailValid && (
                <p className="text-[11px] text-rose-600 font-medium mt-1">Enter a valid Email Id only.</p>
              )}
            </div>
          </div>
        </div>

        {/* Section 2: Invoice & Transport Details */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Invoice Details</h3>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Invoice Number *</label>
                <input
                  type="text"
                  required
                  value={invNumber}
                  onChange={(e) => setInvNumber(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Invoice Date *</label>
                <div className="relative">
                  <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                  <input
                    type="date"
                    required
                    value={invDate}
                    onChange={(e) => setInvDate(e.target.value)}
                    className="w-full pl-9 pr-2.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  E-Way Bill No {isEwayBillRequired && <span className="text-rose-600">*</span>}
                </label>
                <input
                  type="text"
                  required={isEwayBillRequired}
                  placeholder={isEwayBillRequired ? 'Required (> ₹50,000)' : 'Optional (e.g. 123456789012)'}
                  value={ewayBill}
                  onChange={(e) => setEwayBill(e.target.value)}
                  className={`w-full p-2.5 bg-white border rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 transition-shadow ${isEwayBillValid
                    ? 'border-slate-200 focus:ring-emerald-600 focus:border-emerald-600'
                    : 'border-rose-400 focus:ring-rose-500 focus:border-rose-500'
                    }`}
                />
                {!isEwayBillValid && (
                  <p className="text-[11px] text-rose-600 font-medium mt-1">
                    E-Way Bill No is mandatory when Total Invoice value exceeds ₹50,000.
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Place of Supply</label>
                <select
                  value={placeSupply}
                  onChange={(e) => setPlaceSupply(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                >
                  <option value="">-- Auto-populated from Bill To State --</option>
                  {placeSupply && !INDIAN_GST_STATES.some(st => st.name === placeSupply) && (
                    <option value={placeSupply}>{placeSupply}</option>
                  )}
                  {INDIAN_GST_STATES.map(st => (
                    <option key={st.code} value={st.name}>{st.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Transport Mode</label>
                <input
                  type="text"
                  list="local-transport-modes"
                  placeholder="e.g. By Road, Rail, Air, Courier"
                  value={transportMode}
                  onChange={(e) => setTransportMode(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                />
                <datalist id="local-transport-modes">
                  <option value="By Road" />
                  <option value="By Rail" />
                  <option value="By Air" />
                  <option value="By Ship" />
                  <option value="Courier" />
                  <option value="Hand Delivery" />
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Vehicle No</label>
                <input
                  type="text"
                  placeholder="e.g. MH-12-AB-1234"
                  value={vehicleNo}
                  onChange={(e) => setVehicleNo(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono uppercase"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Receiver (Billed To) Details */}
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Receiver Details (Billed To)</h3>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Company / Buyer Name *</label>
                <select
                  value={bName}
                  onChange={(e) => handleCustomerChange(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                >
                  <option value="" disabled>-- Select Customer --</option>
                  {bName && !customersList.some(c => c.name === bName) && (
                    <option value={bName}>{bName}</option>
                  )}
                  {customersList.map(c => (
                    <option key={c.code} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Full Billing Address *</label>
                <textarea
                  rows="2"
                  required
                  placeholder="Street, City, State, ZIP, Country"
                  value={bAddress}
                  onChange={(e) => setBAddress(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                ></textarea>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">GST No / GSTIN</label>
                  <input
                    type="text"
                    placeholder="e.g. 07AAAAA3333C3Z3"
                    value={bGstin}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBGstin(val);
                      if (!bStateName) {
                        const matched = INDIAN_GST_STATES.find(st => st.code === val.trim().slice(0, 2));
                        if (matched) {
                          setBStateName(matched.label);
                          applySupplyTypeTax(sStateName, matched.label, sGstin, val);
                        }
                      }
                    }}
                    className={`w-full p-2.5 bg-white border rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 transition-shadow font-mono ${billGstinCheck.valid
                      ? 'border-slate-200 focus:ring-emerald-600 focus:border-emerald-600'
                      : 'border-rose-400 focus:ring-rose-500 focus:border-rose-500'
                      }`}
                  />
                  {!billGstinCheck.valid && (
                    <p className="text-[11px] text-rose-600 font-medium mt-1">{billGstinCheck.error}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">State Name (Code)</label>
                  <select
                    value={bStateName}
                    onChange={(e) => {
                      const nextState = e.target.value;
                      setBStateName(nextState);
                      applySupplyTypeTax(sStateName, nextState, sGstin, bGstin);
                    }}
                    className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                  >
                    <option value="">-- Select State (Code) --</option>
                    {bStateName && !INDIAN_GST_STATES.some(st => st.label === bStateName) && (
                      <option value={bStateName}>{bStateName}</option>
                    )}
                    {INDIAN_GST_STATES.map(st => (
                      <option key={st.code} value={st.label}>{st.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section 3B: Consignee (Shipped To) Details */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Consignee Details (Shipped To)</h3>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={sameAsBilledTo}
                onChange={(e) => setSameAsBilledTo(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 cursor-pointer"
              />
              Same as Billed To (Receiver)
            </label>
          </div>

          {sameAsBilledTo ? (
            <div className="text-xs text-slate-600 bg-white border border-slate-200/80 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bold text-slate-800">{bName || 'Select a Receiver above'}</span>
                {bAddress && <span className="text-slate-500"> — {bAddress}</span>}
              </div>
              <div className="flex items-center gap-4 text-[11px] font-medium text-slate-500">
                <span><strong className="text-slate-700">GSTIN:</strong> {bGstin || 'N/A'}</span>
                <span><strong className="text-slate-700">State:</strong> {bStateName || 'N/A'}</span>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Shipped To Company / Consignee Name *</label>
                <div className="space-y-2">
                  <select
                    value=""
                    onChange={(e) => {
                      const selected = customersList.find(c => c.name === e.target.value);
                      if (selected) {
                        const nextGstin = selected.vatGstin || '';
                        setShipName(selected.name);
                        setShipAddress(selected.address || '');
                        setShipGstin(nextGstin);
                        setShipStateName(resolveStateOption(selected.stateCodeName || selected.state || '', nextGstin));
                      }
                    }}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600"
                  >
                    <option value="">-- Quick-fill from Customer Master (optional) --</option>
                    {customersList.map(c => (
                      <option key={c.code} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Consignee Name"
                    value={shipName}
                    onChange={(e) => setShipName(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Full Shipping Address *</label>
                <textarea
                  rows="3"
                  required
                  placeholder="Delivery Street, City, State, ZIP"
                  value={shipAddress}
                  onChange={(e) => setShipAddress(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                ></textarea>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Consignee GST No / GSTIN</label>
                <input
                  type="text"
                  placeholder="e.g. 27AAAAA0000A1Z5"
                  value={shipGstin}
                  onChange={(e) => {
                    const val = e.target.value;
                    setShipGstin(val);
                    if (!shipStateName) {
                      const matched = INDIAN_GST_STATES.find(st => st.code === val.trim().slice(0, 2));
                      if (matched) {
                        setShipStateName(matched.label);
                      }
                    }
                  }}
                  className={`w-full p-2.5 bg-white border rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 transition-shadow font-mono ${shipGstinCheck.valid
                    ? 'border-slate-200 focus:ring-emerald-600 focus:border-emerald-600'
                    : 'border-rose-400 focus:ring-rose-500 focus:border-rose-500'
                    }`}
                />
                {!shipGstinCheck.valid && (
                  <p className="text-[11px] text-rose-600 font-medium mt-1">{shipGstinCheck.error}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Consignee State Name (Code)</label>
                <select
                  value={shipStateName}
                  onChange={(e) => setShipStateName(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                >
                  <option value="">-- Select State (Code) --</option>
                  {shipStateName && !INDIAN_GST_STATES.some(st => st.label === shipStateName) && (
                    <option value={shipStateName}>{shipStateName}</option>
                  )}
                  {INDIAN_GST_STATES.map(st => (
                    <option key={st.code} value={st.label}>{st.label}</option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Section 4: Items Grid */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Description of Goods</h3>
            <button
              type="button"
              onClick={handleAddProduct}
              className="inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[10px] px-2.5 py-1.5 rounded transition-colors cursor-pointer uppercase"
            >
              <Plus className="h-3 w-3" /> Add Item
            </button>
          </div>

          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-100/50 text-slate-400 font-bold border-b border-slate-200">
                <th className="py-2.5 px-3 text-center w-10">S.N.</th>
                <th className="py-2.5 px-3">Description of Goods *</th>
                <th className="py-2.5 px-3 w-28">HSN/SAC</th>
                <th className="py-2.5 px-3 w-20 text-center">Qty *</th>
                <th className="py-2.5 px-3 w-20 text-center">Unit</th>
                <th className="py-2.5 px-3 w-28 text-right">Rate (₹) *</th>
                <th className="py-2.5 px-4 text-right w-32">Amount (₹)</th>
                <th className="py-2.5 px-3 text-center w-10"></th>
              </tr>
            </thead>
            <tbody>
              {products.map((p, index) => (
                <tr key={index} className="border-b border-slate-200/55 last:border-b-0 hover:bg-slate-100/25">
                  <td className="py-2.5 px-3 text-slate-400 text-center font-semibold">{index + 1}</td>
                  <td className="py-2.5 px-3">
                    <input
                      type="text"
                      required
                      placeholder="Product Description"
                      value={p.desc}
                      onChange={(e) => handleProductChange(index, 'desc', e.target.value)}
                      className="w-full p-2 bg-white border border-slate-200 rounded-md text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                    />
                  </td>
                  <td className="py-2.5 px-3">
                    <input
                      type="text"
                      value={p.hsn}
                      onChange={(e) => handleProductChange(index, 'hsn', e.target.value)}
                      className="w-full p-2 bg-white border border-slate-200 rounded-md text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                    />
                  </td>
                  <td className="py-2.5 px-3">
                    <input
                      type="number"
                      required
                      min="1"
                      value={p.qty}
                      onChange={(e) => handleProductChange(index, 'qty', e.target.value)}
                      className="w-full p-2 bg-white border border-slate-200 rounded-md text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow text-center font-semibold"
                    />
                  </td>
                  <td className="py-2.5 px-3">
                    <input
                      type="text"
                      value={p.unit}
                      onChange={(e) => handleProductChange(index, 'unit', e.target.value)}
                      className="w-full p-2 bg-white border border-slate-200 rounded-md text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow text-center font-medium"
                    />
                  </td>
                  <td className="py-2.5 px-3">
                    <input
                      type="number"
                      required
                      step="0.01"
                      min="0"
                      value={p.rate}
                      onChange={(e) => handleProductChange(index, 'rate', e.target.value)}
                      className="w-full p-2 bg-white border border-slate-200 rounded-md text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow text-right font-mono"
                    />
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-700">
                    ₹{(p.qty * p.rate).toFixed(2)}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <button
                      type="button"
                      disabled={products.length === 1}
                      onClick={() => handleRemoveProduct(index)}
                      className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title="Remove row"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Section 5: Totals, GST Rates & Bank details */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Bank details & Declaration inputs */}
          <div className="md:col-span-7 space-y-4">
            <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
              <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Bank Details &amp; Notes</h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Bank Account details</label>
                  <textarea
                    rows="2"
                    value={bankDetails}
                    onChange={(e) => setBankDetails(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-medium"
                  ></textarea>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Declaration</label>
                  <textarea
                    rows="2"
                    value={declaration}
                    onChange={(e) => setDeclaration(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                  ></textarea>
                </div>
              </div>
            </div>

            {/* Signature Uploader */}
            <div className="p-4 border border-slate-100 rounded-lg bg-slate-50/50 flex gap-4 items-center">
              <div className="flex-1 space-y-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5 mb-2">Authorized Signature</label>
                <p className="text-[10px] text-slate-400 font-medium">Upload a clean signature image with transparent/white background (Max 150KB)</p>
                <div className="flex items-center gap-3 pt-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-md border border-slate-350 transition-colors cursor-pointer border-dashed">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleSignatureUpload}
                      className="hidden"
                    />
                  </label>
                  {signature && (
                    <button
                      type="button"
                      onClick={() => setSignature('')}
                      className="text-xs text-rose-600 hover:text-rose-700 font-semibold"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
              <div className="h-16 w-32 border border-slate-200 border-dashed rounded-md flex items-center justify-center bg-white overflow-hidden shrink-0">
                {signature ? (
                  <img src={signature} alt="Sign preview" className="max-h-full max-w-full object-contain" />
                ) : (
                  <span className="text-[9px] text-slate-400 text-center px-2">No Signature</span>
                )}
              </div>
            </div>
          </div>

          {/* Tax summary parameters */}
          <div className="md:col-span-5 space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
              <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Tax &amp; Total Calculations</h3>
              {supplyType !== 'unknown' && (
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${supplyType === 'inter'
                  ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}>
                  {supplyType === 'inter' ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}
                </span>
              )}
            </div>

            <div className="space-y-4 flex-1 pt-2">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 text-center">CGST (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    disabled={supplyType === 'inter'}
                    value={effectiveCgstRate}
                    onChange={(e) => setCgstRate(parseFloat(e.target.value) || 0)}
                    className={`w-full p-2 border rounded-md text-xs text-center font-mono font-semibold focus:ring-1 focus:ring-emerald-600 focus:outline-none ${supplyType === 'inter'
                      ? 'border-slate-200 text-slate-400 bg-slate-100 cursor-not-allowed'
                      : 'border-slate-200 text-slate-700 bg-white'
                      }`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 text-center">SGST (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    disabled={supplyType === 'inter'}
                    value={effectiveSgstRate}
                    onChange={(e) => setSgstRate(parseFloat(e.target.value) || 0)}
                    className={`w-full p-2 border rounded-md text-xs text-center font-mono font-semibold focus:ring-1 focus:ring-emerald-600 focus:outline-none ${supplyType === 'inter'
                      ? 'border-slate-200 text-slate-400 bg-slate-100 cursor-not-allowed'
                      : 'border-slate-200 text-slate-700 bg-white'
                      }`}
                  />
                </div>
                <div>
                  <label className={`block text-[10px] font-bold uppercase mb-1 text-center ${supplyType === 'inter' ? 'text-indigo-700' : 'text-slate-500'
                    }`}>IGST (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    disabled={supplyType === 'intra'}
                    value={effectiveIgstRate}
                    onChange={(e) => setIgstRate(parseFloat(e.target.value) || 0)}
                    className={`w-full p-2 border rounded-md text-xs text-center font-mono font-semibold focus:ring-1 focus:outline-none ${supplyType === 'inter'
                      ? 'border-indigo-400 text-indigo-800 bg-indigo-50/40 focus:ring-indigo-600'
                      : supplyType === 'intra'
                        ? 'border-slate-200 text-slate-400 bg-slate-100 cursor-not-allowed'
                        : 'border-slate-200 text-slate-700 bg-white focus:ring-emerald-600'
                      }`}
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3 space-y-2 text-xs font-semibold">
                <div className="flex justify-between text-slate-500">
                  <span>Total Taxable Value (₹):</span>
                  <span className="font-mono">₹{subtotal.toFixed(2)}</span>
                </div>
                <div className={`flex justify-between ${effectiveCgstRate > 0 ? 'text-slate-600' : 'text-slate-400'}`}>
                  <span>CGST ({effectiveCgstRate}%):</span>
                  <span className="font-mono">₹{cgstAmount.toFixed(2)}</span>
                </div>
                <div className={`flex justify-between ${effectiveSgstRate > 0 ? 'text-slate-600' : 'text-slate-400'}`}>
                  <span>SGST ({effectiveSgstRate}%):</span>
                  <span className="font-mono">₹{sgstAmount.toFixed(2)}</span>
                </div>
                <div className={`flex justify-between ${effectiveIgstRate > 0 ? 'text-indigo-700 font-bold' : 'text-slate-400'}`}>
                  <span>IGST ({effectiveIgstRate}%):</span>
                  <span className="font-mono">₹{igstAmount.toFixed(2)}</span>
                </div>

                <div className="flex justify-between text-slate-800 font-bold border-t border-slate-200 pt-3 text-sm">
                  <span>Grand Total (INR):</span>
                  <span className="font-mono text-emerald-800">₹{grandTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Form Footer Buttons */}
      <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-6 px-6">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          className="inline-flex items-center gap-2 bg-[#062e20] hover:bg-[#0f513b] text-white font-semibold text-sm px-6 py-2.5 rounded-lg shadow-sm transition-colors cursor-pointer"
        >
          <Save className="h-4 w-4" />
          Save Tax Invoice
        </button>
      </div>

    </div>
  );
}
