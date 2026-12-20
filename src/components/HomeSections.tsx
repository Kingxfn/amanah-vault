import {
  ArrowLeftRight, ArrowRight, Gift, HeartPulse, History, Hourglass, Lock, PlusCircle, Search, ShieldCheck, Vault, Wallet,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Page } from './nav'

type Icon = LucideIcon

const iconBox: React.CSSProperties = {
  width: 44, height: 44, borderRadius: 14, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  background: 'linear-gradient(135deg, rgba(77,73,213,0.45), rgba(51,185,194,0.35))', border: '1px solid rgba(255,255,255,0.16)',
}

export function SectionTitle({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div style={{ maxWidth: 640 }}>
      <div className="eyebrow">{eyebrow}</div>
      <h2 className="display" style={{ fontSize: 'clamp(26px, 3.4vw, 36px)', fontWeight: 700, color: '#fff', margin: '8px 0 0', lineHeight: 1.15 }}>{title}</h2>
      {text && <p style={{ fontSize: 15, lineHeight: 1.65, color: '#8aa3c2', margin: '10px 0 0' }}>{text}</p>}
    </div>
  )
}

const FEATURES: { icon: Icon; title: string; text: string; go?: Page; cta?: string }[] = [
  { icon: PlusCircle, title: 'Create a vault', text: 'Name your beneficiaries, split the shares to 100 percent, and choose how often you check in and how long your release delay window is.', go: 'create', cta: 'Create' },
  { icon: HeartPulse, title: 'Check in', text: 'One check-in restarts the whole timer. Save a calendar reminder so you never forget.', go: 'vaults', cta: 'Open vaults' },
  { icon: Hourglass, title: 'Release delay window', text: 'Your safety net. When a check-in is missed and a release starts, this window counts down. Check in during it and the release is cancelled.', go: 'howto', cta: 'See how' },
  { icon: History, title: 'Full history', text: 'Every deposit, withdrawal, check-in and claim, with its date and time, read straight from the chain.', go: 'vaults', cta: 'See history' },
  { icon: Gift, title: 'Inheritance for beneficiaries', text: 'Named in a vault? See every vault that lists you, and claim only your own share once it is released.', go: 'inherit', cta: 'Open' },
  { icon: ArrowLeftRight, title: 'Swap across chains', text: 'Move any token from any chain into USDC on Arc. See balances, dollar value, fees and the minimum you receive first.', go: 'swap', cta: 'Swap' },
  { icon: Search, title: 'Lookup and share', text: 'Open any vault by its number, and share one link so your family can find it without typing anything.', go: 'release', cta: 'Lookup' },
  { icon: Wallet, title: 'Your own wallet', text: 'Works with MetaMask, OKX and other browser wallets. You sign every action yourself.' },
  { icon: Lock, title: 'No keys, no upgrades', text: 'No admin keys, no upgrades, and no yield. Funds sit in the contract and only its rules decide who gets what.' },
]

export function FeatureGrid({ onNavigate }: { onNavigate: (p: Page) => void }) {
  return (
    <section className="space-y-6">
      <SectionTitle eyebrow="What you get" title="Everything you need to protect your USDC." text="Simple for you, clear for the people you trust, and fair to everyone." />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {FEATURES.map((f, i) => {
          const inner: ReactNode = (
            <>
              <span style={iconBox}><f.icon size={20} color="#e7f7fb" /></span>
              <div className="display" style={{ fontSize: 18, fontWeight: 700, color: '#fff', marginTop: 14 }}>{f.title}</div>
              <p style={{ fontSize: 13.5, lineHeight: 1.65, color: '#8aa3c2', margin: '8px 0 0', flex: 1 }}>{f.text}</p>
              {f.cta && <span className="eyebrow" style={{ color: '#5eead4', display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 14 }}>{f.cta} <ArrowRight size={13} /></span>}
            </>
          )
          const style = { display: 'flex', flexDirection: 'column', textAlign: 'left', color: 'inherit', fontFamily: 'inherit', animationDelay: `${i * 0.05}s` } as const
          return f.go
            ? <button key={f.title} type="button" onClick={() => onNavigate(f.go as Page)} className="card card-blue lift rise-in" style={{ ...style, cursor: 'pointer' }}>{inner}</button>
            : <div key={f.title} className="card card-blue rise-in" style={style}>{inner}</div>
        })}
      </div>
    </section>
  )
}

const STEPS: { icon: Icon; title: string; text: string }[] = [
  { icon: Vault, title: 'Create and fund', text: 'Pick beneficiaries and shares, set the check-in period and the release delay window, and deposit USDC.' },
  { icon: HeartPulse, title: 'Check in', text: 'Each check-in restarts the timer. While you check in, nothing moves.' },
  { icon: Hourglass, title: 'Release delay window', text: 'If a full period passes, a release can start and the window counts down. Check in during it to cancel.' },
  { icon: Gift, title: 'Beneficiaries claim', text: 'If the window ends with no check-in, the release is final and each beneficiary claims their own share.' },
]

export function HowFlow() {
  return (
    <section className="space-y-6">
      <SectionTitle eyebrow="How it works" title="Four steps, no middleman." />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4" style={{ position: 'relative' }}>
        {STEPS.map((s, i) => (
          <div key={s.title} className="card card-teal rise-in" style={{ animationDelay: `${i * 0.08}s` }}>
            <div className="flex items-center justify-between">
              <span style={iconBox}><s.icon size={20} color="#e7f7fb" /></span>
              <span className="display tabular-nums" style={{ fontSize: 34, fontWeight: 800, color: 'rgba(255,255,255,0.10)' }}>0{i + 1}</span>
            </div>
            <div className="display" style={{ fontSize: 18, fontWeight: 700, color: '#fff', marginTop: 14 }}>{s.title}</div>
            <p style={{ fontSize: 13.5, lineHeight: 1.65, color: '#8aa3c2', margin: '8px 0 0' }}>{s.text}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

const ROLES: { icon: Icon; who: string; can: string[] }[] = [
  { icon: Vault, who: 'Owner', can: ['Create a vault and set the rules', 'Deposit, withdraw and check in', 'Change beneficiaries before a release is final'] },
  { icon: Gift, who: 'Beneficiary', can: ['See every vault that names you', 'Claim your own share after a release', 'Nobody can claim for you or take your share'] },
  { icon: ShieldCheck, who: 'Anyone else', can: ['Deposit into a vault', 'Start or finish a release when it is due', 'Receives nothing for doing so'] },
]

export function Roles() {
  return (
    <section className="space-y-6">
      <SectionTitle eyebrow="Who does what" title="Clear roles, fixed in the contract." />
      <div className="grid md:grid-cols-3 gap-4">
        {ROLES.map(r => (
          <div key={r.who} className="card card-purple">
            <div className="flex items-center gap-3"><span style={iconBox}><r.icon size={20} color="#e7f7fb" /></span><div className="display" style={{ fontSize: 20, fontWeight: 700, color: '#fff' }}>{r.who}</div></div>
            <ul style={{ listStyle: 'none', margin: '14px 0 0', padding: 0, display: 'grid', gap: 9 }}>
              {r.can.map(c => (
                <li key={c} style={{ display: 'flex', gap: 9, fontSize: 13.5, color: '#9db6d6', lineHeight: 1.5 }}>
                  <span style={{ width: 6, height: 6, borderRadius: 2, background: '#33B9C2', marginTop: 7, flexShrink: 0, transform: 'rotate(45deg)' }} />{c}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

const FAQ: [string, string][] = [
  ['What if I forget to check in?', 'Nothing moves at once. After a full check-in period passes, anyone can start a release, and your release delay window begins. If you check in before that window ends, the release is cancelled. Only if the window ends with no check-in does it become final.'],
  ['What is the release delay window?', 'A second timer that you choose when you create the vault, up to 30 days. It is your time to cancel. A longer window gives you more time to notice a release and stop it.'],
  ['How do I claim as a beneficiary?', 'Connect the wallet the owner listed and open Inheritance. When the release is final, press Claim my share and confirm in your wallet. Keep a little USDC in that wallet for the network fee.'],
  ['Who can claim the money?', 'Only the beneficiaries you list, and each one claims only their own share. Anyone can start or finish a release, but they receive nothing for it.'],
  ['Can I take my money back or change who gets it?', 'Yes, while the vault is active and until a release is final. You can withdraw, check in, and update beneficiaries and shares.'],
  ['Which coin does it hold, and what are the fees?', 'USDC only. On Arc the network fee is paid in USDC too, so keep a little USDC in the wallet that signs. There is no yield and no interest.'],
]

export function Faq() {
  return (
    <section className="space-y-6">
      <SectionTitle eyebrow="Questions" title="Good to know before you start." />
      <div className="grid md:grid-cols-2 gap-3 items-start">
        {FAQ.map(([q, a]) => (
          <details key={q} className="card" style={{ padding: '1rem 1.25rem', cursor: 'pointer' }}>
            <summary style={{ fontWeight: 600, color: '#fff', fontSize: 15, listStyle: 'none' }}>{q}</summary>
            <p style={{ fontSize: 14, lineHeight: 1.7, color: '#8aa3c2', margin: '10px 0 0' }}>{a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

const TIMERS: { n: string; icon: Icon; title: string; tag: string; text: string; color: string; bar: number }[] = [
  { n: '1', icon: HeartPulse, title: 'Check-in period', tag: 'How often you check in', text: 'You choose it when you create the vault. Every check-in restarts it from the beginning. While it runs, nothing can happen to your vault.', color: '#34d399', bar: 0.62 },
  { n: '2', icon: Hourglass, title: 'Release delay window', tag: 'Your time to cancel', text: 'Also your choice, up to 30 days. It starts counting when a release is started after the first timer ends. Check in before it ends and the release is cancelled.', color: '#fb923c', bar: 0.35 },
]

export function TwoTimers() {
  return (
    <section className="space-y-6">
      <SectionTitle eyebrow="The idea" title="Two timers protect you." text="Missing a check-in does not move your money at once. The release delay window gives you a second chance." />
      <div className="grid md:grid-cols-[1fr_auto_1fr] gap-4 items-stretch">
        {TIMERS.map((c, i) => (
          <div key={c.title} style={{ display: 'contents' }}>
            <div className="card card-blue">
              <div className="flex items-center gap-3">
                <span style={iconBox}><c.icon size={20} color="#e7f7fb" /></span>
                <div>
                  <div className="eyebrow" style={{ color: c.color }}>Timer {c.n}</div>
                  <div className="display" style={{ fontSize: 20, fontWeight: 700, color: '#fff' }}>{c.title}</div>
                </div>
              </div>
              <p style={{ fontSize: 14, lineHeight: 1.7, color: '#8aa3c2', margin: '14px 0' }}>{c.text}</p>
              <div style={{ height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                <div style={{ width: `${c.bar * 100}%`, height: '100%', borderRadius: 999, background: c.color }} />
              </div>
              <div className="eyebrow" style={{ marginTop: 8, fontSize: 10 }}>{c.tag}</div>
            </div>
            {i === 0 && (
              <div className="hidden md:flex items-center justify-center" aria-hidden="true">
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, color: '#5eead4' }}>
                  <ArrowRight size={22} />
                  <span className="eyebrow" style={{ fontSize: 9, textAlign: 'center', maxWidth: 70 }}>when it ends</span>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
      <p style={{ fontSize: 14, color: '#8aa3c2', margin: 0 }}>
        If the window ends and you have not checked in, the release becomes final and each beneficiary can claim their own share.
      </p>
    </section>
  )
}

const CLAIM_STEPS: { icon: Icon; title: string; text: string }[] = [
  { icon: Search, title: 'Find your vault', text: 'Connect the wallet the owner listed. The Inheritance page shows every vault that names you. You can also open the link or the vault number the owner shared, in Lookup.' },
  { icon: Wallet, title: 'Keep a little USDC for fees', text: 'On Arc the network fee is paid in USDC, so keep a small balance in the same wallet. The Inheritance page tells you if it is empty.' },
  { icon: Hourglass, title: 'Wait for the release', text: 'While the owner checks in, there is nothing to do. If a check-in is missed, a release can start, and the owner has their delay window to cancel it.' },
  { icon: ShieldCheck, title: 'Finalize it', text: 'When the window ends with no check-in, anyone, including you, can press Finalize release in Lookup. That makes the release final.' },
  { icon: Gift, title: 'Claim your share', text: 'Open Inheritance and press Claim my share, then confirm in your wallet. Only you can claim your share, and nobody can take it.' },
  { icon: ArrowLeftRight, title: 'Use your USDC', text: 'It arrives in your own wallet. Keep it, send it, or use Swap to move it into another token or chain.' },
]

const STATUSES: [string, string][] = [
  ['Active', '#34d399'], ['Check in soon', '#facc15'], ['Overdue', '#f87171'], ['Release pending', '#fb923c'], ['Ready to finalize', '#a78bfa'], ['Released', '#94a3b8'],
]

export function ClaimGuide({ onNavigate }: { onNavigate: (p: Page) => void }) {
  return (
    <section className="space-y-6">
      <SectionTitle eyebrow="For beneficiaries" title="How you claim your share." text="From finding the vault to holding your USDC, here is every step." />
      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-5 items-start">
        <div className="card card-blue" style={{ padding: '1.5rem' }}>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 0 }}>
            {CLAIM_STEPS.map((s, i) => (
              <li key={s.title} style={{ display: 'grid', gridTemplateColumns: '44px 1fr', gap: 16, position: 'relative', paddingBottom: i === CLAIM_STEPS.length - 1 ? 0 : 22 }}>
                {i < CLAIM_STEPS.length - 1 && <span aria-hidden="true" style={{ position: 'absolute', left: 21, top: 46, bottom: 2, width: 2, background: 'linear-gradient(180deg, rgba(77,73,213,0.7), rgba(51,185,194,0.25))' }} />}
                <span style={{ ...iconBox, position: 'relative' }}><s.icon size={20} color="#e7f7fb" /></span>
                <div>
                  <div className="display" style={{ fontSize: 17, fontWeight: 700, color: '#fff' }}><span className="eyebrow" style={{ marginRight: 8, color: '#5eead4' }}>Step {i + 1}</span>{s.title}</div>
                  <p style={{ fontSize: 13.5, lineHeight: 1.65, color: '#8aa3c2', margin: '6px 0 0' }}>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-4">
          <div className="card card-teal space-y-3">
            <div className="display" style={{ fontSize: 17, fontWeight: 700, color: '#fff' }}>Where to click</div>
            <button type="button" className="btn-primary w-full" onClick={() => onNavigate('inherit')}>Open Inheritance <ArrowRight size={16} style={{ marginLeft: 8 }} /></button>
            <button type="button" className="btn-ghost w-full" onClick={() => onNavigate('release')}>Open Lookup (start or finalize a release)</button>
          </div>
          <div className="card card-purple space-y-3">
            <div className="display" style={{ fontSize: 17, fontWeight: 700, color: '#fff' }}>What the status means</div>
            <div className="flex flex-wrap gap-2">
              {STATUSES.map(([label, c]) => (
                <span key={label} style={{ fontSize: 12, fontWeight: 700, color: c, border: `1px solid ${c}55`, background: `${c}14`, borderRadius: 999, padding: '3px 11px' }}>{label}</span>
              ))}
            </div>
            <p style={{ fontSize: 13, lineHeight: 1.65, color: '#8aa3c2', margin: 0 }}>
              You get your listed share of the vault balance. Whoever starts or finalizes a release receives nothing for it.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
