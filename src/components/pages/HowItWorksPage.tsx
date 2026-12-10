import { motion } from 'framer-motion'
import { PlusCircle, Send, CheckCircle2, Zap, BookOpen, Shield } from 'lucide-react'
import { chainName } from '@/utils'
import { TiltCard } from '../TiltCard'

const STEPS = [
  { icon: PlusCircle,   accent: 'blue' as const,   title: 'Create a vault',
    desc: 'Call createVault() with your beneficiary addresses, their percentage shares (must total 100%), your check-in interval and a release delay.' },
  { icon: Send,         accent: 'teal' as const,   title: 'Deposit USDC',
    desc: 'Approve and deposit any amount of USDC. The balance is tracked per vault, no pooling and no mixing. You can deposit multiple times.' },
  { icon: CheckCircle2, accent: 'purple' as const, title: 'Check in before your deadline',
    desc: 'Call checkIn() at any point before the period expires. Any check-in restarts the full timer. If the entire period passes with no check-in, anyone can start a release, but only listed beneficiaries can claim funds.' },
  { icon: Zap,          accent: 'blue' as const,   title: 'Start release (step 1 of 2)',
    desc: 'Once overdue, anyone can call startRelease(). The owner then has the release delay window, set at vault creation, to cancel by checking in. The caller receives nothing.' },
  { icon: Zap,          accent: 'purple' as const, title: 'Finalize release (step 2 of 2)',
    desc: 'After the release delay expires with no cancellation, anyone can call finalizeRelease() to permanently allocate funds to beneficiaries. This is irreversible. The caller receives nothing.' },
  { icon: BookOpen,     accent: 'teal' as const,   title: 'Claim your share',
    desc: 'Each beneficiary independently calls claim() to pull their USDC. There is no admin key, so no one can freeze or redirect funds once the vault is created.' },
  { icon: Shield,       accent: 'blue' as const,   title: 'Withdraw (owner only)',
    desc: 'While the vault is active and not yet released, the owner can withdraw the balance at any time using withdraw().' },
]

export function HowItWorksPage() {
  return (
    <div style={{ maxWidth: 760 }}>
      <span className="eyebrow"><span className="dot" /> Protocol</span>
      <h2
        className="display"
        style={{ margin: '14px 0 8px', fontSize: 'clamp(1.7rem, 4vw, 2.4rem)', fontWeight: 800, color: '#f4f8ff', letterSpacing: '-0.03em' }}
      >
        How <span className="grad-brand">AmanahVault</span> works
      </h2>
      <p style={{ fontSize: 14, color: '#8fa6c4', marginBottom: 26, lineHeight: 1.7, maxWidth: 560 }} className="text-pretty">
        A non-custodial, multi-tenant USDC vault on {chainName()}. No admin keys, no upgradeability, no proxies.
      </p>

      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          aria-hidden="true"
          style={{
            position: 'absolute', left: 33, top: 24, bottom: 24, width: 2, borderRadius: 2,
            background: 'linear-gradient(180deg, rgba(52,224,196,0.5), rgba(59,130,246,0.35), rgba(109,69,242,0.5))',
          }}
        />
        {STEPS.map(({ icon: Icon, accent, title, desc }, i) => (
          <motion.div
            key={title}
            initial={{ opacity: 0, x: -14 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.45, delay: 0.04 * i }}
          >
            <TiltCard accent={accent}>
              <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                <div
                  style={{
                    position: 'relative', flexShrink: 0, width: 46, height: 46, borderRadius: 14, display: 'grid', placeItems: 'center',
                    background: 'linear-gradient(135deg, rgba(52,224,196,0.18), rgba(109,69,242,0.26))',
                    border: '1px solid rgba(120,160,255,0.28)',
                  }}
                >
                  <Icon size={20} color="#a9cbff" />
                  <span
                    className="mono"
                    style={{
                      position: 'absolute', top: -7, right: -7, width: 20, height: 20, borderRadius: '50%',
                      display: 'grid', placeItems: 'center', fontSize: 10, fontWeight: 700, color: '#fff',
                      background: 'linear-gradient(135deg,#3b82f6,#6d45f2)',
                    }}
                  >
                    {i + 1}
                  </span>
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: '#f4f8ff', marginBottom: 5 }}>{title}</div>
                  <p style={{ margin: 0, fontSize: 13.5, color: '#8fa6c4', lineHeight: 1.7 }} className="text-pretty">{desc}</p>
                </div>
              </div>
            </TiltCard>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
