import React from 'react';
import { X, Download, ExternalLink, FileText, Image as ImageIcon } from 'lucide-react';
import { formatFileSize } from '@/src/utils/fileAttachmentUtils';

interface AttachmentViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentSize?: number;
  title?: string;
}

export const AttachmentViewerModal: React.FC<AttachmentViewerModalProps> = ({
  isOpen,
  onClose,
  attachmentUrl,
  attachmentName,
  attachmentType,
  attachmentSize,
  title = 'Comprobante Adjunto'
}) => {
  if (!isOpen || !attachmentUrl) return null;

  const isPdf = attachmentType === 'application/pdf' || attachmentName?.toLowerCase().endsWith('.pdf');

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = attachmentUrl;
    link.download = attachmentName || (isPdf ? 'comprobante.pdf' : 'comprobante.jpg');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleOpenNewTab = () => {
    const win = window.open();
    if (win) {
      win.document.write(
        isPdf 
          ? `<iframe src="${attachmentUrl}" frameborder="0" style="border:0; top:0px; left:0px; bottom:0px; right:0px; width:100%; height:100%;" allowfullscreen></iframe>`
          : `<img src="${attachmentUrl}" style="max-width:100%; height:auto; margin: auto; display: block;" />`
      );
      win.document.title = attachmentName || 'Comprobante';
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div 
        className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/60 dark:bg-slate-800/50">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              isPdf 
                ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400' 
                : 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
            }`}>
              {isPdf ? <FileText className="w-5 h-5" /> : <ImageIcon className="w-5 h-5" />}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {title}: {attachmentName || (isPdf ? 'Documento.pdf' : 'Comprobante.jpg')}
              </h3>
              <p className="text-[11px] text-slate-500 font-mono">
                {formatFileSize(attachmentSize)} · {isPdf ? 'Documento PDF' : 'Imagen JPG/PNG'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-3">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              title="Descargar archivo en tu dispositivo"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Descargar</span>
            </button>

            <button
              type="button"
              onClick={handleOpenNewTab}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors"
              title="Abrir en pestaña nueva"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Pestaña Nueva</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-100/70 dark:bg-slate-950/70 min-h-[350px]">
          {isPdf ? (
            <div className="w-full h-[65vh] flex flex-col">
              <iframe
                src={attachmentUrl}
                title={attachmentName || 'Documento PDF'}
                className="w-full flex-1 rounded-xl border border-slate-300 dark:border-slate-800 bg-white"
              />
              <div className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">
                ¿No puedes visualizar el documento incrustado?{' '}
                <button
                  type="button"
                  onClick={handleDownload}
                  className="text-blue-600 dark:text-blue-400 font-semibold underline hover:no-underline"
                >
                  Haz clic aquí para descargarlo
                </button>
              </div>
            </div>
          ) : (
            <div className="max-h-[75vh] flex items-center justify-center overflow-auto p-2">
              <img
                src={attachmentUrl}
                alt={attachmentName || 'Comprobante'}
                className="max-h-[70vh] max-w-full rounded-xl object-contain shadow-md border border-slate-200 dark:border-slate-800 bg-white"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
