import { useId } from 'react'

/**
 * The AmanahVault mark: a shield around a dial with a check. Drawn as vectors so it stays sharp at
 * any size. Small sizes use a heavier, simpler version so the details do not blur.
 */
export function BrandMark({ size = 32, className }: { size?: number; className?: string }) {
  const id = `amanah-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const small = size < 44
  return (
    <svg
      width={size} height={Math.round((size * 620) / 552)} viewBox="236 196 552 620" fill="none"
      className={className} role="img" aria-label="AmanahVault"
    >
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="744" y1="232" x2="290" y2="800">
          <stop offset="0" stopColor="#38dcc4" />
          <stop offset="0.5" stopColor="#4a86e0" />
          <stop offset="1" stopColor="#5a3fe0" />
        </linearGradient>
      </defs>
      {small ? (
        <g stroke={`url(#${id})`} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path strokeWidth="52" d="M512 236 C440 288 352 320 284 326 L284 440 C284 636 402 738 512 792 C622 738 740 636 740 440 L740 326 C672 320 584 288 512 236 Z" />
          <circle strokeWidth="46" cx="512" cy="520" r="92" />
          <path strokeWidth="48" d="M456 506 L506 556 L650 372" />
        </g>
      ) : (
        <g stroke={`url(#${id})`} strokeWidth="30" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M512 232 C440 284 352 316 280 322 L280 440 C280 640 400 742 512 798 C624 742 744 640 744 440 L744 322 C672 316 584 284 512 232 Z" />
          <circle cx="512" cy="512" r="83" />
          <path d="M468 498 L510 540 L638 382" />
          <circle cx="512" cy="512" r="166" strokeWidth="26" strokeLinecap="butt" strokeDasharray="82.2 50" strokeDashoffset="107.2" />
          <g strokeWidth="28">
            <path d="M512 372 L512 320" /><path d="M611 413 L648 376" /><path d="M652 512 L704 512" /><path d="M611 611 L648 648" />
            <path d="M512 652 L512 704" /><path d="M413 611 L376 648" /><path d="M372 512 L320 512" /><path d="M413 413 L376 376" />
          </g>
        </g>
      )}
    </svg>
  )
}

/** The mark with the AmanahVault name beside it, as in the horizontal logo. */
export function Logo({ size = 34, wordmark = true }: { size?: number; wordmark?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: Math.round(size * 0.32) }}>
      <BrandMark size={size} />
      {wordmark && (
        <span style={{ fontFamily: "'DM Sans', system-ui, sans-serif", fontWeight: 700, fontSize: Math.round(size * 0.52), letterSpacing: '-0.02em', color: '#fff', lineHeight: 1 }}>
          AmanahVault
        </span>
      )}
    </span>
  )
}
