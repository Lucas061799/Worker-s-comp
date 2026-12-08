/* ──────────────────────────────────────────────────────────────────────────
   Workers' Comp — shared step primitives.

   Adapted verbatim from Inland Marine's primitives.jsx so both flows share
   one vocabulary. Every class it emits (im-*) is defined in index.css.
   ────────────────────────────────────────────────────────────────────────── */

import { Children, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import markAmtrust from '../../assets/carrier-amtrust.png'
import markGuard from '../../assets/carrier-clearspring.png'
import markCna from '../../assets/carrier-cna.svg'
import markGreatAmerican from '../../assets/carrier-greatamerican.svg'
import markPie from '../../assets/carrier-pie.png'
import markEmployers from '../../assets/carrier-employers.png'
import markIcwZenith from '../../assets/carrier-icwzenith.png'

export const BRAND_GRADIENT = 'linear-gradient(88.09deg, #5C2ED4 0.11%, #A614C3 63.8%)'

/* Close a popover when the pointer taps somewhere else. */
function useClickAway(ref, onAway) {
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) onAway() }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [ref, onAway])
}

/* Gradient text — the accent for anything that reads as "brand". */
export function BrandText({ children, className = '' }) {
  return (
    <span
      className={className}
      style={{
        background: BRAND_GRADIENT,
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        backgroundClip: 'text',
      }}
    >
      {children}
    </span>
  )
}

/* Section header. Space above, bold title over a hairline, optional
   subtitle underneath, and an optional control on the title's own line —
   the title keeps the left, so the two never trade places. */
export function StepHeader({ title, subtitle, aside }) {
  return (
    <div className="pt-6 md:pt-8 mb-4 md:mb-5">
      <div className="pb-3 md:pb-4 border-b" style={{ borderColor: '#D1D5DB' }}>
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base md:text-lg font-bold text-navy">{title}</h2>
          {aside && <div className="shrink-0">{aside}</div>}
        </div>
        {subtitle && <p className="text-sm text-gray-500 leading-relaxed max-w-2xl mt-1.5">{subtitle}</p>}
      </div>
    </div>
  )
}

/* A demo switch, not part of the flow: the same screen drawn more than one
   way, so a reviewer can put the treatments side by side. A quiet segmented
   track — the state tabs' old look, kept here where a demo control should
   not compete with the page. */
export function VersionSwitch({ options, value, onChange, label = 'Layout version' }) {
  return (
    <div className="im-seg-track inline-flex items-center gap-1" role="group" aria-label={label}>
      {options.map(opt => {
        const on = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={on}
            title={opt.title}
            className={`im-seg-tab px-2.5 h-7 rounded-lg text-[11.5px] font-bold transition ${on ? 'im-seg-tab-on' : ''}`}
          >
            <span className={on ? 'im-seg-tab-name' : undefined}>{opt.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/* Each carrier's own mark, taken from the carrier's own site: SVG where they
   publish one, their highest-resolution bitmap otherwise. Keyed by the id in
   CARRIERS, so a carrier with no mark yet falls back to the grey glyph rather
   than wearing somebody else's — which is what the tiles used to do, AmTrust
   showing Coterie's. */
const CARRIER_MARKS = {
  amtrust:       markAmtrust,
  clearspring:   markGuard,
  cna:           markCna,
  greatamerican: markGreatAmerican,
  pie:           markPie,
  employers:     markEmployers,
  icwzenith:     markIcwZenith,
}

/* The band the mark gets when it stands alone, as the signature of a card.
   A square was the wrong frame for it: fitted inside one, every lockup came
   out the same width and a wildly different height, so AmTrust's stacked
   mark painted 64x60 and the GUARD wordmark painted 64x17 — the same marks,
   read at four times the weight. The band is wide and short instead, and the
   mark is capped on both axes, so a wordmark runs to the full width while a
   stacked one is held by the height. The box's own height is fixed for all
   of them, which is what puts the row on one centre line.

   Measured against the marks we carry, whose ink runs 1.07:1 (AmTrust) to
   3.68:1 (GUARD): nothing paints shorter than 39px or taller than 58px now,
   where the square gave 17px to 60px. */
const BAND = { box: 64, width: 144, ink: 58 }

/* Optical correction, applied on top of the band. Fitting to a box sizes a
   mark by its bounding ratio, and a bounding box is not what the eye reads:
   CNA is three bold letters with nothing around them, so at the band's full
   width it came out heavier than every mark beside it. A number here is the
   fraction of the band that mark is allowed, and only marks that read wrong
   need one. */
const MARK_SCALE = { cna: 0.7 }

/* A carrier's mark, on a white ground in dark mode. White is the one thing
   that does not follow the theme: these are navy, red and grey marks drawn
   for paper, and the carriers publish no light-on-dark variants. In light
   mode the ground is invisible against the card; in dark mode it is what
   the mark needs to be read at all.

   `band` is for the card that shows the mark alone. Without it the tile is
   the small square chip that sits beside a carrier's name. `bandScale`
   enlarges a band for a card where the mark is the whole point of it. */
export function CarrierLogo({ carrier, size = 40, band = false, bandScale = 1, named = false, className = '' }) {
  const mark = CARRIER_MARKS[carrier?.id]
  const optical = (MARK_SCALE[carrier?.id] ?? 1) * bandScale
  return (
    <div
      className={`im-carrier-tile rounded-xl inline-flex items-center justify-center shrink-0 ${className}`}
      /* Width is left to the content in a band, so the white ground in dark
         mode hugs the mark rather than trailing off past a short one. */
      style={band
        ? { height: BAND.box * bandScale, padding: '0 8px' }
        : { width: size, height: size, padding: Math.round(size * (mark ? 0.13 : 0.2)) }}
      title={carrier?.name}
    >
      {mark ? (
        /* Decorative where the carrier is named beside it; `named` is for the
           card that shows the mark alone, where this is the only thing a
           screen reader has to go on. */
        <img
          src={mark}
          alt={named ? carrier.name : ''}
          /* Height is given rather than capped: one of these marks is an SVG
             with no usable intrinsic size, and on `height: auto` it laid out
             at nothing at all. With the height set, the width follows the
             ratio, maxWidth holds the wide wordmarks, and `contain` keeps
             them in proportion inside the box that clamping leaves. */
          style={band
            ? {
                height: BAND.ink * optical,
                width: 'auto',
                maxWidth: BAND.width * optical,
                objectFit: 'contain',
              }
            : { width: '100%', height: '100%', objectFit: 'contain' }}
        />
      ) : (
        <svg
          width={Math.round((band ? BAND.ink : size) * 0.46)}
          height={Math.round((band ? BAND.ink : size) * 0.46)}
          viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="1.5"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="8.5" cy="9.5" r="1.5" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 15l-5-5L5 20" />
        </svg>
      )}
    </div>
  )
}

/* Uppercase label above a group of fields. `plain` is for the same type set
   as a table's column heading or a single field's caption, which is not the
   start of a group and so does not take the group heading's Razz dash.
   A group heading is set 2px larger than a plain caption, so it reads as
   the start of a section rather than as one more label in it. */
export function SectionLabel({ children, className = '', plain = false }) {
  return (
    <div className={`im-section-label${plain ? ' im-section-label--plain text-[11px]' : ' text-[13px]'} font-semibold uppercase tracking-[0.1em] text-gray-400 mb-2.5 pl-0.5 ${className}`}>
      {children}
    </div>
  )
}

/* Labelled card holding a set of fields. */
export function FieldGroup({ label, children, className = '' }) {
  return (
    <div className={className}>
      {label && <SectionLabel>{label}</SectionLabel>}
      <div className="im-field-card rounded-xl p-5 sm:p-6" style={{ background: '#F9FAFB', border: '1px solid #E5E7EB' }}>
        {children}
      </div>
    </div>
  )
}

/* The compact answer list: the card supplies the side padding, the rows
   supply the rhythm, and divide-y draws rules only between them so the
   last row never leaves a hairline above the card's edge. Use this
   wherever a page asks a run of short questions — a full-width toggle
   per question reads as an oversized control for a binary answer. */
export function RowGroup({ label, children, className = '' }) {
  return (
    <div className={className}>
      {label && <SectionLabel>{label}</SectionLabel>}
      {/* Same card as FieldGroup's, so it takes the page's surface
          treatment with it — a run of questions is a card standing on the
          ground like any other. */}
      <div className="im-field-card rounded-xl px-5 sm:px-6 py-1 divide-y divide-[#F3F4F6]"
        style={{ background: '#F9FAFB', border: '1px solid #E5E7EB' }}>
        {children}
      </div>
    </div>
  )
}

/* One row of a RowGroup: the question on the left, its control on the
   right, on a 56px line so pills and selects sit level down the column. */
export function AnswerRow({ label, help, stacked = false, children }) {
  const question = (
    <span className="text-sm text-gray-800 min-w-0">
      {label}
      {help && <span className="block text-[11px] text-gray-400 mt-0.5 leading-snug">{help}</span>}
    </span>
  )

  /* A control with more than two or three options runs out of room beside
     its question and pushes the text into a second line. Stacked gives the
     answer the full width on its own row instead. */
  if (stacked) {
    return (
      <div className="py-3">
        {question}
        <div className="mt-2.5">{children}</div>
      </div>
    )
  }

  return (
    <div className="flex items-center justify-between gap-4 min-h-[56px] py-1.5">
      {question}
      <span className="flex items-center gap-3 shrink-0">{children}</span>
    </div>
  )
}

/* The centred dialog, mirrored from CBIC's Modal so every confirmation in
   the app is one definition rather than a hand-rolled copy that drifts:
   a 17px tracked title over a hairline, 14px body, and a footer that puts
   the secondary left and the primary right. */
export function Modal({ title, onDismiss, children, footer, footerAlign = 'between', width = 420 }) {
  return (
    <div
      /* Marked, because this renders where it is written rather than through
         a portal: on a card that is itself pressable, a click meant for the
         dialog or its backdrop would otherwise bubble into the card. */
      data-overlay=""
      className="bop-page fixed inset-0 z-[10000] flex items-center justify-center p-6"
      style={{ background: 'rgba(15,10,40,0.4)', backdropFilter: 'blur(4px)' }}
      onClick={onDismiss}
    >
      <div
        className="im-modal rounded-2xl overflow-hidden"
        style={{ width, maxWidth: '100%', boxShadow: '0 24px 64px rgba(15,10,40,0.28)' }}
        onClick={e => e.stopPropagation()}
      >
        {title && (
          <div className="px-7 pt-6 pb-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-[17px] font-bold text-navy tracking-wide">{title}</h3>
              {onDismiss && (
                <button
                  type="button"
                  onClick={onDismiss}
                  aria-label="Close"
                  className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 -mr-1 transition hover:bg-gray-50"
                  style={{ border: '1px solid var(--line)' }}
                >
                  <svg className="w-3 h-3" fill="none" stroke="#9CA3AF" strokeWidth="2.2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
            <div className="mt-4" style={{ borderBottom: '1px solid var(--line-soft)' }} />
          </div>
        )}
        <div className="px-7 pb-7">{children}</div>
        {/* Wrap so a pair of long labels stacks rather than spilling past
            the sheet's edge, whatever width the dialog is given. A pair
            spreads — the way out on the left, the way on on the right —
            but a lone acknowledgement has nothing to sit opposite, so it
            goes where the eye already is: `footerAlign="end"`. */}
        {footer && (
          <div className={`px-7 pb-7 flex flex-wrap items-center gap-3 ${
            footerAlign === 'end' ? 'justify-end' : 'justify-between'}`}>
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

/* A panel on the right edge, from under the top bar to the bottom of the
   window. It does not cover the form: while it is open the page's main
   column narrows by its width (html[data-side-sheet] in index.css), so what
   it explains stays in view beside it. Escape or the X puts it away.

   Through a portal, because it is often opened from a pressable card whose
   hover lift is a transform — and a transform makes a fixed child fixed to
   the card rather than to the window. Marked as an overlay all the same,
   since React still bubbles its clicks up to that card.

   One at a time: opening a sheet tells any other open one to close, so two
   are never stacked on the same edge. */
let openSheetCount = 0

export function SideSheet({ title, onClose, children }) {
  const id = useId()
  // Start where the scrolling column starts, below the brand bar.
  const [top] = useState(() => document.querySelector('#root main')?.getBoundingClientRect().top ?? 0)
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose }, [onClose])

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onCloseRef.current() }
    const onOther = (e) => { if (e.detail !== id) onCloseRef.current() }
    window.addEventListener('keydown', onKey)
    window.addEventListener('im-side-sheet-open', onOther)
    window.dispatchEvent(new CustomEvent('im-side-sheet-open', { detail: id }))
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('im-side-sheet-open', onOther)
    }
  }, [id])

  /* Counted rather than set and cleared, so a sheet closing as another
     opens does not take the column's margin away from the one still open. */
  useEffect(() => {
    const root = document.documentElement
    openSheetCount += 1
    root.setAttribute('data-side-sheet', '')
    return () => {
      openSheetCount -= 1
      if (openSheetCount === 0) root.removeAttribute('data-side-sheet')
    }
  }, [])

  return createPortal(
    <aside role="dialog" aria-label={title} data-overlay=""
      style={{ top }}
      className="im-sheet fixed right-0 bottom-0 z-40 w-[360px] max-w-full overflow-hidden flex flex-col">
      <div className="flex items-center gap-3 px-5 pt-5 pb-3">
        <h3 className="flex-1 text-[15px] font-bold text-navy">{title}</h3>
        <button type="button" onClick={onClose} aria-label="Close"
          className="im-sheet-close w-7 h-7 rounded-full flex items-center justify-center shrink-0">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
            <path strokeLinecap="round" d="M7 7l10 10M17 7L7 17" />
          </svg>
        </button>
      </div>
      {children}
    </aside>,
    document.body,
  )
}

export function ModalButton({ children, onClick, variant = 'primary' }) {
  const primary = variant === 'primary'
  return (
    <button
      type="button"
      onClick={onClick}
      /* One height for both, set rather than left to padding — the ghost
         also carries a border, so equal padding would still measure short. */
      className={`h-11 inline-flex items-center justify-center shrink-0 whitespace-nowrap rounded-xl text-sm transition ${primary
        ? 'px-6 font-bold text-white hover:opacity-90'
        : 'px-5 font-medium text-gray-500 hover:bg-gray-50'}`}
      /* Commercial Auto's secondary button: no fill, a 1px --line stroke and
         gray-500 text. It used to take --surface, which in dark is the page
         colour — darker than the card it sits on, so it read as a hole
         punched in the sheet. Transparent simply inherits the card. */
      style={primary
        ? { background: BRAND_GRADIENT, boxShadow: '0 4px 18px rgba(92,46,212,0.30)' }
        : { border: '1px solid var(--line)', background: 'transparent' }}
    >
      {children}
    </button>
  )
}

/* Brand-tinted banner — carrier context the agent needs before answering. */
export function Banner({ children, icon = true }) {
  /* `check` for a banner that confirms something went the agent's way;
     the default circled "i" for one that simply states a fact. Both are
     drawn in the brand gradient — the wash behind them carries the tone,
     so a second colour would be the only thing on the page saying it. */
  const check = icon === 'check'
  return (
    <div className="im-banner rounded-xl px-4 py-3.5 flex gap-3 items-start">
      {icon && (
        /* The same washed disc the info panels put their mark in, so a
           banner and a panel read as the same family. The glyph takes
           currentColor from the disc, which is what carries it into
           dark mode. */
        <span className="im-panel-icon w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-px">
          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
            {check ? (
              <path d="M4 12.5l5 5 11-11" strokeWidth="3"
                strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <>
                <circle cx="12" cy="12" r="9" strokeWidth="2" />
                <path d="M12 11v5M12 8h.01" strokeWidth="2.4" strokeLinecap="round" />
              </>
            )}
          </svg>
        </span>
      )}
      <div className="text-[13px] leading-relaxed text-gray-600 flex-1 min-w-0">{children}</div>
    </div>
  )
}

/* A note under a group of fields: an icon and one grey line. */
/* A 2px stroke outline, drawn the way the design system draws an alert mark
   — it lists a filled Material icon under "Don't". The dot is a zero-length
   line, so it only paints with a round cap. */
export function AlertGlyph({ className = 'w-3.5 h-3.5', gradient = false }) {
  const id = useId()
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none"
      stroke={gradient ? `url(#${id})` : 'currentColor'}
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {gradient && (
        <defs>
          <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" className="im-brand-stop-a" />
            <stop offset="100%" className="im-brand-stop-b" />
          </linearGradient>
        </defs>
      )}
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4.5M12 16.5h.01" />
    </svg>
  )
}

/* The mark for a note the agent has to act on rather than simply read. The
   same 2px outline AlertGlyph is drawn in, so a panel does not change
   drawing style when it changes tone. */
export function WarnGlyph({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3.2 22 20.8H2z" />
      <path d="M12 10v4M12 17.4h.01" />
    </svg>
  )
}

/* A note in a panel. On a single-line note the icon and the copy end up
   centred against each other; on a longer one they both start at the top —
   which is what the eye wants in each case, and what a fixed items-start or
   items-center can only get right one at a time.

   No measuring needed: the text box carries the disc's height as a minimum
   and centres its own content. One line and the box is exactly the disc's
   height, so the line centres on it; two and the box grows past it, so both
   sit at the top. */
/* The mark for a panel that reports something that went right. */
export function CheckGlyph({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 13l4 4L19 7" />
    </svg>
  )
}

/* The design system's alert, transcribed: a neutral surface, a 12px radius,
   16px of padding and a 12px gap, with the brand as the only accent — a
   20px stroke mark and a gradient title over a muted description. It has no
   severity variants there and no tinted surface; `warn` and `stop` stay
   because this flow does have two states that must not read as notes — a
   payroll rule the agent has to follow, and a risk with nothing to quote. */
export function InfoPanel({ children, icon, lead, tone = 'info', footer, className = '' }) {
  const info = tone === 'info'
  const variant = info ? '' : ` im-info-panel--${tone}`
  /* Good news is a short line, so it spans three quarters of the column
     rather than stretching its text across the whole of it. */
  const width = tone === 'good' ? ' sm:w-3/4' : ''
  return (
    <div className={`im-info-panel${variant} rounded-xl p-4 flex items-start gap-3${width} ${className}`}>
      {/* Every panel's mark sits in a tinted disc, the neutral one included:
          the brand wash for info, the tone's own for the rest. The neutral
          mark used to float bare at 20px with a gradient stroke; in the disc
          it takes the flat brand purple at 14px, like its toned siblings,
          since a gradient inside a gradient wash reads as neither. */}
      <span className={`im-panel-icon${info ? '' : ` im-panel-icon--${tone}`} w-7 h-7 rounded-full flex items-center justify-center shrink-0`}>
        {icon || (info
          ? <AlertGlyph />
          : tone === 'good'
            ? <CheckGlyph />
            : <WarnGlyph />)}
      </span>
      <span className="flex-1 min-w-0 min-h-5 flex flex-col justify-center">
        {/* Only the neutral alert's title wears the gradient; a toned panel
            already has a colour, and two in one line is one too many. */}
        {lead && (
          <span className={`text-[13px] font-semibold leading-[18px] ${info ? 'im-alert-title' : 'text-navy'}`}>
            {lead}
          </span>
        )}
        {children && (
          <p className={`text-[12px] leading-[18px] im-alert-desc ${lead ? 'mt-1' : ''}`}>{children}</p>
        )}
        {footer && <div className="mt-2.5">{footer}</div>}
      </span>
    </div>
  )
}

export function InfoLine({ children, className = '', icon = 'info' }) {
  return (
    /* The same box the panel notes use, scaled down for a single line: it sat
       loose on the page as bare text and a glyph, which read as a different
       component from the notes directly above it. */
    <p className={`im-info-panel rounded-xl px-4 py-3 flex items-center gap-2.5 text-[12px] leading-[18px] ${className}`}>
      <span className="im-panel-mark w-4 h-4 flex items-center justify-center shrink-0">
        <AlertGlyph className="w-4 h-4" gradient />
      </span>
      <span className="im-alert-desc">{children}</span>
    </p>
  )
}

/* Quiet panel that explains what a ticked checkbox means. */
export function NotePanel({ title, children }) {
  return (
    <div className="rounded-xl px-4 py-3" style={{ background: '#F9FAFB', border: '1px solid #E5E7EB' }}>
      <p className="text-[13px] font-semibold text-gray-700">{title}</p>
      {children && <p className="text-[12.5px] text-gray-500 mt-0.5 leading-relaxed">{children}</p>}
    </div>
  )
}

/* Tag chip — SIC / NAICS / coverage family. */
export function Tag({ children, tone = 'default', size = 'md', shape = 'pill' }) {
  /* The brand tone wears the gradient, not a flat violet — the same
     purple-to-magenta wash the radio pills take, with the text to match. */
  const brand = tone === 'brand'
  /* The teal tone carries its colours in a class rather than inline, so the
     dark-mode shims that match on inline styles cannot repaint it. */
  const teal = tone === 'teal'
  const styles = brand
    ? {
        background: 'linear-gradient(88.09deg, rgba(92,46,212,0.08) 0%, rgba(166,20,195,0.08) 100%)',
        border: '1px solid rgba(92,46,212,0.18)',
      }
    : teal
      ? undefined
      : { background: 'white', border: '1px solid #E5E7EB', color: '#6B7280' }
  /* `sm` rides inside a field label, where the full-size chip makes the
     label row taller than a plain one beside it and knocks the two columns
     out of line. */
  const sizing = size === 'sm'
    ? 'px-2 py-0 h-[18px] text-[10px] tracking-[0.04em]'
    : 'px-2.5 py-1 text-[11px]'
  /* A pill reads as a token — a tier, a flag, a value in a list. A thing the
     row is *about*, like the state a card belongs to, takes the squarer
     status-chip corner instead: 6px, the radius the design system gives that
     family. */
  const corner = shape === 'chip' ? 'rounded-md' : 'rounded-full'
  return (
    <span className={`inline-flex items-center font-semibold ${corner} ${sizing}${teal ? ' im-tag-teal' : ''}`} style={styles}>
      {brand ? <BrandText>{children}</BrandText> : children}
    </span>
  )
}

/* Info dot with a hover-opened definition card. */
export function InfoDot({ text, title, label = 'What this covers' }) {
  const [open, setOpen] = useState(false)
  const [popStyle, setPopStyle] = useState({})
  const ref = useRef(null)
  const btnRef = useRef(null)
  useClickAway(ref, () => setOpen(false))

  /* Fixed, and positioned off the trigger — the same escape the Select
     dropdown makes. Absolute put the card inside the page's scroller, so
     an overflow ancestor clipped it. */
  useEffect(() => {
    if (!open || !btnRef.current) return
    const recalc = () => {
      if (!btnRef.current) return
      const r = btnRef.current.getBoundingClientRect()
      const width = Math.min(320, window.innerWidth - 32)
      // flip left or above rather than running off the edge
      const left = Math.min(Math.max(12, r.left), window.innerWidth - width - 12)
      const below = r.bottom + 8
      const flipUp = below + 180 > window.innerHeight
      setPopStyle({
        position: 'fixed',
        left,
        ...(flipUp ? { bottom: window.innerHeight - r.top + 8 } : { top: below }),
        width,
        zIndex: 10001,
      })
    }
    recalc()
    window.addEventListener('scroll', recalc, true)
    window.addEventListener('resize', recalc)
    return () => {
      window.removeEventListener('scroll', recalc, true)
      window.removeEventListener('resize', recalc)
    }
  }, [open])

  return (
    <span className="relative inline-flex" ref={ref}>
      <button
        ref={btnRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        data-open={open}
        onClick={() => setOpen(v => !v)}
        className="im-info-dot w-4 h-4 rounded-full flex items-center justify-center"
      >
        <span className="text-[10px] font-bold leading-none">i</span>
      </button>

      {open && (
        <span
          role="dialog"
          aria-label={title || label}
          /* The dot often sits inside a SectionLabel, which is uppercase
             and tracked — the card must not inherit either. */
          style={{ ...popStyle, textTransform: 'none', letterSpacing: 'normal' }}
          className="im-info-pop block rounded-2xl overflow-hidden text-left normal-case"
        >
          <span className="im-info-pop-head flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-[13px] font-bold leading-snug" style={{ color: 'var(--ink)' }}>{title || label}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="im-info-pop-close w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition"
            >
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </span>
          <span className="block px-4 py-3.5 text-[12.5px] text-gray-600 leading-relaxed">{text}</span>
        </span>
      )}
    </span>
  )
}


/* $ inside a spinning ring. */
export function PriceTicker({ isDark = false }) {
  return (
    <div
      className="shrink-0 relative flex items-center justify-center"
      style={{ width: 24, height: 24 }}
      aria-label="Waiting on this carrier"
    >
      <svg
        width="24" height="24" viewBox="0 0 24 24" fill="none"
        className="absolute inset-0 animate-spin"
        style={{ animationDuration: '1.1s' }}
      >
        <defs>
          <linearGradient id="imSpinG" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#5C2ED4" /><stop offset="100%" stopColor="#A614C3" />
          </linearGradient>
        </defs>
        <circle cx="12" cy="12" r="10" stroke={isDark ? 'rgba(255,255,255,0.10)' : '#E5E7EB'} strokeWidth="2" />
        <path d="M22 12a10 10 0 0 0-10-10" stroke="url(#imSpinG)" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span
        className="relative text-[11px] font-bold"
        style={{
          background: BRAND_GRADIENT,
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
        }}
      >
        $
      </span>
    </div>
  )
}

/* Switch. Off is a neutral track; on is the brand gradient. */
export function Toggle({ checked, onChange, ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className="relative w-10 h-[22px] rounded-full shrink-0 transition-all"
      style={{ background: checked ? BRAND_GRADIENT : '#D1D5DB' }}
    >
      <span
        className="im-toggle-knob absolute top-[3px] w-4 h-4 rounded-full transition-all"
        style={{ left: checked ? '21px' : '3px', boxShadow: '0 1px 3px rgba(0,0,0,0.25)' }}
      />
    </button>
  )
}

/* Yes / No pair — the house control from GL-BOP / CBIC:
   a rounded-lg button with a radio dot on the left and the label
   on the right, a purple ring and a light tinted fill when on. */
/* The house radio pill, in a row. YesNo is the two-option case; pass
   `options` for anything wider (coverage status, claim type). */
export function Segmented({ options, value, onChange, name, className = '', size = 'pill' }) {
  return (
    <div className={`flex flex-wrap gap-2.5 ${className}`} role="radiogroup" aria-label={name}>
      {options.map(opt => {
        const v = typeof opt === 'string' ? opt : opt.value
        const labelText = typeof opt === 'string' ? opt : opt.label
        const on = value === v
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange && onChange(v)}
            /* Two sizes. A question that stands on its own under its
               label keeps the pill's own 30px — at 42px a lone Yes/No pair
               looks like two buttons rather than one answer. Beside an
               Input it takes the field's 42px and side padding, because
               there it is answering the same row and a short pill next to
               a tall box reads as a chip dropped in. */
            className={`inline-flex items-center gap-2 rounded-lg border transition-all text-xs font-medium ${
              size === 'field' ? 'h-[42px] px-3.5' : 'px-3 py-1.5'
            } ${on ? 'yn-on' : 'yn-off'}`}
          >
            <span
              className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                on ? 'yn-ring' : 'yn-off-ring'
              }`}
            >
              {on && <span className="w-1.5 h-1.5 rounded-full yn-dot" />}
            </span>
            {labelText}
          </button>
        )
      })}
    </div>
  )
}

const YES_NO = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]

export function YesNo({ value, onChange, name, className = '', size = 'pill' }) {
  return (
    <Segmented
      options={YES_NO}
      value={value}
      onChange={onChange}
      name={name}
      size={size}
      className={`gap-4 ${className}`}
    />
  )
}

/* A row of mutually exclusive choices — same look as YesNo. */
export function PillGroup({ options, value, onChange, label, className = '' }) {
  return (
    <div className={`flex flex-wrap gap-2 ${className}`} role="radiogroup" aria-label={label}>
      {options.map(opt => {
        const v = opt.value ?? opt
        const l = opt.label ?? opt
        const selected = v === value
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(v)}
            className={`px-5 py-1.5 rounded-full text-[13px] font-semibold transition-all ${
              selected ? 'force-white-text' : 'border-[1.5px]'
            }`}
            style={selected
              ? { background: BRAND_GRADIENT, color: 'white' }
              : { background: 'white', borderColor: '#E5E7EB', color: '#6B7280' }}
          >
            {l}
          </button>
        )
      })}
    </div>
  )
}

/* Question card — GL-BOP / CBIC shape: soft grey fill, grey line, p-4.
   The error border swaps to red-200 while the question is unanswered. */
export function QuestionCard({ error = false, className = '', children }) {
  return (
    <div
      className={`rounded-xl p-4 ${className}`}
      style={{ background: '#F9FAFB', border: `1px solid ${error ? '#FCA5A5' : '#E5E7EB'}` }}
    >
      {children}
    </div>
  )
}

/* One question: label, YesNo pair, and any follow-up branch.
   Label typography follows CBIC's ToggleQuestion — 13px semibold
   gray-600, wide tracking — not the softer text-sm gray-800. */
export function QuestionRow({ label, help, value, onChange, error = false, children }) {
  const hasFollowUp = Children.toArray(children).some(Boolean)

  return (
    <QuestionCard error={error}>
      <p className={`block text-[13px] font-semibold mb-2.5 tracking-wide ${error ? 'text-red-500' : 'text-gray-600'}`}>
        {label}
      </p>
      {help && <p className="text-[12px] text-gray-400 -mt-1.5 mb-2.5 leading-relaxed max-w-2xl">{help}</p>}
      <YesNo value={value} onChange={onChange} name={label} />
      {hasFollowUp && <div className="mt-4 pt-4 im-rule">{children}</div>}
    </QuestionCard>
  )
}

/* Warning / error line. */
export function FieldError({ children, className = '' }) {
  return (
    <p className={`text-[10px] text-red-500 mt-1 flex items-center gap-1 ${className}`}>
      <span>⚠</span> {children}
    </p>
  )
}

/* Removes the row it sits in. */
export function RemoveButton({ onClick, label = 'Remove' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="im-remove w-6 h-6 rounded-full flex items-center justify-center shrink-0"
    >
      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
        <path d="M6 18L18 6M6 6l12 12" />
      </svg>
    </button>
  )
}

/* Dashed "add another" action. */
export function AddAnother({ onClick, children, disabled = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`add-another-btn w-full flex items-center justify-center gap-2 text-xs font-semibold border border-dashed rounded-xl px-4 py-3 transition ${
        disabled ? 'add-another-btn--disabled' : 'border-[#A614C3]/30'
      }`}
    >
      {/* The start of the gradient the label carries, so the mark and the
          words read as one sweep rather than two different purples. */}
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={disabled ? undefined : { color: '#5C2ED4' }}>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
      </svg>
      <span className={disabled ? '' : 'text-gradient'}>{children}</span>
    </button>
  )
}

/* Primary gradient button.

   `soft` is off without being `disabled`: it reads the same, and announces
   the same through aria-disabled, but still takes the press. A button that
   cannot be pressed also cannot say why it is off, and on a page where the
   thing left unanswered is behind a tab the agent is not looking at, why is
   the whole of what they need. */
export function PrimaryButton({ children, onClick, disabled = false, soft = false, className = '' }) {
  const off = disabled || soft
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-disabled={off || undefined}
      className={`h-10 px-6 min-w-[112px] inline-flex items-center justify-center rounded-xl text-sm font-bold transition-all ${off ? '' : 'force-white-text'} ${className}`}
      style={off
        ? { background: 'var(--fill-disabled)', color: '#9CA3AF', cursor: 'not-allowed' }
        : { background: BRAND_GRADIENT, color: 'white', boxShadow: '0 4px 16px rgba(92,46,212,0.28)' }}
    >
      {children}
    </button>
  )
}

/* Back / Continue footer for a step. */
export function StepNav({ onBack, onContinue, canContinue = true, softBlock = false, hint, continueLabel = 'Continue' }) {
  return (
    <div>
      {hint && (
        <p className={`text-xs mb-3 ${canContinue ? 'text-gray-400' : 'text-gray-500'}`}>
          {hint}
        </p>
      )}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            /* The secondary button, as Commercial Auto draws it — no fill, a
               1px --line stroke, gray-500 text. A white fill went to the page
               colour in dark, under the surface it sits on. */
            className="im-step-back h-10 px-6 min-w-[112px] inline-flex items-center justify-center rounded-xl text-sm font-medium text-gray-500 transition-all"
            style={{ background: 'transparent', border: '1px solid var(--line)' }}
          >
            Back
          </button>
        ) : <span />}
        {/* A screen can advance by something other than this footer — the
            payment one does, through its own Pay button — so Continue is
            optional and the row keeps Back on the left. */}
        {onContinue
          ? (
            <PrimaryButton
              onClick={onContinue}
              disabled={!canContinue && !softBlock}
              soft={!canContinue && softBlock}
            >
              {continueLabel}
            </PrimaryButton>
          )
          : <span />}
      </div>
    </div>
  )
}
