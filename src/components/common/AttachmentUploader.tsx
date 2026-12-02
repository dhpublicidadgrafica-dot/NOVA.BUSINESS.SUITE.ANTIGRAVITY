import React, { useRef, useState } from 'react';
import { Upload, FileText, Image as ImageIcon, X, Eye, Loader2 } from 'lucide-react';
import { processAttachmentFile, formatFileSize, ProcessedAttachment } from '@/src/utils/fileAttachmentUtils';
import { useToast } from '@/src/context/ToastContext';

interface AttachmentUploaderProps {
  label?: string;
  helperText?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentSize?: number;
  onAttachmentChange: (attachment: ProcessedAttachment | null) => void;
  onViewAttachment?: () => void;
}

export const AttachmentUploader: React.FC<AttachmentUploaderProps> = ({
  label = 'Adjuntar Comprobante o Factura (PDF o JPG/PNG)',
  helperText = 'Formatos permitidos: PDF o Imágenes JPG/PNG. Máximo 1.5 MB.',
  attachmentUrl,
  attachmentName,
  attachmentType,
  attachmentSize,
  onAttachmentChange,
  onViewAttachment
}) => {
  const { addToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const isPdf = attachmentType === 'application/pdf' || attachmentName?.toLowerCase().endsWith('.pdf');
  const hasAttachment = Boolean(attachmentUrl);

  const processSelectedFile = async (file: File) => {
    setIsProcessing(true);
    try {
      const processed = await processAttachmentFile(file);
      onAttachmentChange(processed);
      addToast(`Archivo "${processed.name}" adjuntado correctamente`, 'success');
    } catch (err: any) {
      console.error(err);
      addToast(err.message || 'Error al procesar el archivo', 'error');
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processSelectedFile(file);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isProcessing) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isProcessing) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processSelectedFile(file);
    }
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    onAttachmentChange(null);
    addToast('Archivo adjunto eliminado', 'info');
  };

  return (
    <div className="space-y-1.5">
      {label && (
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
          {label}
        </label>
      )}

      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
        className="hidden"
      />

      {hasAttachment ? (
        <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 transition-all">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
              isPdf 
                ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-800' 
                : 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
            }`}>
              {isPdf ? <FileText className="w-5 h-5" /> : <ImageIcon className="w-5 h-5" />}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {attachmentName || (isPdf ? 'Documento.pdf' : 'Comprobante.jpg')}
              </p>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                  {formatFileSize(attachmentSize)}
                </span>
                <span className="text-[10px] text-slate-400">·</span>
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase">
                  {isPdf ? 'PDF Listo' : 'Imagen Optimizada'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 ml-2">
            {onViewAttachment && (
              <button
                type="button"
                onClick={onViewAttachment}
                className="p-1.5 text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition-colors"
                title="Ver archivo adjunto"
              >
                <Eye className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors"
              title="Reemplazar archivo"
            >
              Cambiar
            </button>

            <button
              type="button"
              onClick={handleRemove}
              className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors"
              title="Eliminar adjunto"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div
          onClick={() => !isProcessing && fileInputRef.current?.click()}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`group border-2 border-dashed rounded-xl p-3.5 sm:p-4 text-center cursor-pointer transition-all ${
            isDragging
              ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40'
              : 'border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-500 bg-slate-50/50 dark:bg-slate-800/30 hover:bg-blue-50/40 dark:hover:bg-blue-950/20'
          } ${isProcessing ? 'opacity-60 cursor-not-allowed' : ''}`}
        >
          {isProcessing ? (
            <div className="flex flex-col items-center justify-center py-2 text-blue-600">
              <Loader2 className="w-6 h-6 animate-spin mb-1" />
              <span className="text-xs font-semibold">Procesando y optimizando archivo...</span>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-1">
              <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-blue-100 group-hover:text-blue-600 dark:group-hover:bg-blue-950/80 dark:group-hover:text-blue-400 flex items-center justify-center mb-1.5 transition-colors">
                <Upload className="w-4 h-4" />
              </div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Haz clic para adjuntar comprobante o arrastra el archivo aquí
              </p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                {helperText}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
