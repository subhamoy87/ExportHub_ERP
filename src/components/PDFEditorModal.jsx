import React, { useState, useEffect, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument } from 'pdf-lib';
import html2pdf from 'html2pdf.js';
import {
  FileSignature,
  Download,
  Upload,
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Trash2,
  Loader2,
  Move,
  CheckCircle2,
  PenTool,
  AlertCircle
} from 'lucide-react';
import {
  generateCommercialInvoicePDF,
  generatePackingListPDF,
  generateProformaInvoicePDF,
  generatePurchaseOrderPDF,
  generateLocalInvoicePDF
} from './PDFTemplates';

// Set up pdf.js worker URL
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

/**
 * Converts an image source (dataURL, blob, etc.) to clean PNG Uint8Array bytes
 * preserving transparency and high resolution.
 */
async function imageToPngBytes(imgSrc) {
  // If already a base64 PNG, decode directly into Uint8Array
  if (typeof imgSrc === 'string' && imgSrc.startsWith('data:image/png;base64,')) {
    const base64Data = imgSrc.split(',')[1];
    const binaryString = atob(base64Data);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  }

  // Otherwise, load into an Image and render to canvas to ensure valid PNG format
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const offCanvas = document.createElement('canvas');
        offCanvas.width = img.naturalWidth || img.width || 300;
        offCanvas.height = img.naturalHeight || img.height || 150;
        const ctx = offCanvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const dataUrl = offCanvas.toDataURL('image/png');
        const base64Data = dataUrl.split(',')[1];
        const binaryString = atob(base64Data);
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        resolve(bytes);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Failed to load signature image for PDF embedding'));
    img.src = imgSrc;
  });
}

/**
 * Generates the raw PDF ArrayBuffer for any document type
 */
async function generateDocumentPdfArrayBuffer(doc, sellersList = []) {
  if (doc.docType === 'proforma') {
    const pdf = generateProformaInvoicePDF(doc, { noEncryption: true });
    return pdf.output('arraybuffer');
  }
  if (doc.docType === 'purchase') {
    const pdf = generatePurchaseOrderPDF(doc, { noEncryption: true });
    return pdf.output('arraybuffer');
  }
  if (doc.docType === 'commercial') {
    const pdf = generateCommercialInvoicePDF(doc, sellersList, { noEncryption: true });
    return pdf.output('arraybuffer');
  }
  if (doc.docType === 'packing') {
    const pdf = generatePackingListPDF(doc, sellersList, { noEncryption: true });
    return pdf.output('arraybuffer');
  }
  if (doc.docType === 'local') {
    const pdf = generateLocalInvoicePDF(doc, sellersList, { noEncryption: true });
    return pdf.output('arraybuffer');
  }

  // Fallback for Local Invoice via hidden DOM rendering
  const element = document.getElementById('pdf-editor-local-render');
  if (element) {
    element.style.display = 'block';
    const opt = {
      margin: [0, 0, 0, 0],
      filename: 'local.pdf',
      image: { type: 'jpeg', quality: 1.0 },
      html2canvas: { scale: 3, useCORS: false, letterRendering: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };
    try {
      const buffer = await html2pdf().set(opt).from(element).output('arraybuffer');
      element.style.display = 'none';
      return buffer;
    } catch (e) {
      element.style.display = 'none';
      throw e;
    }
  }

  throw new Error('Unsupported document type');
}

export default function PDFEditorModal({ doc, sellersList = [], onClose }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [pdfData, setPdfData] = useState(null);
  const [pdfDocProxy, setPdfDocProxy] = useState(null);
  const [numPages, setNumPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.15);
  const [canvasDims, setCanvasDims] = useState({ width: 0, height: 0 });

  // Floating signatures list:
  // Array of { id, page, imgSrc, imgAspect, relX, relY, relW, relH, opacity }
  const [signatures, setSignatures] = useState([]);
  const [selectedSigId, setSelectedSigId] = useState(null);
  const [notification, setNotification] = useState(null);

  const canvasRef = useRef(null);
  const pageContainerRef = useRef(null);
  const fileInputRef = useRef(null);
  const renderTaskRef = useRef(null);

  const showNotification = (msg, duration = 4000) => {
    setNotification(msg);
    setTimeout(() => {
      setNotification(prev => (prev === msg ? null : prev));
    }, duration);
  };

  // 1. Initial PDF generation and load
  useEffect(() => {
    let isCancelled = false;

    const loadPdf = async () => {
      setLoading(true);
      setError(null);
      try {
        const arrayBuffer = await generateDocumentPdfArrayBuffer(doc, sellersList);
        if (isCancelled) return;

        // Store standalone Uint8Array bytes so it is NEVER detached by Web Worker transfers
        const pdfBytes = new Uint8Array(arrayBuffer);
        setPdfData(pdfBytes);

        // Pass a cloned slice to pdfjsLib so worker transfer detaches the slice only
        const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice(0) });
        const pdf = await loadingTask.promise;
        if (isCancelled) return;

        setPdfDocProxy(pdf);
        setNumPages(pdf.numPages);
        setCurrentPage(1);

        setLoading(false);
      } catch (err) {
        console.error('Failed to load PDF in editor:', err);
        if (!isCancelled) {
          setError(err.message || 'Failed to render PDF in editor');
          setLoading(false);
        }
      }
    };

    loadPdf();

    return () => {
      isCancelled = true;
    };
  }, [doc, sellersList]);

  // 2. Render PDF page on canvas whenever currentPage, scale, or pdfDocProxy changes
  useEffect(() => {
    if (!pdfDocProxy || !canvasRef.current) return;

    let isMounted = true;

    const renderPage = async () => {
      try {
        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch {
            // silent ignore
          }
        }

        const page = await pdfDocProxy.getPage(currentPage);
        if (!isMounted) return;

        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        setCanvasDims({
          width: viewport.width,
          height: viewport.height
        });

        const renderContext = {
          canvasContext: context,
          viewport: viewport
        };

        const renderTask = page.render(renderContext);
        renderTaskRef.current = renderTask;
        await renderTask.promise;
      } catch (err) {
        if (err?.name !== 'RenderingCancelledException') {
          console.error('Page render error:', err);
        }
      }
    };

    renderPage();

    return () => {
      isMounted = false;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pdfDocProxy, currentPage, scale]);

  // 3. Add a new signature from image file
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please upload a valid image file (PNG, JPG, SVG, WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target.result;
      const img = new Image();
      img.onload = () => {
        const aspect = (img.naturalWidth || 150) / (img.naturalHeight || 150);
        // Default initial width: ~20% of page width (~42mm on A4)
        const initialRelW = 0.20;
        const pageAspect = canvasDims.height > 0 ? canvasDims.width / canvasDims.height : (210 / 297);
        const initialRelH = (initialRelW / aspect) * pageAspect;

        const newSig = {
          id: `sig-${Date.now()}`,
          page: currentPage,
          imgSrc: dataUrl,
          imgAspect: aspect,
          relX: Math.max(0, Math.min(0.65, 1 - initialRelW)),
          relY: Math.max(0, Math.min(0.75, 1 - initialRelH)),
          relW: initialRelW,
          relH: initialRelH,
          opacity: 1
        };

        setSignatures(prev => [...prev, newSig]);
        setSelectedSigId(newSig.id);
        showNotification('Signature added! Drag to float anywhere on the page.');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);

    // reset input
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Add document's default signature if available
  const handleUseDocSignature = () => {
    if (!doc.signature) return;
    const img = new Image();
    img.onload = () => {
      const aspect = (img.naturalWidth || 150) / (img.naturalHeight || 150);
      const initialRelW = 0.20;
      const pageAspect = canvasDims.height > 0 ? canvasDims.width / canvasDims.height : (210 / 297);
      const initialRelH = (initialRelW / aspect) * pageAspect;

      const newSig = {
        id: `sig-${Date.now()}`,
        page: currentPage,
        imgSrc: doc.signature,
        imgAspect: aspect,
        relX: 0.65,
        relY: 0.75,
        relW: initialRelW,
        relH: initialRelH,
        opacity: 1
      };

      setSignatures(prev => [...prev, newSig]);
      setSelectedSigId(newSig.id);
      showNotification('Document signature added to Page ' + currentPage);
    };
    img.src = doc.signature;
  };

  // 4. Drag & Drop handling for floating signatures
  const handleSigMouseDown = (e, sigId) => {
    if (e.target.dataset.resize) return; // Ignore drag if resizing
    e.preventDefault();
    e.stopPropagation();
    setSelectedSigId(sigId);

    const sig = signatures.find(s => s.id === sigId);
    if (!sig || canvasDims.width <= 0) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const startRelX = sig.relX;
    const startRelY = sig.relY;

    const handleMouseMove = (moveEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;

      const dRelX = dx / canvasDims.width;
      const dRelY = dy / canvasDims.height;

      const newRelX = Math.max(0, Math.min(1 - sig.relW, startRelX + dRelX));
      const newRelY = Math.max(0, Math.min(1 - sig.relH, startRelY + dRelY));

      setSignatures(prev => prev.map(s => (s.id === sigId ? { ...s, relX: newRelX, relY: newRelY } : s)));
    };

    const handleMouseUp = () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  // Touch drag for mobile/tablets
  const handleSigTouchStart = (e, sigId) => {
    if (e.touches.length !== 1 || e.target.dataset.resize) return;
    const touch = e.touches[0];
    setSelectedSigId(sigId);
    const sig = signatures.find(s => s.id === sigId);
    if (!sig || canvasDims.width <= 0) return;

    const startX = touch.clientX;
    const startY = touch.clientY;
    const startRelX = sig.relX;
    const startRelY = sig.relY;

    const handleTouchMove = (moveEvent) => {
      if (moveEvent.touches.length !== 1) return;
      const t = moveEvent.touches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;

      const dRelX = dx / canvasDims.width;
      const dRelY = dy / canvasDims.height;

      const newRelX = Math.max(0, Math.min(1 - sig.relW, startRelX + dRelX));
      const newRelY = Math.max(0, Math.min(1 - sig.relH, startRelY + dRelY));

      setSignatures(prev => prev.map(s => (s.id === sigId ? { ...s, relX: newRelX, relY: newRelY } : s)));
    };

    const handleTouchEnd = () => {
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
    };

    window.addEventListener('touchmove', handleTouchMove);
    window.addEventListener('touchend', handleTouchEnd);
  };

  // 5. Resize handle drag
  const handleResizeStart = (e, sigId) => {
    e.preventDefault();
    e.stopPropagation();
    const sig = signatures.find(s => s.id === sigId);
    if (!sig || canvasDims.width <= 0 || canvasDims.height <= 0) return;

    const startClientX = e.clientX || (e.touches && e.touches[0]?.clientX);
    const startClientY = e.clientY || (e.touches && e.touches[0]?.clientY);
    const startPixelW = sig.relW * canvasDims.width;

    const handleResizeMove = (moveEvent) => {
      const clientX = moveEvent.clientX || (moveEvent.touches && moveEvent.touches[0]?.clientX);
      const clientY = moveEvent.clientY || (moveEvent.touches && moveEvent.touches[0]?.clientY);
      if (!clientX || !clientY) return;

      const dx = clientX - startClientX;
      const dy = clientY - startClientY;
      const delta = Math.abs(dx) > Math.abs(dy) ? dx : (dy * sig.imgAspect);

      const maxPixelW = canvasDims.width * (1 - sig.relX);
      const maxPixelH = canvasDims.height * (1 - sig.relY);

      let newPixelW = Math.max(30, Math.min(maxPixelW, startPixelW + delta));
      let newPixelH = newPixelW / sig.imgAspect;

      if (newPixelH > maxPixelH) {
        newPixelH = maxPixelH;
        newPixelW = newPixelH * sig.imgAspect;
      }

      const newRelW = newPixelW / canvasDims.width;
      const newRelH = newPixelH / canvasDims.height;

      setSignatures(prev =>
        prev.map(s => (s.id === sigId ? { ...s, relW: newRelW, relH: newRelH } : s))
      );
    };

    const handleResizeEnd = () => {
      window.removeEventListener('mousemove', handleResizeMove);
      window.removeEventListener('mouseup', handleResizeEnd);
      window.removeEventListener('touchmove', handleResizeMove);
      window.removeEventListener('touchend', handleResizeEnd);
    };

    window.addEventListener('mousemove', handleResizeMove);
    window.addEventListener('mouseup', handleResizeEnd);
    window.addEventListener('touchmove', handleResizeMove);
    window.addEventListener('touchend', handleResizeEnd);
  };

  // Delete signature
  const handleDeleteSignature = (sigId) => {
    setSignatures(prev => prev.filter(s => s.id !== sigId));
    if (selectedSigId === sigId) setSelectedSigId(null);
    showNotification('Signature removed.');
  };

  // Move signature to another page
  const handleMoveSigToPage = (sigId, targetPage) => {
    setSignatures(prev => prev.map(s => (s.id === sigId ? { ...s, page: targetPage } : s)));
    setCurrentPage(targetPage);
    showNotification(`Signature moved to Page ${targetPage}`);
  };

  // 6. Save & Download PDF with Original Quality Preserved via pdf-lib
  const handleDownloadUpdatedPdf = async () => {
    if (!pdfData) return;
    setSaving(true);
    try {
      // Load a fresh slice of the PDF bytes with ignoreEncryption to handle any document permissions
      const freshBytes = pdfData.slice(0);
      const modifiedPdf = await PDFDocument.load(freshBytes, { ignoreEncryption: true });
      const pdfPages = modifiedPdf.getPages();

      // Embed each floating signature onto its designated page
      for (const sig of signatures) {
        const pageIdx = (sig.page || 1) - 1;
        if (pageIdx < 0 || pageIdx >= pdfPages.length) continue;

        const targetPage = pdfPages[pageIdx];
        const { width: pdfWidth, height: pdfHeight } = targetPage.getSize();

        // Calculate exact PDF dimensions strictly maintaining original aspect ratio
        const pdfW = sig.relW * pdfWidth;
        const pdfH = pdfW / sig.imgAspect; // Exact 1:1 proportional height in PDF points
        const pdfX = sig.relX * pdfWidth;
        // sig.relY is fraction from top of page; in PDF (0,0) is bottom-left
        const pdfY = (1 - sig.relY) * pdfHeight - pdfH;

        // Convert image to clean PNG bytes
        const pngBytes = await imageToPngBytes(sig.imgSrc);
        const embeddedPng = await modifiedPdf.embedPng(pngBytes);

        targetPage.drawImage(embeddedPng, {
          x: pdfX,
          y: pdfY,
          width: pdfW,
          height: pdfH,
          opacity: sig.opacity ?? 1
        });
      }

      // Save modified PDF without touching original vector text or layout
      const updatedPdfBytes = await modifiedPdf.save();

      // Trigger download
      const docNo = doc.inv_number || doc.ci_inv_number || doc.po_number || doc.pl_inv_number || 'document';
      const filename = `Signed_${doc.docType || 'doc'}_${docNo}.pdf`;

      const blob = new Blob([updatedPdfBytes], { type: 'application/pdf' });
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);

      showNotification('Updated PDF downloaded with original vector quality preserved!', 5000);
    } catch (err) {
      console.error('Failed to save updated PDF:', err);
      alert('Error updating PDF: ' + (err.message || 'Unknown error'));
    } finally {
      setSaving(false);
    }
  };

  const selectedSig = signatures.find(s => s.id === selectedSigId);
  const docNo = doc.inv_number || doc.ci_inv_number || doc.po_number || doc.pl_inv_number || 'document';

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-900/90 backdrop-blur-md select-none animate-fade-in">
      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
      />

      {/* Top Header & Main Toolbar */}
      <header className="h-16 px-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-white shrink-0 shadow-lg">
        {/* Left: Document Info */}
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-600/20 border border-indigo-500/30 rounded-lg text-indigo-400">
            <FileSignature className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-slate-100">PDF Editor & Signature Placement</h1>
              <span className="text-[11px] font-semibold uppercase tracking-wider bg-slate-800 text-indigo-300 px-2 py-0.5 rounded border border-slate-700">
                {doc.docType || 'Document'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Ref: <span className="font-semibold text-slate-200">{docNo}</span> • Floating Signature Mode
            </p>
          </div>
        </div>

        {/* Center: Pagination & Zoom */}
        <div className="hidden md:flex items-center gap-4 bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700/80">
          {/* Page controls */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage <= 1 || loading}
              className="p-1 rounded hover:bg-slate-700 text-slate-300 disabled:opacity-40 disabled:hover:bg-transparent"
              title="Previous Page"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-semibold text-slate-200 min-w-[70px] text-center">
              Page {currentPage} of {numPages}
            </span>
            <button
              onClick={() => setCurrentPage(p => Math.min(numPages, p + 1))}
              disabled={currentPage >= numPages || loading}
              className="p-1 rounded hover:bg-slate-700 text-slate-300 disabled:opacity-40 disabled:hover:bg-transparent"
              title="Next Page"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="h-4 w-px bg-slate-700" />

          {/* Zoom controls */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setScale(s => Math.max(0.7, s - 0.15))}
              className="p-1 rounded hover:bg-slate-700 text-slate-300"
              title="Zoom Out"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="text-xs font-medium text-slate-300 min-w-[45px] text-center">
              {Math.round(scale * 100)}%
            </span>
            <button
              onClick={() => setScale(s => Math.min(2.0, s + 0.15))}
              className="p-1 rounded hover:bg-slate-700 text-slate-300"
              title="Zoom In"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              onClick={() => setScale(1.15)}
              className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-slate-200 ml-1"
              title="Reset Zoom (Fit)"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Right: Signature Add & Download Actions */}
        <div className="flex items-center gap-2">
          {/* Add Image Signature */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
            title="Upload signature image (PNG, JPG, etc.)"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload Signature</span>
          </button>

          {/* Use saved doc signature if present */}
          {doc.signature && (
            <button
              type="button"
              onClick={handleUseDocSignature}
              className="hidden lg:flex px-3 py-1.5 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors items-center gap-1.5"
              title="Insert the signature saved with this document"
            >
              <PenTool className="h-3.5 w-3.5 text-indigo-400" />
              <span>Use Doc Signature</span>
            </button>
          )}

          {/* Download button */}
          <button
            type="button"
            onClick={handleDownloadUpdatedPdf}
            disabled={saving || loading}
            className="px-4 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg shadow-md transition-colors flex items-center gap-2"
            title="Download modified PDF with original crisp vector quality preserved"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            <span>{saving ? 'Saving...' : 'Download Updated PDF'}</span>
          </button>

          {/* Close modal */}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors ml-1"
            title="Close Editor"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Floating Property Inspector (When Signature is Selected) */}
      {selectedSig && (
        <div className="h-11 px-4 bg-slate-800/95 border-b border-indigo-500/30 flex items-center justify-between text-xs text-slate-200 shrink-0 shadow-md">
          <div className="flex items-center gap-4">
            <span className="font-semibold text-indigo-400 flex items-center gap-1.5">
              <Move className="h-3.5 w-3.5" /> Floating Signature:
            </span>
            <span>
              On Page <strong className="text-white">{selectedSig.page}</strong>
            </span>
            {numPages > 1 && (
              <div className="flex items-center gap-1 text-slate-400">
                <span>Move to:</span>
                {Array.from({ length: numPages }).map((_, i) => (
                  <button
                    key={i}
                    onClick={() => handleMoveSigToPage(selectedSig.id, i + 1)}
                    className={`px-1.5 py-0.5 rounded text-[11px] font-semibold ${
                      selectedSig.page === i + 1
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                    }`}
                  >
                    Pg {i + 1}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            {/* Proportional Scale Slider */}
            <div className="flex items-center gap-2 bg-slate-900/60 px-2.5 py-1 rounded border border-slate-700">
              <span className="text-slate-400">Scale:</span>
              <input
                type="range"
                min="0.08"
                max="0.45"
                step="0.01"
                value={selectedSig.relW}
                onChange={(e) => {
                  const newRelW = parseFloat(e.target.value);
                  const pageAspect = canvasDims.height > 0 ? canvasDims.width / canvasDims.height : (210 / 297);
                  const newRelH = (newRelW / selectedSig.imgAspect) * pageAspect;
                  setSignatures(prev => prev.map(s => s.id === selectedSig.id ? {
                    ...s,
                    relW: newRelW,
                    relH: Math.min(1 - s.relY, newRelH)
                  } : s));
                }}
                className="w-20 accent-indigo-500 cursor-pointer"
                title="Adjust proportional size"
              />
              <span className="text-[11px] font-mono text-slate-300 min-w-[32px]">
                {Math.round((selectedSig.relW / 0.20) * 100)}%
              </span>
            </div>

            <span className="text-[11px] text-slate-400 hidden xl:inline">
              Drag anywhere to reposition • Bottom-right handle to resize
            </span>
            <button
              type="button"
              onClick={() => handleDeleteSignature(selectedSig.id)}
              className="px-2.5 py-1 text-xs font-semibold text-red-400 hover:text-red-300 hover:bg-red-950/40 rounded transition-colors flex items-center gap-1"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          </div>
        </div>
      )}

      {/* Notification Toast */}
      {notification && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-4 py-2 rounded-full border border-indigo-500/40 shadow-2xl text-xs font-medium flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{notification}</span>
        </div>
      )}

      {/* Main PDF View Area */}
      <main className="flex-1 overflow-auto p-6 flex justify-center items-start bg-slate-950/80">
        {loading ? (
          <div className="flex flex-col items-center justify-center p-12 text-slate-400 gap-3 mt-16">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
            <p className="text-sm font-semibold text-slate-300">Generating PDF in high resolution...</p>
            <p className="text-xs text-slate-500">Preparing vector layers and fonts...</p>
          </div>
        ) : error ? (
          <div className="p-6 bg-red-950/40 border border-red-800 rounded-xl text-red-200 max-w-md text-center mt-16">
            <AlertCircle className="h-8 w-8 mx-auto text-red-400 mb-2" />
            <p className="font-semibold text-sm">Failed to Open PDF</p>
            <p className="text-xs mt-1 text-red-300">{error}</p>
          </div>
        ) : (
          <div
            ref={pageContainerRef}
            className="relative bg-white shadow-2xl border border-slate-300 dark:border-slate-800 rounded-xs overflow-hidden transition-all"
            style={{
              width: `${canvasDims.width}px`,
              height: `${canvasDims.height}px`
            }}
          >
            {/* The rendered PDF page canvas */}
            <canvas ref={canvasRef} className="block w-full h-full pointer-events-none" />

            {/* Floating Signature Elements on Current Page */}
            {signatures
              .filter(sig => sig.page === currentPage)
              .map(sig => {
                const isSelected = selectedSigId === sig.id;
                const pixelX = sig.relX * canvasDims.width;
                const pixelY = sig.relY * canvasDims.height;
                const pixelW = sig.relW * canvasDims.width;
                const pixelH = sig.imgAspect ? (pixelW / sig.imgAspect) : (sig.relH * canvasDims.height);

                return (
                  <div
                    key={sig.id}
                    onMouseDown={e => handleSigMouseDown(e, sig.id)}
                    onTouchStart={e => handleSigTouchStart(e, sig.id)}
                    className={`absolute cursor-move select-none group transition-shadow ${
                      isSelected
                        ? 'ring-2 ring-indigo-500 ring-offset-2 ring-offset-white shadow-2xl z-30'
                        : 'hover:ring-1 hover:ring-indigo-400 hover:shadow-lg z-20'
                    }`}
                    style={{
                      left: `${pixelX}px`,
                      top: `${pixelY}px`,
                      width: `${pixelW}px`,
                      height: `${pixelH}px`
                    }}
                    title="Click & drag to float anywhere on the page"
                  >
                    {/* The signature image */}
                    <img
                      src={sig.imgSrc}
                      alt="Floating Signature"
                      className="w-full h-full object-contain pointer-events-none drop-shadow-sm"
                      style={{ opacity: sig.opacity ?? 1 }}
                    />

                    {/* Active Selected Controls */}
                    {isSelected && (
                      <>
                        {/* Top floating badge with delete action */}
                        <div className="absolute -top-7 left-0 flex items-center gap-1.5 bg-slate-900/90 text-white text-[10px] font-semibold px-2 py-0.5 rounded shadow-lg pointer-events-auto backdrop-blur-xs">
                          <span>Signature</span>
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              handleDeleteSignature(sig.id);
                            }}
                            className="hover:text-red-400 ml-1"
                            title="Delete Signature"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>

                        {/* Bottom-right Corner Resize Handle */}
                        <div
                          data-resize="true"
                          onMouseDown={e => handleResizeStart(e, sig.id)}
                          onTouchStart={e => handleResizeStart(e, sig.id)}
                          className="absolute -bottom-2.5 -right-2.5 w-6 h-6 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full flex items-center justify-center cursor-nwse-resize shadow-lg pointer-events-auto ring-2 ring-white"
                          title="Drag to resize signature"
                        >
                          <span className="text-[10px] font-bold">↘</span>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
          </div>
        )}
      </main>

      {/* Bottom Status / Instructions Bar */}
      <footer className="h-9 px-4 bg-slate-900 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between shrink-0">
        <div>
          <span>
            {signatures.length === 0
              ? 'Click "Upload Signature" to add a floating signature image to this PDF.'
              : `${signatures.length} signature(s) placed • Floating mode active`}
          </span>
        </div>
        <div className="flex items-center gap-4 text-slate-500">
          <span>✓ Original vector typography preserved</span>
          <span>✓ 100% PDF quality maintained</span>
        </div>
      </footer>
    </div>
  );
}

