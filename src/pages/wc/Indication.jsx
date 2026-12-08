import { useMemo, useState } from 'react'
import { CARRIERS } from './CarrierSelection'
import {
  BRAND_GRADIENT, BrandText, CarrierLogo, InfoDot, InfoPanel,
  ModalButton, Tag, SideSheet,
} from '../../components/wc/primitives'

/* Rough WC premium: rate × payroll × ex-mod × per-carrier factor. The rate is
   set so the prototype's reference risk prices out where its own figures do —
   the old 0.011 came out around a quarter of that, which put every market far
   under the $20,000 referral threshold and made that rule unreachable. */
export const WC_RATE = 0.0494

// Rough WC premium: rate of payroll × ex-mod × per-carrier factor.
export function estimatePremium(formData, factor = 1) {
  const pz = formData.pageZero || {}
  const state = pz.state || 'CA'
  const stateData = formData.coverage?.[state] || {}
  const totalPayroll = (stateData.classes || []).reduce((sum, c) => {
    const n = parseInt(String(c.payroll || '').replace(/[^0-9]/g, ''), 10) || 0
    return sum + n
  }, 0) || 480000
  const emod = Number(formData.underwriting?.experienceMod) || 1
  return Math.round(totalPayroll * WC_RATE * emod * factor)
}

/* Factors are the prototype's own prices expressed as ratios, so the reference
   risk it was drawn against — $480K CA plumbing payroll, 0.87 mod — lands back
   on its figures while everything still scales with payroll. ICW/Zenith always
   declines there, which is the only way the declined-market state is reachable
   at all. Employers quotes but needs underwriting, so it does not bind
   online. */
export const FACTORS = {
  amtrust:       { factor: 1.000, bind: true },
  clearspring:   { factor: 1.178, bind: true },
  cna:           { factor: 1.274, bind: true },
  greatamerican: { factor: 1.074, bind: true },
  pie:           { factor: 0.960, bind: true },  // the recommended market, priced to lead
  employers:     { factor: 1.673, bind: false },
  icwzenith:     { factor: 1, bind: false,
                   noquote: 'This class and payroll combination falls outside their current underwriting appetite' },
}


/* One way in for anyone who needs a carrier's number — the right rail used to
   carry its own copy of the rate and the factor table, which is exactly the
   sort of pair that drifts apart. */
export function premiumForCarrier(formData, carrierId) {
  return estimatePremium(formData, (FACTORS[carrierId] || { factor: 1 }).factor)
}

const money = (n) => '$' + Math.round(n).toLocaleString()

/* The prototype's breakdown exactly: premium, a flat BTIS service fee and
   the agent's own broker fee, totalled. It carries no tax and no stamping
   fee — the 2.35% and 0.2% lines that used to sit here were invented, and a
   quote is the wrong place to invent a charge. The broker fee is the agent's
   to set, so it is passed in rather than derived. */
const SERVICE_FEE = 250

export function feesFor(premium, brokerFee = 0) {
  return {
    service: SERVICE_FEE,
    broker: brokerFee,
    total: premium + SERVICE_FEE + brokerFee,
  }
}

/* ─────────── Pieces the three versions share ─────────── */

/* What is left once the two turnarounds are on the face: the servicing
   facts, which are the same whoever is reading them. */
function detailRows(carrier) {
  return [
    ['Billing', carrier.billing],
    ['Servicing', carrier.own],
    ['Underwriting', carrier.reco ? 'BTIS authority' : 'Carrier'],
  ].filter(([, v]) => v)
}

/* One fact in V6/V7's panel: a small caption over its value, both flush
   left, so a long value wraps under itself instead of ragged against a
   right edge with its label stranded across the card. */
function DetailFact({ label, value }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-semibold uppercase tracking-[0.06em] text-gray-500">{label}</dt>
      <dd className="text-[12px] font-semibold leading-snug mt-0.5" style={{ color: 'var(--ink)' }}>{value}</dd>
    </div>
  )
}

/* V6 has no turnarounds on its face, so they lead its panel instead: the
   two of them side by side, as the pair an agent compares, then the
   servicing facts one to a line. V3's panel keeps its label-and-value rows. */
function DetailPanel({ carrier, withSla = false, className = '', style, onClick }) {
  if (withSla) {
    const turnaround = [
      ['Quote', carrier.slaShort || carrier.sla],
      ['Endorsement', carrier.endorsementSla],
    ].filter(([, v]) => v)
    return (
      <dl className={`px-5 pt-4 pb-5 space-y-3 ${className}`} onClick={onClick}
        style={{ borderTop: '1px solid var(--line)', background: 'var(--surface-soft)', ...style }}>
        {turnaround.length > 0 && (
          <div className="grid grid-cols-2 gap-3 pb-3" style={{ borderBottom: '1px solid var(--line)' }}>
            {turnaround.map(([label, value]) => <DetailFact key={label} label={label} value={value} />)}
          </div>
        )}
        {detailRows(carrier).map(([label, value]) => <DetailFact key={label} label={label} value={value} />)}
      </dl>
    )
  }

  const rows = detailRows(carrier)
  return (
    <dl className={`px-5 pt-3.5 pb-4 space-y-2 ${className}`} onClick={onClick}
      style={{ borderTop: '1px solid var(--line)', background: 'var(--surface-soft)', ...style }}>
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 text-[11.5px] leading-snug">
          <dt className="font-semibold shrink-0 text-navy">{label}</dt>
          <dd className="text-right" style={{ color: 'var(--ink-2)' }}>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/* How fast the market moves, beside what it costs — the one fact an agent
   trades price against, so it is on the face rather than behind the
   chevron. Two rows on every tile, so the grid stays level and the figures
   line up to be read across it. */
function SlaRows({ carrier, className = '' }) {
  return (
    <dl className={className} style={{ borderTop: '1px solid var(--line)' }}>
      {[
        ['Quote', carrier.slaShort || carrier.sla],
        ['Endorsement', carrier.endorsementSla],
      ].map(([label, value]) => (
        <div key={label}
          className="flex items-baseline justify-between gap-3 text-[11.5px] leading-snug">
          <dt className="text-gray-500 shrink-0">{label}</dt>
          <dd className="font-semibold text-right text-navy">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/* The badge says there is a promotion; it does not say what one is. Pressing
   it tells you, rather than leaving the agent to find out at commission
   time. */
function PromoBadge({ carrier, tab = false }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`What the ${carrier.name} promotion is`}
        className={tab ? 'im-promo-tab' : 'inline-flex rounded-full transition hover:opacity-80'}
      >
        {tab ? '+2% promo' : <Tag tone="brand">Promo</Tag>}
      </button>
      {/* A slide-in notice rather than a modal, as the recommendation's
          marketing sheet is: the cards stay in view beside it. */}
      {open && (
        <SideSheet title="Q3 promotion" onClose={() => setOpen(false)}>
          <div className="flex-1 min-h-0 overflow-y-auto custom-scroll px-5 pb-6 space-y-5">
            <div className="pt-1">
              <CarrierLogo carrier={carrier} band bandScale={0.75} named className="im-carrier-tile-bare !px-0" />
            </div>
            <div className="im-reco-promo rounded-xl px-4 py-3.5">
              <p className="text-[13px] font-semibold text-navy">
                +2% boosted commission on {carrier.name} binds
              </p>
              <p className="text-[12.5px] leading-relaxed mt-1" style={{ color: 'var(--ink-2)' }}>
                Applies to policies bound with {carrier.name} through BTIS this quarter.
                Nothing to enrol in — the uplift is applied when the policy binds, on
                new business and at renewal.
              </p>
            </div>
            <ModalButton onClick={() => setOpen(false)}>Got it</ModalButton>
          </div>
        </SideSheet>
      )}
    </>
  )
}

function RecoDot() {
  return (
    <InfoDot
      title="Why BTIS Recommended?"
      label="Why BTIS Recommended?"
      text="BTIS holds full authority with this carrier for all processing — quicker quoting, faster endorsement turnaround, and in-house billing that collects your broker fee at new business and at renewal."
    />
  )
}

/* What the recommended carrier's marketing sheet says. Placeholder copy for
   the prototype — marketing owns the real wording, and the promotions in
   particular change by quarter. */
const RECO_MARKETING = {
  cna: {
    promotions: [
      {
        title: 'New business incentive',
        body: '+1.5% commission on new CNA workers’ comp policies bound through BTIS by Dec 31, 2026.',
      },
      {
        title: 'Premium finance',
        body: 'No-fee premium finance on CNA policies over $25,000 annual premium.',
      },
    ],
    highlights: [
      'Serviced end to end by BTIS — endorsements and billing never leave',
      'Quotes back in about two hours',
      'Same-day endorsement turnaround, BTIS handled',
      'Agency bill with premium finance available',
    ],
  },
}

const SheetHeading = ({ children }) => (
  <h4 className="text-[11px] font-bold uppercase tracking-[0.08em] text-navy mb-2">{children}</h4>
)

/* The recommended carrier's marketing sheet: why BTIS recommends it, what
   promotions are running, and what it is good at. */
function RecoSheet({ carrier, onClose }) {
  const m = RECO_MARKETING[carrier.id] || {}
  const promotions = [
    ...(carrier.promo ? [{
      title: 'Q3 promotion',
      body: `+2% boosted commission on ${carrier.name} binds through BTIS this quarter.`,
    }] : []),
    ...(m.promotions || []),
  ]

  return (
    <SideSheet title="BTIS Recommended" onClose={onClose}>
      <div className="flex-1 min-h-0 overflow-y-auto custom-scroll px-5 pb-6 space-y-6">
        {/* The mark wide and unboxed, naming the carrier on its own — the
            printed name beside a 40px chip was saying it twice, small. */}
        <div className="pt-1">
          <CarrierLogo carrier={carrier} band bandScale={0.9} named className="im-carrier-tile-bare !px-0" />
          {carrier.tagline && (
            <p className="text-[12px] text-gray-500 leading-snug mt-2">{carrier.tagline}</p>
          )}
        </div>

        <section>
          <SheetHeading>Why we recommend {carrier.name}</SheetHeading>
          <p className="text-[12.5px] leading-relaxed" style={{ color: 'var(--ink-2)' }}>
            BTIS holds full authority with this carrier for all processing — quicker quoting,
            faster endorsement turnaround, and in-house billing that collects your broker fee at
            new business and at renewal.
          </p>
        </section>

        {promotions.length > 0 && (
          <section>
            <SheetHeading>Current promotions</SheetHeading>
            <ul className="space-y-2">
              {promotions.map(p => (
                <li key={p.title} className="im-reco-promo rounded-xl px-3.5 py-3">
                  <p className="text-[12.5px] font-semibold text-navy">{p.title}</p>
                  <p className="text-[12px] leading-snug mt-0.5" style={{ color: 'var(--ink-2)' }}>{p.body}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {m.highlights && (
          <section>
            <SheetHeading>Highlights</SheetHeading>
            <ul className="space-y-1.5">
              {m.highlights.map(h => (
                <li key={h} className="flex gap-2 text-[12.5px] leading-snug" style={{ color: 'var(--ink-2)' }}>
                  <span aria-hidden="true" className="im-note-brand">✓</span>
                  {h}
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="text-[12px] text-gray-500 leading-relaxed pt-4"
          style={{ borderTop: '1px solid var(--line)' }}>
          Questions about {carrier.name} or a promotion? Call BTIS at 877.649.6682.
        </p>
      </div>
    </SideSheet>
  )
}

function Chevron({ open, label, onToggle, className = '' }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-label={`${label} servicing details`}
      className={`im-tile-chevron w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition ${className}`}
    >
      <svg className="w-3 h-3 transition-transform" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        style={{ transform: open ? 'rotate(180deg)' : 'none' }} aria-hidden="true">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </button>
  )
}

/* Quiet, not solid. Six gradient buttons in a grid read as six carriers
   already chosen; the choice has not been made yet, and filling in is what
   Bind does. It used to say that with an outline, but the card around it
   has no edge of its own any more and the outline was the last stroke
   left inside one — so it says it with a ground instead, and keeps the
   gradient for the hover. Only V2 carries one, and V2 is V1 — the same
   card, drawn twice, so the button is the only thing that differs between
   them and the question can be asked on its own. */
function SelectButton({ onClick, label, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      /* Nothing printed beside it says which carrier it belongs to, so the
         button has to say so itself. */
      aria-label={label ? `Select ${label}` : undefined}
      className={`im-btn-quiet inline-flex items-center justify-center rounded-xl font-bold transition ${className}`}
    >
      Select
    </button>
  )
}

/* Everywhere else the card itself is the control, the way
   a market is picked on a board of them. Everything inside one that is
   already pressable — the promo badge, an info dot, the disclosure, and the
   popover or modal either of them throws over the page — keeps its own
   click, so a card only picks when the press landed on the card. */
function pickProps(onSelect, name) {
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': `Select ${name}`,
    onClick: e => {
      if (e.target.closest('button, a, [role="dialog"], [data-overlay]')) return
      onSelect()
    },
    /* Space and Enter only on the card itself; a nested control handles its
       own keys and must not pick the market as well. */
    onKeyDown: e => {
      if (e.target !== e.currentTarget) return
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onSelect()
      }
    },
  }
}

/* ─────────── Versions 1 and 2 — the price leads ─────────── */

/* The production screen's order, in our own chrome: the price is the first
   thing on the card, the carrier signs the bottom, and what decides what
   happens after Select is a tab notched into the card's top edge.

   V6 is V1 with V3's disclosure: a chevron in the card's corner that opens
   the carrier's turnarounds and servicing under the mark, for the agent who
   wants them, without putting them on every card's face. Each card opens on
   its own — it is one carrier's details being asked for, not a column to
   read across — and its row-mates keep their own height (see the grid).

   V7 is V6 with V1's purple Instant Bind tab, and with the details opening
   on every card at once from any chevron (`openTogether`, driven by the
   grid's one switch), so they can be read across the carriers. */
function CarrierTilePrice({
  carrier, onSelect, withSelect = false, withDetails = false,
  openTogether = false, purpleBind = false,
  open: sharedOpen = false, onToggle: sharedToggle,
}) {
  const quoted = !carrier.noquote
  const [ownOpen, setOwnOpen] = useState(false)
  const open = openTogether ? sharedOpen : ownOpen
  const onToggle = openTogether ? sharedToggle : () => setOwnOpen(o => !o)
  const [recoSheet, setRecoSheet] = useState(false)
  /* V6 keeps the status tab for what happens after Select, and gives the
     recommendation a band of its own across the card's foot. */
  const recoCard = withDetails && carrier.reco && quoted

  return (
    <div
      /* No overflow clip: the status tab has to hang over the top edge. */
      /* V1's card is the control, so it takes the pointer and the lift
         along with the edge. V2's is not — its button is — so it takes the
         edge alone: the card answers the pointer without claiming to be the
         thing you press. */
      className={`rounded-2xl relative flex flex-col transition ${
        !quoted ? '' : withSelect ? 'im-hover-edge' : 'im-pick-card im-pick-lift'
      }`}
      {...(quoted && !withSelect ? pickProps(onSelect, carrier.name) : {})}
      style={{
        /* The declined card used to take the soft ground, which is the
           page's own colour — without an edge to cut it out it would have
           disappeared into the page. It is white like the rest now, and
           what mutes it is the type on it and the shadow it does not get. */
        background: 'var(--surface-card)',
        /* Transparent rather than absent: the width still counts, so
           nothing shifts, and hover still has an edge to colour. */
        border: recoCard
          ? '1.5px solid #3A2968'
          : '1.5px solid transparent',
        boxShadow: carrier.reco && quoted
          ? '0 4px 20px rgba(92,46,212,0.15)'
          : quoted ? '0 1px 3px rgba(16,24,40,0.06)' : 'none',
      }}
    >
      {/* The body takes a stretched card's spare height, except under open
          details: there the details take it, so the mark stays under the
          price and the grey runs down to the card's foot. */}
      <div className={`relative px-5 pb-5 pt-10 flex flex-col ${withDetails && open ? '' : 'flex-1'}`}>
        {withDetails && (
          <Chevron open={open} onToggle={onToggle} label={carrier.name}
            className="absolute top-3 right-3" />
        )}

        {/* A referral is stated rather than left to be inferred from a
            missing tab, so every card in the row reads the same way. */}
        {quoted && (
          <span
            /* Tracking and padding are tighter than the chip's elsewhere:
               four cards to a row leaves 215px, and the one tab that carries
               both words came out 230px wide and hung off both edges. */
            className={`im-reco-tab absolute -top-[10px] left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-[3px] rounded-md text-[9px] font-extrabold tracking-[0.04em] inline-flex items-center gap-1 ${
              carrier.bind ? (withDetails && !purpleBind ? 'im-bind-tab-yellow' : 'im-bind-tab') : 'im-bind-tab-soft'
            }`}
          >
            {/* Three children, so the flex gap falls evenly either side of
                the separator — inline it sat tight against the first word and
                loose against the second. */}
            <span>{carrier.bind ? 'INSTANT BIND' : 'UNDERWRITER REVIEW'}</span>
            {/* V6 gives the recommendation its own band (at the foot), so its
                tab only ever says what happens after Select. */}
            {carrier.reco && !withDetails && (
              <>
                <span aria-hidden="true" style={{ opacity: 0.55 }}>&middot;</span>
                <span>RECOMMENDED</span>
                <RecoDot />
              </>
            )}
          </span>
        )}

        {quoted ? (
          <>
            {/* Solid, not the brand gradient. The gradient made the one
                number on the tile the decorative thing on it. */}
            <p className="text-center text-[28px] font-bold leading-none" style={{ color: 'var(--ink)' }}>
              {money(carrier.price)}
            </p>
            {/* A div, not a p: the promo badge opens a modal from where it
                stands, and a dialog is not legal inside a paragraph. */}
            <div className="text-center text-[11px] text-gray-500 mt-1.5">
              Est. annual
              {carrier.promo && <> &middot; <PromoBadge carrier={carrier} tab /></>}
            </div>
          </>
        ) : (
          <>
            {/* Where the price would be, so the card still lines up with the
                row it sits in. */}
            {/* The price's height, so the mark under it lands level with
                the row's other marks. */}
            <p className="h-[28px] flex items-center justify-center text-[17px] font-bold leading-none text-gray-700">Not available</p>
            <p className="text-center text-[11px] text-gray-500 mt-1.5">Carrier declined this risk</p>
          </>
        )}

        {/* The mark signs the card on its own — most of these lockups spell
            the carrier out inside the artwork, so a line of type under them
            was saying it twice. It carries the name as its alt text rather
            than in print, and the card and its button say it too. */}
        {/* V6 holds the mark under the price rather than at the card's foot,
            so an open card beside it never pulls the row's marks out of line. */}
        <div className={`${withDetails ? '' : 'mt-auto '}pt-5 flex justify-center`}>
          <CarrierLogo carrier={carrier} band named className="im-carrier-tile-bare" />
        </div>

        {/* V2 only. The declined card gets the slot without the button:
            there is nothing to press on it, but the slot is what holds the
            row's line — left out, its mark dropped the height of a button
            below its neighbours'. */}
        {withSelect && (
          <div className="pt-5">
            {quoted
              ? <SelectButton onClick={onSelect} label={carrier.name} className="w-full h-10 text-sm" />
              : <div className="h-10" aria-hidden="true" />}
          </div>
        )}
      </div>

      {/* Reading the details is not choosing the market, so a press inside
          them stays inside them. Rounded at the foot to follow the card,
          which has no clip of its own (the status tab hangs over its top). */}
      {withDetails && open && (
        <DetailPanel carrier={carrier} withSla
          className={`flex-1 ${recoCard ? '' : 'rounded-b-2xl'}`}
          onClick={e => e.stopPropagation()} />
      )}

      {/* V6: the recommendation as a band across the card's foot, set apart
          from the status tab rather than sharing it. Under the mark, so it
          adds to this card's height without moving the row's marks. It opens
          the carrier's marketing sheet — a button, so pressing it does not
          also pick the market. */}
      {recoCard && (
        <button type="button" onClick={() => setRecoSheet(true)}
          aria-label={`Why BTIS recommends ${carrier.name}, and current promotions`}
          className="im-reco-badge im-reco-band rounded-b-[14px] px-3 py-1.5 flex items-center justify-center gap-1.5 w-full transition">
          <span className="text-[10px] font-bold tracking-wide">★ BTIS Recommended</span>
          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 6l6 6-6 6" />
          </svg>
        </button>
      )}
      {/* Every other V6 card keeps the band's slot, empty, so all the cards
          come out one height — across rows as well as within one. Not under
          open details, which would leave a white strip below them. */}
      {withDetails && !recoCard && !open && (
        <div aria-hidden="true" className="invisible px-3 py-1.5 text-[10px] font-bold">&nbsp;</div>
      )}
      {recoSheet && <RecoSheet carrier={carrier} onClose={() => setRecoSheet(false)} />}

    </div>
  )
}

/* ─────────── Version 3 — the carrier leads ─────────── */

/* One carrier, one tile, identified first: the mark and the name across the
   top, the price under them, and what the carrier will do with the
   submission as a chip above the button. */
function CarrierTileCarrier({ carrier, onSelect, open, onToggle }) {
  const quoted = !carrier.noquote

  return (
    <div
      /* Every tile is drawn the same. The cheapest used to carry a brand
         edge and a glow, which read as a market already chosen rather than
         the one that happens to be first in a list sorted by price. */
      className={`rounded-2xl overflow-hidden flex flex-col transition ${quoted ? 'im-pick-card im-pick-lift' : ''}`}
      {...(quoted ? pickProps(onSelect, carrier.name) : {})}
      style={{
        background: quoted ? 'var(--surface-card)' : 'var(--surface-soft)',
        border: '1.5px solid var(--line)',
      }}
    >
      {carrier.reco && quoted && (
        <div className="im-reco-banner px-3 py-1.5 flex items-center justify-center gap-1.5">
          <span className="text-[10px] font-bold tracking-wide">★ BTIS Recommended</span>
          <RecoDot />
        </div>
      )}

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-3">
          {/* The name sits beside its mark rather than under it — they are
              one piece of identification, and it buys the tile a line. */}
          <span className="flex items-center gap-2.5 min-w-0">
            <CarrierLogo carrier={carrier} size={40} />
            <span className={`text-sm font-bold leading-tight ${quoted ? 'text-gray-900' : 'text-gray-700'}`}>
              {carrier.name}
            </span>
          </span>
          <Chevron open={open} onToggle={onToggle} label={carrier.name} className="self-start mt-1" />
        </div>

        {quoted ? (
          <>
            {/* The unit rides with the figure rather than taking a line of
                its own. */}
            <p className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-2xl font-bold leading-none" style={{ color: 'var(--ink)' }}>
                {money(carrier.price)}
              </span>
              <span className="text-[11px] text-gray-400">/ yr indication</span>
            </p>

            <SlaRows carrier={carrier} className="mt-3.5 pt-3 space-y-1.5" />

            {/* What the carrier will do with this submission is the last
                thing on the tile, and the auto margin holds it to the foot
                — so a row stays level and the height the recommended
                banner adds to one tile is shared between its siblings'
                gaps instead of opening a hole in one of them. */}
            <div className="flex flex-wrap items-center gap-2 mt-auto pt-3.5">
              <span className={`im-chip ${carrier.bind ? 'im-chip-good' : 'im-chip-muted'}`}>
                {carrier.bind ? 'Instant bind' : 'Refer to underwriter'}
              </span>
              {carrier.promo && <PromoBadge carrier={carrier} />}
            </div>
          </>
        ) : (
          <>
            {/* Muted, because the tile is not an option — but a step
                darker than it was: it still has to be read. */}
            <p className="text-[13px] font-semibold text-gray-700">Carrier declined this risk</p>
            <p className="text-[12px] text-gray-500 leading-relaxed mt-1.5">{carrier.noquote}.</p>
          </>
        )}
      </div>

      {open && <DetailPanel carrier={carrier} />}
    </div>
  )
}

/* ─────────── Version 4 — the accordion stack ─────────── */

/* CBIC's Price Indication and GL-BOP's Compare draw the same row: a brand dot
   and the name, the pills that qualify it, and the price with its monthly
   and total underneath. Both of those screens end the row with Select; ours
   has none, so the row is the pick and the caret on the right is what opens
   the pair of panels under it. A market that declined has nothing to pick,
   so there the row is still the switch. */
function CarrierRowAccordion({ carrier, onSelect, open, onToggle, best }) {
  const quoted = !carrier.noquote
  const fees = quoted ? feesFor(carrier.price) : null

  return (
    <div
      className={`rounded-xl overflow-hidden transition ${quoted ? 'im-pick-card' : ''}`}
      style={{
        background: quoted ? 'var(--surface-card)' : 'var(--surface-soft)',
        border: `1.5px solid ${best ? '#7C3AED' : 'var(--line)'}`,
        boxShadow: best ? '0 2px 12px rgba(92,46,212,0.12)' : 'none',
      }}
    >
      <div
        className="px-4 py-3.5 cursor-pointer"
        {...(quoted
          ? pickProps(onSelect, carrier.name)
          : { role: 'button', tabIndex: 0, onClick: onToggle })}
      >
        <div className="flex items-center justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
            {/* The small brand anchor both of those screens start a row with. */}
            <span className="rounded-full shrink-0"
              style={{ width: 8, height: 8, background: BRAND_GRADIENT, opacity: quoted ? 1 : 0.4 }} />
            <span className={`text-sm font-semibold truncate ${quoted ? 'text-gray-900' : 'text-gray-500'}`}>
              {carrier.name}
            </span>
            {best && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white whitespace-nowrap"
                style={{ background: BRAND_GRADIENT }}>
                Best value
              </span>
            )}
            {quoted && (
              <span className={`im-chip ${carrier.bind ? 'im-chip-good' : 'im-chip-muted'}`}>
                {carrier.bind ? 'Instant bind' : 'UW review'}
              </span>
            )}
            {!quoted && <span className="im-chip im-chip-muted">Not a fit</span>}
            {carrier.reco && quoted && (
              <span className="im-reco-mark">★ RECOMMENDED<RecoDot /></span>
            )}
            {carrier.promo && quoted && <PromoBadge carrier={carrier} />}
          </div>
          {/* Its own control, not a mark on a row that does something else:
              the row picks the market now, so the caret has to be pressable
              in its own right for the panels to be reachable at all. */}
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-label={`${carrier.name} servicing details`}
            className="shrink-0 -m-1.5 p-1.5 rounded-md transition"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="block"
              style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}
              aria-hidden="true">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          {quoted ? (
            <div>
              <p className="flex items-baseline gap-1">
                <span className="text-xl font-bold" style={{ color: 'var(--ink)' }}>{money(carrier.price)}</span>
                <span className="text-xs text-gray-400">/yr</span>
              </p>
              <p className="text-[11px] text-gray-400">
                {money(carrier.price / 12)}/mo · Total {money(fees.total)}
              </p>
            </div>
          ) : (
            <span className="text-xs flex-1 min-w-0 text-gray-500">
              {carrier.name} isn't quoting this risk today.
              <span className="im-wage-link font-semibold ml-1">
                {open ? 'Hide details' : 'See why →'}
              </span>
            </span>
          )}
        </div>
      </div>

      {open && (
        <div className="px-4 pb-4 pt-3" style={{ borderTop: '1px solid var(--line)' }}>
          {quoted ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <CostPanel title="Cost breakdown">
                <CostRow label="Premium" value={money(carrier.price)} />
                <CostRow label="BTIS service fee" value={money(fees.service)} />
                <div className="mt-2 pt-2" style={{ borderTop: '1px solid var(--line)' }}>
                  <CostRow label="Total annual cost" value={money(fees.total)} bold />
                </div>
              </CostPanel>
              <CostPanel title="Servicing">
                <CostRow label="Quote" value={carrier.slaShort || carrier.sla} />
                <CostRow label="Endorsement" value={carrier.endorsementSla} />
                {detailRows(carrier).map(([label, value]) => (
                  <CostRow key={label} label={label} value={value} />
                ))}
              </CostPanel>
            </div>
          ) : (
            <CostPanel title={`Why ${carrier.name} didn't quote`}>
              <p className="text-[12px] leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                {carrier.noquote}.
              </p>
            </CostPanel>
          )}
        </div>
      )}
    </div>
  )
}

function CostPanel({ title, children }) {
  return (
    <div className="rounded-xl p-4"
      style={{ background: 'var(--surface-soft)', border: '1px solid var(--line)' }}>
      <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-gray-400 mb-2.5">{title}</div>
      {children}
    </div>
  )
}

function CostRow({ label, value, bold }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1 text-[12.5px]">
      <span className="text-gray-500" style={{ fontWeight: bold ? 600 : 400 }}>{label}</span>
      <span className="text-right" style={{ color: 'var(--ink)', fontWeight: bold ? 700 : 600 }}>{value}</span>
    </div>
  )
}

/* ─────────── Version 5 — the tier card ─────────── */

/* GL-BOP's coverage tiers: a pill floating over the top edge, the name and
   its one-line promise, a price big enough to be the whole point, and then
   every term as a labelled row on a fixed height so the rows line up across
   the cards. GL-BOP ends it with a bar across the foot; ours has no Select
   at all, so the card is the action and the foot carries nothing — except
   on a market that declined, which says so there. */
function CarrierTier({ carrier, onSelect, best }) {
  const quoted = !carrier.noquote
  const rows = [
    ['Binding', quoted ? (carrier.bind ? 'Instant' : 'Underwriter referral') : null],
    ['Quote turnaround', quoted ? (carrier.slaShort || carrier.sla) : null],
    ['Endorsement turnaround', quoted ? carrier.endorsementSla : null],
    ['Billing', carrier.billing],
    ['Servicing', carrier.own],
    ['Underwriting', carrier.reco ? 'BTIS authority' : 'Carrier'],
  ]

  return (
    /* The lift belongs to the shell, so the pill straddling the top edge
       rises with the card it is pinned to; the brand edge is the card's,
       which is why it is reached through the shell's hover. */
    <div
      className={`relative ${quoted ? 'im-pick-card im-pick-lift' : ''}`}
      {...(quoted ? pickProps(onSelect, carrier.name) : {})}
    >
      {carrier.reco && quoted && (
        <div
          className="im-reco-tab absolute left-1/2 -translate-x-1/2 -top-3 z-10 text-[10px] font-bold pl-3 pr-4 py-1 rounded-full text-white whitespace-nowrap inline-flex items-center gap-2"
          style={{ background: BRAND_GRADIENT, letterSpacing: '0.08em' }}
        >
          ★ RECOMMENDED<RecoDot />
        </div>
      )}
      <div
        className="im-tier-card rounded-2xl overflow-hidden h-full flex flex-col transition"
        style={{
          background: quoted ? 'var(--surface-card)' : 'var(--surface-soft)',
          border: `1.5px solid ${carrier.reco && quoted ? '#7C3AED' : 'var(--line)'}`,
          boxShadow: carrier.reco && quoted ? '0 4px 20px rgba(92,46,212,0.15)' : 'none',
        }}
      >
        {/* GL-BOP floors the tagline and lets the name flow, which works when
            every tier is named in one word. Ours wrap — Berkshire Hathaway
            GUARD takes two lines — so the floor is on the header as a whole
            instead. Flooring the name itself made a three-letter carrier
            reserve two lines and open a hole under its own name; this way the
            slack falls at the foot of the header, as space before the price.
            125px is the tallest header there is: Berkshire Hathaway GUARD,
            whose name and tagline both take two lines. */}
        <div className="px-5 pt-6 pb-3 min-h-[125px]">
          <div className="flex flex-wrap items-center gap-2 mb-1 content-start">
            <span className={`text-lg font-bold leading-tight ${quoted ? 'text-gray-900' : 'text-gray-700'}`}>
              {carrier.name}
            </span>
            {carrier.promo && quoted && <PromoBadge carrier={carrier} />}
          </div>
          {/* Fixed, so the prices start on the same line across the row. */}
          <div className="text-xs text-gray-500 leading-relaxed min-h-[40px]">
            {quoted ? carrier.tagline : 'Outside this carrier’s current appetite'}
          </div>
        </div>

        <div className="px-5 pb-5 text-center">
          {quoted ? (
            <>
              <p className="flex items-baseline justify-center gap-1">
                <span className="text-4xl font-bold" style={{ color: 'var(--ink)' }}>{money(carrier.price)}</span>
                <span className="text-xs text-gray-400">/year</span>
              </p>
              <p className="text-xs text-gray-400 mt-1">{money(carrier.price / 12)}/mo</p>
              {/* Reserved on every card, so the one that earns the line does
                  not start its terms list a row below everyone else's. */}
              <p className="text-[11px] font-bold mt-1.5 h-[17px]">
                {best && <BrandText>Lowest of the markets</BrandText>}
              </p>
            </>
          ) : (
            <>
              <p className="text-4xl font-bold text-gray-400 leading-none py-1">—</p>
              <p className="text-xs text-gray-400 mt-1">No price returned</p>
              <p className="text-[11px] font-bold mt-1.5 h-[17px]" aria-hidden="true" />
            </>
          )}
        </div>

        <div className="px-5 pb-4 flex-1">
          {rows.map(([label, value]) => (
            <div key={label} className="py-2.5 border-b last:border-b-0"
              style={{ borderColor: 'var(--line-soft)', minHeight: 56 }}>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 leading-tight mb-1">
                {label}
              </div>
              <div className="text-sm font-semibold leading-tight"
                style={{
                  color: value ? 'var(--ink)' : '#9CA3AF',
                  fontStyle: value ? 'normal' : 'italic',
                }}>
                {value || 'Not available'}
              </div>
            </div>
          ))}
        </div>

        {!quoted && (
          <div className="w-full py-3.5 text-sm font-bold text-center text-gray-400"
            style={{ borderTop: '1px solid var(--line)' }}>
            Declined
          </div>
        )}
      </div>
    </div>
  )
}

/* The prototype's threshold: the callout is offered only once prices are back
   and only when the cheapest of them is over this, so most submissions never
   see it. */
const REFERRAL_THRESHOLD = 20000

/* The seven treatments, named where the switcher reads them. V7 leads and is
   the one shown first (App's default): V6 — V1 with V3's details — with
   V1's purple tab and the details opening together, the current pick. V6
   sits beside it. The price-led card follows, since it is the one the
   production screen is closest to — and it is there twice, once as the card
   you press and once with a Select under it, which is the one question
   worth asking on its own. */
export const INDICATION_VERSIONS = [
  { value: 7, label: 'V7', title: 'V6 with purple Instant Bind, details open together' },
  { value: 6, label: 'V6', title: 'Price-led cards, with details — V1 + V3' },
  { value: 1, label: 'V1', title: 'Price-led cards — ours' },
  { value: 2, label: 'V2', title: 'Price-led cards, with Select — ours' },
  { value: 3, label: 'V3', title: 'Carrier-led cards — ours' },
  { value: 4, label: 'V4', title: 'Accordion stack — CBIC / GL-BOP Compare' },
  { value: 5, label: 'V5', title: 'Tier cards — GL-BOP Package' },
]

export default function Indication({
  formData, onPickCarrier, onRefer, referralInPlay = false, version = 1,
}) {
  /* No market-selection screen any more, so an absent list means every
     carrier rather than none. A record written when that screen existed
     still narrows to what it chose. */
  const checked = formData.carrierSelection?.checked

  const results = useMemo(() => {
    return CARRIERS
      .filter(c => !checked || checked[c.id])
      .map(c => {
        const meta = FACTORS[c.id] || { factor: 1, bind: true }
        return {
          ...c,
          price: estimatePremium(formData, meta.factor),
          bind: meta.bind,
          noquote: meta.noquote,
        }
      })
      /* A market that declined has no price to sort on, so it goes last
         rather than landing wherever its unused factor puts it. */
      .sort((a, b) => (!!a.noquote - !!b.noquote) || a.price - b.price)
  }, [formData, checked])

  const quoted = results.filter(r => !r.noquote)

  const lowest = quoted.length ? Math.min(...quoted.map(r => r.price)) : null
  const showRefer = !referralInPlay && lowest !== null && lowest > REFERRAL_THRESHOLD

  /* One switch for the grid rather than one per tile: these rows exist to
     be read across carriers, and opening them together keeps the row level
     — a single tile growing stretches its row-mates and opens a gap above
     their buttons. */
  const [detailsOpen, setDetailsOpen] = useState(false)

  return (
    <div className="w-full">
      {/* Nothing on a card says "press me", so the instruction is given once
          over the grid rather than six times inside it — except on V2, which
          is the treatment that keeps the button and so says it itself. */}
      {version !== 2 && (
        <p className="im-page-intro text-[12.5px] text-gray-500 mb-4">
          Choose a market to carry on to its own questions.
        </p>
      )}

      {/* The card is the decision — pressing one carries straight on to that
          carrier's own questions, as the prototype's tiles do. The switch is
          one for the whole grid: these rows are here to be read across
          carriers, and opening them together is also what keeps a row
          level. */}
      {version === 4 ? (
        <div className="space-y-3">
          {results.map(r => (
            <CarrierRowAccordion
              key={r.id}
              carrier={r}
              best={!r.noquote && r.price === lowest}
              onSelect={() => onPickCarrier(r)}
              open={detailsOpen}
              onToggle={() => setDetailsOpen(o => !o)}
            />
          ))}
        </div>
      ) : version === 5 ? (
        /* The tier cards wear a pill over the top edge, so their rows are
           set apart the way the price cards' are. */
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-8 items-stretch pt-3">
          {results.map(r => (
            <CarrierTier
              key={r.id}
              carrier={r}
              best={!r.noquote && r.price === lowest}
              onSelect={() => onPickCarrier(r)}
            />
          ))}
        </div>
      ) : (
        /* The price cards' rows are set wider apart than their columns
           because the status tab hangs over each card's top edge — at an
           even 12px gap it came within a couple of pixels of the card above.
           The carrier card has no tab, so its rows sit at the column gap. */
        /* Four to a row suits the price card, which carries one number and
           a mark. The carrier-led card carries a name, a price with its
           unit, two servicing rows and a tag strip, and at 215px all four
           of those wrapped — so it stops at three. */
        /* V6 aligns to the top rather than stretching: its closed cards are
           already one height (each keeps the recommendation band's slot), and
           an open one grows on its own instead of pulling its row-mates
           taller. V7 opens every card at once, so it does the opposite: every
           row is the height of the tallest, and every card fills it. */
        <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 ${
          version === 6 ? 'items-start' : version === 7 ? 'items-stretch auto-rows-fr' : 'items-stretch'
        } ${
          version === 3 ? 'gap-3' : 'xl:grid-cols-4 gap-x-3 gap-y-10'
        }`}>
          {results.map(r => {
            const Tile = version === 3 ? CarrierTileCarrier : CarrierTilePrice
            return (
              <Tile
                key={r.id}
                carrier={r}
                onSelect={() => onPickCarrier(r)}
                withSelect={version === 2}
                withDetails={version === 6 || version === 7}
                openTogether={version === 7}
                purpleBind={version === 7}
                open={detailsOpen}
                onToggle={() => setDetailsOpen(o => !o)}
              />
            )
          })}
        </div>
      )}

      {showRefer && (
        <div className="rounded-xl p-4 mt-3.5"
          /* The card surface, not --surface-soft: that is the page's own
             colour, so the panel had nothing but its dashed edge. */
          style={{ background: 'var(--surface-card)', border: '1px dashed var(--line-strong)' }}>
          {/* The copy is one block and the button sits against it. The
              prototype stacks the heading above a space-between row, which at
              this width left the sentence stranded far from the button. */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold mb-1" style={{ color: 'var(--ink)' }}>
                Didn't find the right quote?
              </p>
              <p className="text-[12.5px] text-gray-500">
                You can refer this submission to an underwriter for manual review.
              </p>
            </div>
            {/* The brand outline this page already gives Select — a grey
                button in a callout asking the agent to act read as disabled
                beside it. */}
            <button
              type="button"
              onClick={onRefer}
              className="im-btn-outline px-4 py-2 rounded-lg text-xs font-bold transition shrink-0"
            >
              Refer to Underwriter
            </button>
          </div>
        </div>
      )}

      {referralInPlay && (
        <InfoPanel
          lead="Referred to an underwriter."
          className="mt-3.5"
        >
          We'll notify you by email once a decision is available — typically 1–2 business days.
          Contact BTIS at 877.649.6682 for any changes.
        </InfoPanel>
      )}

      {/* The one thing on this screen worth a footnote is the badge, since
          it decides whether an underwriter sees the submission at all. */}
      {/* The card rule, not the soft one: this line sits on the page's own
          background rather than on a card, and --line-soft is a shade off it. */}
      <p className="text-[11.5px] text-gray-500 leading-relaxed mt-6 pt-5"
        style={{ borderTop: '1px solid var(--line)' }}>
        <b className="font-semibold text-navy">*INSTANT BIND</b> — This risk qualifies for instant
        binding. Complete the carrier-specific questions to confirm eligibility and bind without
        underwriting referral required.
      </p>

    </div>
  )
}
