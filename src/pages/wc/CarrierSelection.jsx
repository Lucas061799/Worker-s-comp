import { useState, useEffect } from 'react'
import { Tag, CarrierLogo, Modal, ModalButton } from '../../components/wc/primitives'

const BRAND_GRADIENT = 'linear-gradient(88.09deg, #5C2ED4 0.11%, #A614C3 63.8%)'

/* The roster, names and servicing detail are the prototype's. Clear Spring was
   this carrier's old name — the prototype calls it Berkshire Hathaway GUARD on
   the same `clearspring` id. The Hartford and Travelers appear in neither the
   prototype nor either BRD, so they are gone; Great American, Pie and
   ICW/Zenith were missing. Logos are the generic set we hold, reused as
   placeholders until real marks arrive. The order is the prototype's; the
   two marks that single a carrier out sit where the business wants them —
   the promotion on AmTrust, the recommendation on CNA. */
export const CARRIERS = [
  {
    id: 'pie',        name: 'Pie',
    sub: 'Direct bill only',
    tagline: 'Carrier-controlled turnaround',
    sla: '1 business day',
    own: 'Carrier-controlled turnaround',
    billing: 'Direct bill only',
    endorsementSla: '2 business days',
    why: 'Competitive where the class fits; underwriting reviews the risk.',
  },
  {
    id: 'amtrust',    name: 'AmTrust',
    sub: 'Agency bill only · +2% promo',
    tagline: 'Instant on eligible classes',
    promo: true,
    sla: 'Instant on eligible classes',
    /* The tile face shows the turnaround beside a 24px price, so the one
       carrier whose quote SLA is a sentence carries a face-length form of
       it too. Everything else fits as written. */
    slaShort: 'Instant',
    own: 'Turnaround in BTIS control',
    billing: 'Agency bill only',
    endorsementSla: '24 hrs',
    why: 'Instant on eligible classes; turnaround stays in BTIS control.',
  },
  {
    id: 'clearspring', name: 'Berkshire Hathaway GUARD',
    sub: 'Agency or direct bill',
    tagline: 'Same-day turnaround, held inside BTIS',
    sla: 'Same-day',
    own: 'Turnaround in BTIS control',
    billing: 'Agency or direct bill',
    endorsementSla: 'Same-day',
    why: 'Same-day service with turnaround in BTIS control.',
  },
  {
    id: 'cna',        name: 'CNA',
    sub: 'Agency bill · premium finance available',
    tagline: 'BTIS handles endorsements and billing end-to-end',
    /* Two marks, and they are not the same one. `serviced` is the market
       page's ribbon: BTIS runs the policy in-house. `reco` is the price
       card's highlight: of everything that came back, this is the one BTIS
       would put the risk on. CNA holds both — the reason for the second is
       the first. */
    serviced: true,
    reco: true,
    sla: '~2 hrs',
    own: 'BTIS handles endorsements + billing',
    billing: 'Agency bill · premium finance available',
    endorsementSla: 'Same-day (BTIS handled)',
    why: 'Fastest service path — everything stays inside BTIS control.',
  },
  {
    id: 'greatamerican', name: 'Great American',
    sub: 'Agency or direct bill',
    tagline: 'Same-day turnaround, held inside BTIS',
    sla: 'Same-day',
    own: 'Turnaround in BTIS control',
    billing: 'Agency or direct bill',
    endorsementSla: 'Same-day',
    why: 'Same-day service with turnaround in BTIS control.',
  },
  {
    id: 'employers',  name: 'Employers',
    sub: 'Direct bill only',
    tagline: 'Strong small-business appetite',
    sla: '1–2 business days',
    own: 'Carrier-controlled turnaround',
    billing: 'Direct bill only',
    endorsementSla: '3 business days',
    why: 'Strong small-business appetite; underwriting reviews the risk.',
  },
  {
    id: 'icwzenith',  name: 'ICW / Zenith',
    sub: 'Direct bill only',
    tagline: 'Carrier-controlled turnaround',
    sla: '2 business days',
    own: 'Carrier-controlled turnaround',
    billing: 'Direct bill only',
    endorsementSla: '3–5 business days',
    why: 'Combined ICW and Zenith appetite.',
  },
]

/* The prototype is careful here: this is a heads-up, not a nudge. Our version
   warned the promotion "won't apply", which reads as pressure to keep the
   carrier checked — theirs says plainly that removing them is the agent's call
   and affects nothing else. It names whichever carrier holds the promotion. */
function PromoModal({ carrier, onKeep, onUncheck }) {
  return (
    <Modal
      title={`Before you remove ${carrier.name}`}
      width={520}
      onDismiss={onKeep}
      footer={
        <>
          <ModalButton variant="ghost" onClick={onUncheck}>Remove {carrier.name} anyway</ModalButton>
          <ModalButton onClick={onKeep}>Keep {carrier.name}</ModalButton>
        </>
      }
    >
      <p className="text-[14px] text-gray-600 leading-relaxed">
        FYI: {carrier.name} is running <b className="text-navy">+2% commission</b> on CA artisan
        classes bound by Sept 30. This is informational only — removing them is entirely
        your call and doesn't affect other markets.
      </p>
    </Modal>
  )
}

export default function CarrierSelection({ formData, updateFormData, onGetIndication, onBack }) {
  const data = formData.carrierSelection || {}
  const checked = data.checked || Object.fromEntries(CARRIERS.map(c => [c.id, true]))

  const [showPromo, setShowPromo] = useState(false)
  // The carrier running the promotion, whose removal asks first.
  const promoCarrier = CARRIERS.find(c => c.promo)

  // Persist the default all-checked state so downstream screens see it.
  useEffect(() => {
    if (!data.checked) {
      updateFormData('carrierSelection', { checked })
    }
  }, [data.checked, checked, updateFormData])

  const toggle = (carrierId) => {
    if (carrierId === promoCarrier?.id && checked[carrierId]) {
      setShowPromo(true)
      return
    }
    updateFormData('carrierSelection', { checked: { ...checked, [carrierId]: !checked[carrierId] } })
  }
  const forceUncheckPromo = () => {
    updateFormData('carrierSelection', { checked: { ...checked, [promoCarrier.id]: false } })
    setShowPromo(false)
  }

  const selected = CARRIERS.filter(c => checked[c.id])

  return (
    <div className="w-full space-y-6">
      <p className="im-page-intro text-sm text-gray-500 -mt-2">
        All markets are checked by default — get your price indication, or uncheck any
        you'd like to skip.
      </p>

      {/* Tiles that are the mark and nothing else, so the logos are what the
          grid reads as — the servicing detail waits for the price cards.
          gap-y is larger than gap-x: the ribbons straddle the top border, so
          each row needs room to clear the card above it. */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-5">
        {CARRIERS.map(c => {
          const isChecked = !!checked[c.id]
          return (
            <div
              key={c.id}
              className="relative rounded-xl transition-all cursor-pointer group flex flex-col"
              /* Every card is checked by default, so a brand border on the
                 selected state painted the whole grid purple. The checkbox
                 already says which markets are in. */
              style={{
                background: 'white',
                border: '1.5px solid #E5E7EB',
              }}
              onClick={() => toggle(c.id)}
              onMouseEnter={e => {
                e.currentTarget.style.borderColor = 'rgba(124,58,237,0.55)'
              }}
              onMouseLeave={e => {
                e.currentTarget.style.borderColor = '#E5E7EB'
              }}
            >
              {/* Corner ribbon badges — straddle the top border of the
                  card so they read as "attached" tags instead of
                  floating inside. */}
              {(c.serviced || c.promo) && (
                <div
                  className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10 whitespace-nowrap"
                  style={{ top: '-9px' }}
                >
                  {c.serviced && (
                    <span
                      className="text-[9px] font-bold px-2 py-1 rounded-md text-white uppercase tracking-wider shrink-0"
                      style={{ background: BRAND_GRADIENT, boxShadow: '0 2px 8px rgba(92,46,212,0.35)' }}
                    >
                      BTIS Serviced
                    </span>
                  )}
                  {c.promo && (
                    <span
                      className="text-[9px] font-bold px-2 py-1 rounded-md uppercase tracking-wider shrink-0"
                      style={{
                        background: 'white',
                        color: '#A614C3',
                        border: '1.5px solid #A614C3',
                        boxShadow: '0 2px 8px rgba(166,20,195,0.15)',
                      }}
                    >
                      Promo
                    </span>
                  )}
                </div>
              )}

              {/* The mark alone, large and centred: on this screen it is what
                  the agent recognises a market by, and most of these marks
                  spell the carrier out, so a printed name under them was
                  saying it twice. The mark carries the name as its alt text. */}
              {/* CNA's three heavy letters still read larger than the other
                  marks at the shared size, so it takes a smaller scale here. */}
              <div className="aspect-[16/9] flex items-center justify-center px-4 pt-7 pb-3">
                <CarrierLogo carrier={c} band bandScale={c.id === 'cna' ? 1 : 1.2} named className="im-carrier-tile-bare" />
              </div>

                {/* The check in the top-right corner — the sidebar's
                    step-marker tile: a rounded-md square, tinted when on,
                    grey when off. */}
                <div className="absolute top-3 right-3">
                  {/* The Checkbox primitive's own look, so this toggle
                      matches every other checkbox in the app. */}
                  <div
                    /* Checked is the gradient alone — the magenta ring on top
                       of it read as a second state stacked on the first. Same
                       treatment as the shared Checkbox: no border when filled,
                       and the control fill rather than a hardcoded white,
                       which stayed white on navy. */
                    className={`w-5 h-5 rounded-[5px] flex items-center justify-center shrink-0 transition ${isChecked ? '' : 'field-fill'}`}
                    style={{
                      ...(isChecked ? { background: BRAND_GRADIENT } : {}),
                      border: isChecked ? 'none' : '1.5px solid var(--line-strong)',
                    }}
                  >
                    {isChecked && (
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 10 10">
                        <path d="M1.5 5l2.5 2.5 4.5-4.5" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </div>
                </div>
            </div>
          )
        })}
      </div>

      {/* What checking a market actually commits the agent to — the prototype
          puts it under the tiles rather than in the lead paragraph. It belongs
          to the grid, so it is spaced off that rather than left to the page's
          own rhythm, which a negative margin could not undo: space-y's rule is
          the more specific of the two. */}
      <p className="text-xs text-gray-400 leading-relaxed" style={{ marginTop: '0.75rem' }}>
        Checked markets will be approached by BTIS and blocked for direct submission elsewhere.
      </p>

      <div className="flex items-center justify-between gap-3 pt-3">
        <div className="flex items-center gap-4">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-5 py-2.5 rounded-lg text-sm font-semibold"
              style={{ background: 'white', color: '#6B7280', border: '1.5px solid #E5E7EB' }}
            >
              ← Back
            </button>
          )}
        </div>
        <button
          type="button"
          disabled={selected.length === 0}
          /* Straight to the rating. The confirmation listed the markets
             back and offered a way out of them, which is an invitation to
             uncheck one on the way past — the screen above already says
             which are checked and why. */
          onClick={() => onGetIndication && onGetIndication()}
          className="btn-gradient force-white-text px-8 py-3 rounded-xl text-sm font-bold transition-all"
          style={{
            background: selected.length ? BRAND_GRADIENT : 'var(--fill-disabled)',
            boxShadow: selected.length ? '0 4px 20px rgba(92,46,212,0.3)' : 'none',
            cursor: selected.length ? 'pointer' : 'not-allowed',
          }}
        >
          Get price indication →
        </button>
      </div>

      {showPromo && promoCarrier && (
        <PromoModal
          carrier={promoCarrier}
          onKeep={() => setShowPromo(false)}
          onUncheck={forceUncheckPromo}
        />
      )}
    </div>
  )
}
