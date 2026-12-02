/**
 * Utilities for processing and optimizing file attachments (PDF and Images JPG/PNG)
 */

export interface ProcessedAttachment {
  dataUrl: string;
  name: string;
  type: string;
  size: number;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

/**
 * Validates and processes a file attachment.
 * If the file is an image (JPEG, PNG, WEBP), it compresses and resizes it.
 * If it's a PDF, it validates the size and returns a base64 Data URL.
 */
export async function processAttachmentFile(file: File): Promise<ProcessedAttachment> {
  const isImage = file.type.startsWith('image/');
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (!isImage && !isPdf) {
    throw new Error('Solo se permiten documentos en formato PDF o imágenes (JPG, JPEG, PNG, WEBP).');
  }

  // If it's a PDF, validate size (maximum ~1.5MB for Firestore document stability)
  if (isPdf) {
    const maxPdfBytes = 1.5 * 1024 * 1024; // 1.5 MB
    if (file.size > maxPdfBytes) {
      throw new Error(`El archivo PDF excede el tamaño máximo permitido (${formatFileSize(maxPdfBytes)}). Por favor comprime el documento antes de adjuntarlo.`);
    }

    const dataUrl = await readFileAsDataURL(file);
    return {
      dataUrl,
      name: file.name,
      type: 'application/pdf',
      size: file.size
    };
  }

  // If it's an image, compress and resize to optimal dimensions for fast sync & storage
  const compressed = await compressImage(file, 1280, 0.82);
  return {
    dataUrl: compressed.dataUrl,
    name: file.name.replace(/\.[^/.]+$/, "") + '.jpg',
    type: 'image/jpeg',
    size: compressed.size
  };
}

function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Error al leer el archivo.'));
    reader.readAsDataURL(file);
  });
}

function compressImage(
  file: File, 
  maxDimension: number = 1280, 
  quality: number = 0.82
): Promise<{ dataUrl: string; size: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Resize proportionally if larger than maxDimension
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return reject(new Error('No se pudo inicializar el procesador de imágenes.'));
        }

        // Fill white background for transparent PNGs
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        // Estimate byte size from base64 string
        const base64Length = dataUrl.length - (dataUrl.indexOf(',') + 1);
        const byteLength = Math.round((base64Length * 3) / 4);

        resolve({
          dataUrl,
          size: byteLength
        });
      };
      img.onerror = () => reject(new Error('No se pudo cargar la imagen seleccionada.'));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error('Error al leer la imagen.'));
    reader.readAsDataURL(file);
  });
}
