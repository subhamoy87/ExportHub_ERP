/**
 * Image Compression Utility
 * Resizes and compresses image files and base64 strings (signatures, stamps, attachments)
 * to avoid blowing up browser LocalStorage quotas (~5MB limit).
 */

export async function compressImageFile(file, options = {}) {
  const {
    maxWidth = 600,
    maxHeight = 300,
    quality = 0.75
  } = options;

  if (!file) return '';

  // If not an image (e.g. PDF), fall back to standard data URL
  if (!file.type || !file.type.startsWith('image/')) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > maxWidth || height > maxHeight) {
            const ratio = Math.min(maxWidth / width, maxHeight / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d');

          const isPng = file.type === 'image/png';
          ctx.drawImage(img, 0, 0, width, height);

          // Preserve PNG format if transparent/PNG, otherwise use JPEG for high compression
          const format = isPng ? 'image/png' : 'image/jpeg';
          const compressedDataUrl = canvas.toDataURL(format, isPng ? undefined : quality);

          resolve(compressedDataUrl);
        } catch (err) {
          console.warn('Canvas image compression failed, falling back to original:', err);
          resolve(e.target.result);
        }
      };
      img.onerror = () => resolve(e.target.result);
      img.src = e.target.result;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

export async function compressBase64Image(dataUrl, options = {}) {
  const {
    maxWidth = 600,
    maxHeight = 300,
    quality = 0.75,
    thresholdLength = 40000 // Skip if already smaller than ~30KB
  } = options;

  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }

  if (dataUrl.length <= thresholdLength) {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');

        const isPng = dataUrl.startsWith('data:image/png');
        ctx.drawImage(img, 0, 0, width, height);

        const format = isPng ? 'image/png' : 'image/jpeg';
        const compressedDataUrl = canvas.toDataURL(format, isPng ? undefined : quality);

        if (compressedDataUrl && compressedDataUrl.length < dataUrl.length) {
          resolve(compressedDataUrl);
        } else {
          resolve(dataUrl);
        }
      } catch (err) {
        console.warn('Error compressing base64 data, preserving original:', err);
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

