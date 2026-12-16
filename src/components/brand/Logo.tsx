/**
 * The AmanahVault mark, using the original logo artwork (public/brand) at every size.
 */
const ART = { src: '/brand/logo-mark.svg', ratio: 611.94 / 524 }

export function BrandMark({ size = 32, className }: { size?: number; className?: string }) {
  const art = ART
  return (
    <img
      src={art.src}
      alt="AmanahVault"
      width={size}
      height={Math.round(size * art.ratio)}
      className={className}
      draggable={false}
      style={{ display: 'block' }}
    />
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
