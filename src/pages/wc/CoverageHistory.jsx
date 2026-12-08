import { Input, Select, FormGrid, DateInput } from '../../components/FormField'
import {
  FieldGroup,
  Segmented,
  YesNo,
  InfoPanel,
} from '../../components/wc/primitives'

/* Where the risk stands today. Everything below the status question is
   conditional on it: a lapse needs a reason, and only a risk that has (or
   recently had) a policy can name a carrier and premium. */
const COVERAGE_STATUS = [
  { value: 'inforce',    label: 'Coverage in force' },
  { value: 'lapse',      label: 'Lapse' },
  { value: 'newventure', label: 'New venture' },
  { value: 'noprior',    label: 'No prior' },
]

const PRIOR_YEARS = ['1', '2', '3', '4+']

/* The reasons underwriting actually sorts a lapse by. Typed free, the same
   four answers arrived in a dozen wordings and none of them counted. */
const LAPSE_REASONS = [
  'Non-payment of premium',
  'Prior policy non-renewed and not replaced',
  'No employees for a period of time',
  'Business temporarily closed',
  'Other',
]

/* Why there is no history rather than a hole in one. Underwriting reads a
   business that never needed cover differently from one that could not get
   it, and the difference does not survive being left blank. */
const NO_PRIOR_REASONS = [
  'No employees',
  'Previously exempt',
  'Previously covered under another policy',
  'Previously used subcontractors only',
  'Business operations changed',
  'Previously unable to obtain coverage',
  'Other',
]

/* Label above a pill answer — the shape Business info uses for its
   mailing-address and additional-locations questions. */
function PillField({ label, required, children }) {
  return (
    <div>
      <label className="block text-[13px] font-semibold text-gray-600 mb-2.5 tracking-wide">
        {label}{required && <span className="text-red-400 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  )
}


export default function CoverageHistory({ formData, updateFormData }) {
  const data = formData.history || {}
  const status = data.coverageStatus || 'inforce'
  const claimsPast4 = data.claimsPast4
  const claimCount = data.claimCount ?? 0

  const patch = (partial) => updateFormData('history', partial)

  // Only a risk with a current or recently-lapsed policy has these.
  const hasPriorPolicy = status === 'inforce' || status === 'lapse'
  /* A policy still in force has a current carrier and premium, and no last
     date to give — the cover has not ended. A lapsed one has the same two
     facts in the past tense, and the date the cover stopped. */
  const inForce = status === 'inforce'

  /* Changing the status drops what the new one does not ask for, so an
     answer given under the old one cannot ride along on the submission. */
  const setStatus = (val) => patch({
    coverageStatus: val,
    ...(val === 'lapse' ? {} : { lapseReason: '', lapseReasonOther: '' }),
    ...(val === 'noprior' ? {} : { noPriorReason: '', noPriorReasonOther: '' }),
    ...(val === 'inforce' ? { lastCoverageDate: '' } : {}),
  })

  const setClaims = (val) => {
    /* Yes starts the count at one, as the prototype's field does: the Loss
       history step turns on a count of 1–3, so leaving it at zero meant
       answering Yes did nothing until a number was typed. No clears it, which
       is what takes the step away again. */
    patch(val === 'yes'
      ? { claimsPast4: 'yes', ...(data.claimCount ? {} : { claimCount: 1 }) }
      : { claimsPast4: 'no', claimCount: 0 })
  }


  return (
    <div className="w-full space-y-6">
      {/* Shown when the applicant's FEIN is blocked by another submission in
          the last 30 days. Always on in the mockup — there is no clearance
          check behind it yet. */}
      {/* The lead runs into the sentence rather than standing on a line of
          its own, so the notice reads as one short paragraph. */}
      <InfoPanel tone="warn" className="sm:w-3/4">
        <b className="font-semibold text-navy text-[13px]">Heads up.</b> Another agent submitted this business in the last 30 days. No BOR letter is needed.
        Whoever binds first with the insured&rsquo;s approval gets the account.
      </InfoPanel>

      {/* A form, not a question list: typed and chosen values carry their
          label above the field, the way Business info does. The compact
          label-left row is for Yes/No and segmented answers. */}
      <FieldGroup label="Current coverage">
        <div className="space-y-5">
          <PillField label="What is the current coverage status?" required>
            <Segmented
              options={COVERAGE_STATUS}
              value={status}
              onChange={setStatus}
              name="Current coverage"
            />
          </PillField>

          {/* One grid for all of them, so they pack in order rather than
              each pair holding a row of its own. A lapse leads with its
              reason and the odd slot falls at the end; without one, the
              four fill two rows exactly. The whole set is gated the same
              way — a new venture and a risk with no prior have no policy
              to describe. */}
          {hasPriorPolicy && (
            <FormGrid>
              {status === 'lapse' && (
                /* Same reason as the no-prior menu below: "Prior policy
                   non-renewed and not replaced" wants 343px and the
                   half-row gives it 312. */
                <Select
                  label="Reason for lapse"
                  required
                  wideMenu
                  options={LAPSE_REASONS}
                  value={data.lapseReason}
                  /* Moving off Other drops what was typed under it, so a
                     changed answer cannot leave its old explanation behind
                     on the submission. */
                  onChange={val => patch({
                    lapseReason: val,
                    ...(val === 'Other' ? {} : { lapseReasonOther: '' }),
                  })}
                />
              )}
              {/* Other on its own says nothing an underwriter can use, so
                  it asks. It lands in the slot beside the reason, which
                  keeps the row packed. */}
              {status === 'lapse' && data.lapseReason === 'Other' && (
                <Input
                  label="Please specify"
                  required
                  value={data.lapseReasonOther}
                  onChange={val => patch({ lapseReasonOther: val })}
                  placeholder="Why did coverage lapse?"
                />
              )}
              <Select
                label="How many prior years?"
                required
                options={PRIOR_YEARS}
                value={data.priorYears}
                onChange={val => patch({ priorYears: val })}
              />
              <Input
                label={`What is your ${inForce ? 'current' : 'most recent'} carrier?`}
                required
                value={data.currentCarrier}
                onChange={val => patch({ currentCarrier: val })}
                placeholder="Carrier name"
              />
              <Input
                label={`What is your ${inForce ? 'current' : 'most recent'} premium?`}
                required
                value={data.currentPremium}
                onChange={val => patch({ currentPremium: val })}
                placeholder="$"
              />
              {!inForce && (
                <DateInput
                  label="Last date of coverage"
                  required
                  value={data.lastCoverageDate}
                  onChange={val => patch({ lastCoverageDate: val })}
                />
              )}
            </FormGrid>
          )}

          {/* No prior describes no policy, only why there has never been
              one — so the reason is all it asks, and the specify box only
              where the reason itself says nothing. Same pair, same slots,
              as a lapse takes above. */}
          {status === 'noprior' && (
            <FormGrid>
              {/* The menu is allowed past the box it hangs from: at the
                  half-row width "Previously covered under another policy"
                  came back as "...under another po…", which is the half of
                  the answer that says which one it is. */}
              <Select
                label="Reason for no prior coverage"
                required
                wideMenu
                options={NO_PRIOR_REASONS}
                value={data.noPriorReason}
                /* Moving off Other drops what was typed under it, so a
                   changed answer cannot leave its old explanation behind
                   on the submission. */
                onChange={val => patch({
                  noPriorReason: val,
                  ...(val === 'Other' ? {} : { noPriorReasonOther: '' }),
                })}
              />
              {/* Other on its own says nothing an underwriter can use, so
                  it asks. It lands in the slot beside the reason, which
                  fills the row. */}
              {data.noPriorReason === 'Other' && (
                <Input
                  label="Please specify"
                  required
                  value={data.noPriorReasonOther}
                  onChange={val => patch({ noPriorReasonOther: val })}
                  placeholder="Why has there been no coverage?"
                />
              )}
            </FormGrid>
          )}

        </div>
      </FieldGroup>

      <FieldGroup label="Claims">
        {/* The question gets the whole line — it needs 516px of the 679 here,
            so sharing the row with anything wrapped it onto two. */}
        <PillField
          label="Has the business had any claims or work-related injuries in the past 4 years?"
          required
        >
          <YesNo value={claimsPast4} onChange={setClaims} name="Claims in past 4 years" />
        </PillField>

        {claimsPast4 === 'yes' && (
          /* The box is narrow; the line under it is not, so it sits outside
             the Input rather than inheriting its 144px and wrapping. */
          <div className="mt-5">
            <Input
              label="How many claims?"
              required
              className="w-36"
              value={claimCount ? String(claimCount) : ''}
              onChange={val => patch({ claimCount: parseInt(val, 10) || 0 })}
              placeholder="0"
              digits
              maxLength={3}
            />
          </div>
        )}
      </FieldGroup>

      {/* Four or more claims goes to an underwriter rather than through
          the self-service detail screen, so we ask for loss runs instead. */}
      {claimsPast4 === 'yes' && claimCount >= 4 && (
        <InfoPanel
          icon={<svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l9 6 9-6M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>}
          lead={<>{claimCount} claims reported.</>}
        >
          Please email currently valued loss runs to <b className="font-semibold text-navy">comp@btisinc.com</b>, or upload them as a
          required document when this submission is referred to underwriting. Be sure to
          reference the quote number above.
        </InfoPanel>
      )}

    </div>
  )
}
