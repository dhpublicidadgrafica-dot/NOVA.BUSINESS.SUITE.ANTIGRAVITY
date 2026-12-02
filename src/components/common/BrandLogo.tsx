import React, { useState } from 'react';

export const GOOGLE_DRIVE_LOGO_ID = '1um-dapEVFBAh0p0ZU6ZAqC8-2KJBcanc';
export const DEFAULT_BRAND_LOGO = '/logo.png';

/**
 * Normalizes any image URL, converting Google Drive share links into direct embed URLs
 */
export const normalizeLogoUrl = (url?: string | null): string => {
  if (!url || typeof url !== 'string' || !url.trim()) return DEFAULT_BRAND_LOGO;
  const trimmed = url.trim();
  const driveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/) ||
                     trimmed.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/) ||
                     trimmed.match(/drive\.google\.com\/uc\?.*id=([a-zA-Z0-9_-]+)/) ||
                     trimmed.match(/googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/) ||
                     trimmed.match(/drive\.google\.com\/thumbnail\?id=([a-zA-Z0-9_-]+)/);
  if (driveMatch && driveMatch[1]) {
    // If it's the primary app logo, prefer the local asset for 100% instant loading
    if (driveMatch[1] === GOOGLE_DRIVE_LOGO_ID) {
      return '/logo.png';
    }
    return `https://lh3.googleusercontent.com/d/${driveMatch[1]}`;
  }
  return trimmed;
};

export interface BrandLogoProps {
  logoUrl?: string | null;
  companyName?: string;
  tagline?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'symbol' | 'horizontal' | 'vertical';
  theme?: 'dark' | 'light' | 'auto';
  primaryColor?: string;
  secondaryColor?: string;
  className?: string;
  showSubtitle?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  logoUrl,
  companyName = 'NOVA BUSINESS SUITE',
  tagline = 'Suite de Control Empresarial & Financiero',
  size = 'md',
  variant = 'horizontal',
  theme = 'auto',
  primaryColor = '#0284C7',
  secondaryColor = '#06B6D4',
  className = '',
  showSubtitle = true
}) => {
  const [imageError, setImageError] = useState(false);
  const [fallbackAttempt, setFallbackAttempt] = useState(0);

  const sanitizedInputLogo = React.useMemo(() => {
    if (!logoUrl) return DEFAULT_BRAND_LOGO;
    if (logoUrl.startsWith('data:image/') || logoUrl.includes('chameleon')) {
      return DEFAULT_BRAND_LOGO;
    }
    return logoUrl;
  }, [logoUrl]);

  const effectiveLogoUrl = sanitizedInputLogo || DEFAULT_BRAND_LOGO;
  const normalizedUrl = normalizeLogoUrl(effectiveLogoUrl);

  // Extract file ID if Google Drive
  const driveMatch = normalizedUrl.match(/drive\.google\.com\/thumbnail\?id=([a-zA-Z0-9_-]+)/) ||
                     normalizedUrl.match(/googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/) ||
                     normalizedUrl.match(/([a-zA-Z0-9_-]{25,})/);
  const driveFileId = driveMatch ? driveMatch[1] : GOOGLE_DRIVE_LOGO_ID;

  // Ordered fallback sources: prefer local high-res asset first, then drive CDN
  const fallbackSources = [
    '/logo.png',
    normalizedUrl,
    `https://lh3.googleusercontent.com/d/${driveFileId}`,
    `https://drive.google.com/thumbnail?id=${driveFileId}&sz=w1000`,
    `https://drive.usercontent.google.com/download?id=${driveFileId}&export=download`
  ];

  const currentSrc = fallbackSources[fallbackAttempt] || '/logo.png';

  // Compute initials from company name (e.g., "NOVA BUSINESS SUITE" -> "NOVA")
  const getInitials = (name: string): string => {
    if (!name) return 'NOVA';
    const upper = name.trim().toUpperCase();
    if (upper.includes('NOVA')) return 'NOVA';
    const words = upper.split(/\s+/);
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return upper.slice(0, 4);
  };

  // Sanitize legacy name variations to "NOVA BUSINESS SUITE"
  const displayCompanyName = React.useMemo(() => {
    if (!companyName) return 'NOVA BUSINESS SUITE';
    const trimmed = companyName.trim();
    if (
      /NOVA\s+BUS+INES+\s+CONTROL\s+SUITE/i.test(trimmed) ||
      /NOVA\s+BUSINESS\s+CONTROL\s+SUITE/i.test(trimmed) ||
      /NOVA\s+BUSINESS\s+CONTROL/i.test(trimmed)
    ) {
      return 'NOVA BUSINESS SUITE';
    }
    return trimmed;
  }, [companyName]);

  const displayTagline = React.useMemo(() => {
    if (!tagline) return 'Suite de Control Empresarial & Financiero';
    if (
      tagline === 'Publicidad Gráfica & Control Empresarial' &&
      (/NOVA/i.test(displayCompanyName) || !displayCompanyName)
    ) {
      return 'Suite de Control Empresarial & Financiero';
    }
    return tagline;
  }, [tagline, displayCompanyName]);

  const initials = getInitials(displayCompanyName);

  // Size dimensions
  const sizeMap = {
    xs: { box: 'w-7 h-7', text: 'text-xs', subtext: 'text-[9px]', iconText: 'text-[9px]', px: 28 },
    sm: { box: 'w-10 h-10', text: 'text-xs', subtext: 'text-[10px]', iconText: 'text-[10px]', px: 40 },
    md: { box: 'w-12 h-12', text: 'text-sm', subtext: 'text-[11px]', iconText: 'text-xs', px: 48 },
    lg: { box: 'w-16 h-16', text: 'text-lg', subtext: 'text-xs', iconText: 'text-sm', px: 64 },
    xl: { box: 'w-24 h-24', text: 'text-2xl', subtext: 'text-sm', iconText: 'text-lg', px: 96 }
  };

  const currentSize = sizeMap[size] || sizeMap.md;

  // Render emblem (when no custom image or when all image sources fail)
  const renderEmblem = () => {
    return (
      <div
        className={`${currentSize.box} rounded-2xl relative flex items-center justify-center shrink-0 shadow-lg overflow-hidden transition-transform duration-200 group-hover:scale-105 border border-white/20`}
        style={{
          background: `linear-gradient(135deg, ${primaryColor} 0%, #1E3A8A 50%, ${secondaryColor} 100%)`,
          boxShadow: `0 8px 24px -4px ${primaryColor}50`
        }}
      >
        {/* Subtle geometric star/nova grid */}
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 w-full h-full opacity-40 mix-blend-overlay pointer-events-none"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle cx="50" cy="50" r="38" stroke="white" strokeWidth="4" strokeDasharray="6 4" />
          <path d="M50 8 L50 92 M8 50 L92 50" stroke="white" strokeWidth="4" strokeLinecap="round" />
          <polygon points="50,15 62,38 85,50 62,62 50,85 38,62 15,50 38,38" fill="white" fillOpacity="0.25" />
        </svg>

        {/* Brand Monogram Initials */}
        <span className={`relative z-10 font-black text-white tracking-widest ${currentSize.iconText} drop-shadow-md select-none`}>
          {initials}
        </span>

        {/* Gloss highlight overlay */}
        <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/35 to-transparent pointer-events-none rounded-t-2xl" />
      </div>
    );
  };

  // Render logo icon (either custom image or vector emblem)
  const renderIcon = () => {
    if (!imageError) {
      return (
        <div
          className={`${currentSize.box} rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-white/10 p-1 flex items-center justify-center shrink-0 shadow-sm overflow-hidden`}
        >
          <img
            src={currentSrc}
            alt={displayCompanyName}
            referrerPolicy="no-referrer"
            loading="eager"
            className="w-full h-full object-contain filter drop-shadow-xs"
            onError={() => {
              if (fallbackAttempt + 1 < fallbackSources.length) {
                setFallbackAttempt(prev => prev + 1);
              } else {
                setImageError(true);
              }
            }}
          />
        </div>
      );
    }
    return renderEmblem();
  };

  if (variant === 'symbol') {
    return (
      <div className={`inline-flex items-center justify-center ${className}`}>
        {renderIcon()}
      </div>
    );
  }

  // Text color based on theme
  const getTitleColor = () => {
    if (theme === 'dark') return 'text-white';
    if (theme === 'light') return 'text-slate-900';
    return 'text-slate-900 dark:text-white';
  };

  const getSubtitleColor = () => {
    if (theme === 'dark') return 'text-slate-300';
    if (theme === 'light') return 'text-slate-500';
    return 'text-slate-500 dark:text-slate-400';
  };

  if (variant === 'vertical') {
    return (
      <div className={`flex flex-col items-center text-center gap-2 ${className}`}>
        {renderIcon()}
        <div>
          <h2 className={`font-extrabold tracking-tight uppercase ${getTitleColor()} ${currentSize.text}`}>
            {displayCompanyName}
          </h2>
          {showSubtitle && displayTagline && (
            <p className={`font-medium tracking-wide ${getSubtitleColor()} ${currentSize.subtext}`}>
              {displayTagline}
            </p>
          )}
        </div>
      </div>
    );
  }

  // Horizontal variant (default)
  return (
    <div className={`flex items-center gap-2.5 overflow-hidden ${className}`}>
      {renderIcon()}
      <div className="min-w-0 flex-1">
        <span className={`font-extrabold tracking-tight block truncate uppercase ${getTitleColor()} ${currentSize.text} leading-tight`}>
          {displayCompanyName}
        </span>
        {showSubtitle && displayTagline && (
          <span
            className={`font-semibold tracking-wider block truncate ${getSubtitleColor()} ${currentSize.subtext} leading-tight mt-0.5`}
          >
            {displayTagline}
          </span>
        )}
      </div>
    </div>
  );
};
