import { motion } from 'framer-motion'

const STAGES = [
  { title: 'Active',          color: '#34d399', text: 'The owner checks in and the timer restarts.' },
  { title: 'Overdue',         color: '#f87171', text: 'A full period passed with no check-in.' },
  { title: 'Release pending', color: '#fb923c', text: 'Anyone can start it. The owner can cancel by checking in.' },
  { title: 'Released',        color: '#60a5fa', text: 'Finalized. Beneficiaries claim their share.' },
]

/** Four-stage vault lifecycle. The connector draws and the nodes pop in when scrolled into view. */
export function LifecycleStrip() {
  return (
    <section style={{ marginBottom: 48 }}>
      <h2 className="display" style={{ fontSize: 22, fontWeight: 700, color: '#f4f8ff', margin: '0 0 6px', letterSpacing: '-0.02em' }}>
        Vault lifecycle
      </h2>
      <p style={{ margin: '0 0 22px', fontSize: 13.5, color: '#8fa6c4' }}>Every vault moves through the same four states.</p>

      <div style={{ position: 'relative' }}>
        {/* Connector line */}
        <div
          aria-hidden="true"
          className="lifecycle-line"
          style={{ position: 'absolute', left: '6%', right: '6%', top: 19, height: 2, background: 'rgba(120,160,255,0.14)', borderRadius: 2, overflow: 'hidden' }}
        >
          <motion.div
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
            style={{ height: '100%', transformOrigin: 'left center', background: 'linear-gradient(90deg,#34d399,#f87171,#fb923c,#60a5fa)' }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 18, position: 'relative' }}>
          {STAGES.map((s, i) => (
            <motion.div
              key={s.title}
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.55, delay: 0.18 * i, ease: [0.22, 1, 0.36, 1] }}
              style={{ textAlign: 'center' }}
            >
              <motion.span
                initial={{ scale: 0.4 }}
                whileInView={{ scale: 1 }}
                viewport={{ once: true }}
                transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.18 * i }}
                style={{
                  display: 'inline-grid', placeItems: 'center', width: 40, height: 40, borderRadius: '50%',
                  background: `radial-gradient(circle at 35% 30%, ${s.color}55, rgba(8,14,34,0.95) 70%)`,
                  border: `1.5px solid ${s.color}`,
                  boxShadow: `0 0 22px ${s.color}55`,
                  color: s.color, fontWeight: 800, fontSize: 14,
                }}
              >
                {i + 1}
              </motion.span>
              <div style={{ margin: '12px 0 4px', fontSize: 15, fontWeight: 700, color: '#f4f8ff' }}>{s.title}</div>
              <p style={{ margin: '0 auto', maxWidth: 220, fontSize: 12.5, lineHeight: 1.6, color: '#8fa6c4' }} className="text-pretty">
                {s.text}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
