/** Draws a vault certificate as a PNG, so it can be saved or shared as a picture. */

export interface CertificateData {
  vaultId: string
  network: string
  status: string
  balance: string
  period: string
  releaseDelay: string
  lastCheckIn: string
  owner: string
  beneficiaries: { label: string; share: string }[]
  contract: string
  link: string | null
  qrDataUrl: string | null
  readAt: string
}

const W = 1080
const FONT = "'DM Sans', system-ui, sans-serif"

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function round(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export async function renderCertificatePng(d: CertificateData): Promise<Blob | null> {
  await document.fonts.ready
  const rows: [string, string][] = [
    ['Network', d.network], ['Balance', `${d.balance} USDC`], ['Check-in every', d.period],
    ['Release delay', d.releaseDelay], ['Last check-in', d.lastCheckIn], ['Owner', d.owner],
  ]
  const benH = Math.max(1, d.beneficiaries.length) * 52
  const H = 600 + rows.length * 62 + 90 + benH + 330
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#0b1230'); bg.addColorStop(1, '#070b1c')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(W * 0.85, 0, 0, W * 0.85, 0, 620)
  glow.addColorStop(0, 'rgba(51,185,194,0.22)'); glow.addColorStop(1, 'rgba(51,185,194,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  const edge = ctx.createLinearGradient(0, 0, W, 0)
  edge.addColorStop(0, '#4D49D5'); edge.addColorStop(1, '#33B9C2')
  ctx.strokeStyle = edge
  ctx.lineWidth = 4
  round(ctx, 30, 30, W - 60, H - 60, 36)
  ctx.stroke()

  const logo = await loadImage('/brand/logo-mark.svg')
  if (logo) ctx.drawImage(logo, 80, 80, 112, Math.round(112 * 611.94 / 524))
  ctx.fillStyle = '#ffffff'
  ctx.font = `700 52px ${FONT}`
  ctx.fillText('AmanahVault', 220, 150)
  ctx.fillStyle = '#9db6d6'
  ctx.font = `500 30px ${FONT}`
  ctx.fillText('Vault certificate', 220, 196)

  ctx.fillStyle = '#ffffff'
  ctx.font = `800 120px ${FONT}`
  ctx.fillText(`Vault #${d.vaultId}`, 80, 400)
  ctx.font = `700 28px ${FONT}`
  ctx.fillStyle = '#33B9C2'
  ctx.fillText(d.status.toUpperCase(), 84, 460)

  let y = 540
  for (const [k, v] of rows) {
    ctx.fillStyle = '#7f98b8'
    ctx.font = `500 28px ${FONT}`
    ctx.fillText(k, 80, y)
    ctx.fillStyle = '#eef4ff'
    ctx.font = `600 32px ${FONT}`
    ctx.textAlign = 'right'
    ctx.fillText(v, W - 80, y)
    ctx.textAlign = 'left'
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(80, y + 24); ctx.lineTo(W - 80, y + 24); ctx.stroke()
    y += 62
  }

  y += 40
  ctx.fillStyle = '#7f98b8'
  ctx.font = `600 26px ${FONT}`
  ctx.fillText('BENEFICIARIES', 80, y)
  y += 50
  for (const b of d.beneficiaries) {
    ctx.fillStyle = '#eef4ff'
    ctx.font = `600 32px ${FONT}`
    ctx.fillText(b.label, 80, y)
    ctx.fillStyle = '#34d399'
    ctx.textAlign = 'right'
    ctx.fillText(b.share, W - 80, y)
    ctx.textAlign = 'left'
    y += 52
  }

  y += 50
  if (d.qrDataUrl) {
    const qr = await loadImage(d.qrDataUrl)
    if (qr) {
      ctx.fillStyle = '#ffffff'
      round(ctx, 80, y, 232, 232, 20)
      ctx.fill()
      ctx.drawImage(qr, 92, y + 12, 208, 208)
    }
  }
  ctx.fillStyle = '#9db6d6'
  ctx.font = `500 26px ${FONT}`
  ctx.fillText(d.link ? 'Scan or open to see this vault:' : 'Open Amanah Vault, Vault Lookup:', 340, y + 70)
  ctx.fillStyle = '#eef4ff'
  ctx.font = `600 28px ${FONT}`
  ctx.fillText(d.link ? d.link.replace('https://', '') : `vault #${d.vaultId}`, 340, y + 116)
  ctx.fillStyle = '#7f98b8'
  ctx.font = `500 22px ${FONT}`
  ctx.fillText(`Contract ${d.contract}`, 340, y + 164)
  ctx.fillText(`Read from the chain on ${d.readAt}`, 340, y + 200)

  ctx.fillStyle = '#6a849f'
  ctx.font = `500 22px ${FONT}`
  ctx.fillText('Shows what the vault contract says at that moment. Not a legal document.', 80, H - 70)

  return new Promise(resolve => canvas.toBlob(b => resolve(b), 'image/png'))
}
