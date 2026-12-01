import { useState } from 'react'
import { Input } from '../../components/FormField'
import { PrimaryButton, Banner, BrandText, CarrierLogo, SectionLabel, Modal, ModalButton } from '../../components/wc/primitives'
import { CARRIERS } from './CarrierSelection'
import { feesFor } from './Indication'

const money2 = (n) =>
  `$${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

function SummaryRow({ label, value, last }) {
  return (
    <div
      className="flex items-center justify-between gap-4 py-2.5"
      style={last ? undefined : { borderBottom: '1px solid #F3F4F6' }}
    >
      <span className="text-xs text-gray-500">{label}</span>
      <span className="text-xs font-semibold text-gray-800 text-right">{value}</span>
    </div>
  )
}

/* Sep 1, 2026 — the date on a document handed to a client, not the ISO
   string the form stores. Accepts either shape and leaves anything it
   doesn't recognise alone. */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
function prettyDate(raw) {
  if (!raw) return '—'
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw)
  const us = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(raw)
  const [y, m, d] = iso ? [iso[1], iso[2], iso[3]] : us ? [us[3], us[1], us[2]] : []
  if (!y) return raw
  return `${MONTHS[Number(m) - 1]} ${Number(d)}, ${y}`
}

/* The default plan the bind flow opens on, so the figure the client is
   shown is the one they will be billed. It is too long for half a sheet,
   so it breaks where it reads — the down payment, then the instalments —
   rather than wherever the column happens to run out. */
const DOWN_PCT = 0.10
const INSTALLMENTS = 11
function paymentLines(total) {
  const down = Math.round(total * DOWN_PCT)
  const each = Math.round((total - down) / INSTALLMENTS)
  return [
    `12-Pay · $${down.toLocaleString()} (10%) down`,
    `${INSTALLMENTS} × $${each.toLocaleString()}`,
  ]
}

function ProposalField({ label, lines }) {
  return (
    <div className="min-w-0">
      <SectionLabel plain className="!mb-1 !text-[10px] !pl-0">{label}</SectionLabel>
      {[].concat(lines).map((line, i) => (
        <p key={i} className="text-[13.5px] font-semibold leading-snug" style={{ color: 'var(--ink)' }}>
          {line}
        </p>
      ))}
    </div>
  )
}

/* The screen an agent turns toward the client: a proposal, not a dialog.
   It is the house sheet like every other modal — the facts left-aligned
   because that is how they are read, and the number last, since everything
   above it is what the number is for. The number shares its line with the
   way out, so the sheet ends on something rather than on a corner of white
   with a button parked in it. */
function ClientPresentModal({ total, carrier, effectiveDate, businessName, onClose }) {
  return (
    <Modal title="Workers' Compensation proposal" width={520} onDismiss={onClose}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5 items-start">
        <ProposalField label="Prepared for" lines={businessName || 'Your client'} />
        <ProposalField label="Carrier" lines={carrier} />
        <ProposalField label="Effective" lines={prettyDate(effectiveDate)} />
        <ProposalField label="Payment" lines={paymentLines(total)} />
      </div>

      <div
        /* Centred on each other, not bottom-aligned: the number's box is
           36px and the button's is 44, so matching their bottoms left the
           digits sitting 4px below the button's label. */
        className="mt-6 pt-5 flex flex-wrap items-center justify-between gap-4"
        style={{ borderTop: '1px solid var(--line-soft)' }}
      >
        <p className="text-4xl font-bold leading-none">
          <BrandText>${total.toLocaleString()}</BrandText>
          <span className="text-[15px] font-semibold text-gray-400 ml-1.5">/ yr</span>
        </p>
        <ModalButton onClick={onClose}>Close presentation</ModalButton>
      </div>
    </Modal>
  )
}

/* The carrier's decline, as the marketplace shows it: the market's mark and
   its answer, and beside it the note pointing back to the other markets. */
function DeclinedNotice({ carrier, carrierMeta }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="rounded-2xl p-6" style={{ background: 'var(--surface-card)', border: '1px solid var(--line)' }}>
        <div className="flex items-center justify-between gap-3 pb-4" style={{ borderBottom: '1px solid var(--line-soft)' }}>
          {carrierMeta
            ? <CarrierLogo carrier={carrierMeta} band named className="im-carrier-tile-bare !px-0" />
            : <p className="text-[15px] font-bold text-gray-900 leading-tight">{carrier}</p>}
          <span className="text-[11px] font-semibold uppercase tracking-wide px-2.5 py-1 rounded-full shrink-0"
            style={{ background: 'rgba(239,68,68,0.10)', color: '#B91C1C' }}>
            Declined
          </span>
        </div>
        <p className="text-[13.5px] leading-relaxed pt-4" style={{ color: 'var(--ink-2)' }}>
          <b>{carrier}</b> has declined this submission based on the information provided.
        </p>
      </div>
      <div className="im-banner rounded-2xl p-6">
        <p className="text-[14px] font-bold mb-2" style={{ color: 'var(--ink)' }}>Important information</p>
        <ul className="list-disc pl-4 text-[13px] leading-relaxed text-gray-600 space-y-1">
          <li>You may go back to the Price Indication page and try another market by selecting <b>Shop more carriers</b>.</li>
        </ul>
      </div>
    </div>
  )
}

export default function Quote({ formData, updateFormData, onBound, onBack, onRefer, onShopMore }) {
  const pz = formData.pageZero || {}
  const biz = formData.business || {}
  const bindData = formData.bind || {}
  const carrier = bindData.selectedCarrier || 'CNA'
  const carrierMeta = CARRIERS.find(c => c.name === carrier)
  const price = bindData.premium || 5240
  /* A market that turned the risk down at its own questions — nothing to
     price or bind, only the way back to the others. */
  const declined = !!bindData.declined
  const brokerFee = bindData.brokerFee ?? ''
  const fees = feesFor(price, Number(brokerFee) || 0)

  const [presenting, setPresenting] = useState(false)
  const [emailToast, setEmailToast] = useState(false)
  const [binding, setBinding] = useState(false)

  const handleBind = () => {
    if (binding) return
    setBinding(true)
    setTimeout(() => {
      updateFormData('bind', { bound: true, boundAt: new Date().toISOString() })
      onBound && onBound({ premium: price, carrier })
    }, 900)
  }

  const handleEmail = () => setEmailToast(true)

  return (
    <div className="w-full space-y-6">
      {declined ? (
        <DeclinedNotice carrier={carrier} carrierMeta={carrierMeta} />
      ) : (
      <>
      {/* Eligibility banner — reuses the shared Banner primitive */}
      <Banner icon="check">
        <b className="text-gray-900">Good news!</b>{' '}
        This policy is eligible for Bind Online without underwriting review.
      </Banner>

      {/* Quote summary — the market it is with, and what it costs. The
          risk's own details are on the pages behind this one; repeating
          them here only pushed the total below the fold. */}
      {/* Two columns, as the prototype has it: what it costs on the left,
          what you can do about it on the right. Spreading the figures the
          width of the card put 500px between a label and its number;
          shrinking the card instead left the same emptiness beside it.
          Giving the space a job solves both. */}
      <div className="rounded-2xl p-6" style={{ background: 'white', border: '1px solid #E5E7EB' }}>
        {/* The carrier's mark at full width, unboxed — the treatment it had
            on the price card and the market tiles, so the market reads the
            same from choosing it to binding it. A 44px square crushed the
            wide wordmarks to a smudge. The mark names the carrier (as its
            alt text too), so the name is printed only when there is no mark. */}
        <div className="flex items-center gap-5 min-w-0 pb-5" style={{ borderBottom: '1px solid #F3F4F6' }}>
          {carrierMeta
            ? <CarrierLogo carrier={carrierMeta} band named className="im-carrier-tile-bare !px-0" />
            : <p className="text-[15px] font-bold text-gray-900 leading-tight">{carrier}</p>}
          {carrierMeta?.sub && (
            <p className="text-[12px] text-gray-500 pl-5" style={{ borderLeft: '1px solid #E5E7EB' }}>
              {carrierMeta.sub}
            </p>
          )}
        </div>

        <div className="flex flex-col lg:flex-row lg:items-stretch gap-6 lg:gap-0 pt-3">
          <div className="w-full lg:w-[440px] shrink-0 lg:pr-10">
          <SummaryRow label="Workers' comp premium" value={money2(price)} />
          <SummaryRow label="BTIS service fee" value={money2(fees.service)} />
          <div className="flex items-center justify-between gap-4 py-2.5" style={{ borderBottom: '1px solid #F3F4F6' }}>
            <span className="text-xs text-gray-500">Broker fee</span>
            {/* The agent's own fee, set here and carried into billing — the
                only number on this page they can move. */}
            {/* The house Input, not a hand-rolled one — the raw element
                missed focus:outline-none and wore Chrome's amber focus
                ring, which read as a validation error. */}
            <span className="relative inline-flex items-center w-32">
              <span className="absolute left-3.5 text-sm text-gray-400 pointer-events-none z-10">$</span>
              <Input
                className="w-full"
                align="right"
                digits
                value={brokerFee}
                onChange={v => updateFormData('bind', { brokerFee: v })}
                placeholder="0"
              />
            </span>
          </div>
          {/* The same 10px above and below as every row above it — it was
              16 on top and nothing underneath, so the total sat high in its
              own line and flush against the bottom of the card. */}
          <div className="flex items-center justify-between gap-4 py-2.5 mt-1.5">
            <span className="text-sm font-semibold text-gray-700">Grand total</span>
            <span className="text-2xl font-bold leading-none">
              <BrandText>{money2(fees.total)}</BrandText>
            </span>
          </div>
          </div>

          {/* What the agent can do with this quote, beside it rather than
              under it — the bind leads, the two ways to hand it to the
              client follow. Stacked and of one width: in a row they wrapped
              two-and-one at anything short of a very wide window.

              The column spans the figures beside it — its first button
              drops the same 10px below the rule that the first fee row's
              text does, its last ends level with the grand total, and the
              three space themselves evenly between. */}
          {/* A rule rather than a stretch of white: the two halves are
              what it costs and what to do about it, and the gap between
              them was wide enough to read as a mistake. */}
          <div
            className="flex flex-col gap-2.5 w-full lg:flex-1 lg:gap-0 lg:justify-between lg:pt-2.5 lg:pl-10 lg:border-l"
            style={{ borderColor: 'var(--line)' }}
          >
            <PrimaryButton onClick={handleBind} disabled={binding} className="w-full">
              {binding ? 'Binding…' : 'Bind online'}
            </PrimaryButton>
            <button
              type="button"
              onClick={() => setPresenting(true)}
              className="im-btn-outline h-10 px-6 w-full inline-flex items-center justify-center rounded-xl text-sm font-semibold"
            >
              Download quote
            </button>
            <button
              type="button"
              onClick={handleEmail}
              className="im-btn-outline h-10 px-6 w-full inline-flex items-center justify-center rounded-xl text-sm font-semibold"
            >
              Email quote
            </button>
          </div>
        </div>
      </div>
      </>
      )}

      {/* Shop more as its own bar, above the referral — the way back to the
          other markets comes before handing the risk to an underwriter. */}
      {onShopMore && (
        <div className="rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
          style={{ background: 'var(--surface-card)', border: '1px solid var(--line)' }}>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-gray-700">Want to compare other carriers?</p>
            <p className="text-[12px] text-gray-500">Select Shop more carriers to return to the Price Indication page and review available carriers again.</p>
          </div>
          {/* The brand gradient, so it reads as the move to make — the
              referral beside it stays an outline. */}
          <PrimaryButton onClick={onShopMore} className="shrink-0">Shop more carriers</PrimaryButton>
        </div>
      )}

      {onRefer && (
        <div className="rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
          /* The card surface — --surface-soft is the page's own colour, so
             the panel had nothing but its hairline. */
          style={{ background: 'var(--surface-card)', border: '1px solid var(--line)' }}>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-gray-700">Didn't find the right quote?</p>
            <p className="text-[12px] text-gray-500">Refer this submission to an underwriter for manual review.</p>
          </div>
          <button
            type="button"
            onClick={onRefer}
            className="im-btn-outline h-9 px-4 inline-flex items-center justify-center rounded-lg text-xs font-semibold shrink-0"
          >
            Refer to underwriter
          </button>
        </div>
      )}

      {/* Page navigation, which is not one of the quote's own actions. */}
      {onBack && (
        <div>
          <button
            type="button"
            onClick={onBack}
            className="h-10 px-6 min-w-[112px] inline-flex items-center justify-center rounded-xl text-sm font-semibold"
            style={{ background: 'transparent', color: '#6B7280', border: '1px solid var(--line)' }}
          >
            Back
          </button>
        </div>
      )}

      {presenting && (
        <ClientPresentModal
          total={fees.total}
          carrier={carrier}
          effectiveDate={pz.effectiveDate || '08/01/2026'}
          businessName={biz.name}
          onClose={() => setPresenting(false)}
        />
      )}

      {emailToast && (
        <Modal
          title="Quote emailed"
          width={440}
          onDismiss={() => setEmailToast(false)}
          footerAlign="end"
          footer={<ModalButton onClick={() => setEmailToast(false)}>OK</ModalButton>}
        >
          <p className="text-[14px] text-gray-600 leading-relaxed">
            Quote emailed to <b className="text-navy">Agent@btisinc.com</b>.
            Please contact BTIS if this email is incorrect.
          </p>
        </Modal>
      )}
    </div>
  )
}
