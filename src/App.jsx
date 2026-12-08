import { useState, useRef, useEffect, useCallback } from 'react'
import norbielinkLogo from './assets/norbielink-logo.png'
import norbielinkLogoDark from './assets/norbielink-logo-dark.png'
import btisLogo from './assets/btislogo.png'
import btisLogoDark from './assets/btislogo-dark.png'
import Sidebar from './components/Sidebar'
import PrintSummary from './components/PrintSummary'
import { StepHeader, StepNav, VersionSwitch } from './components/wc/primitives'
import PageZero from './pages/PageZero'
import DemoBar from './components/DemoJump'
import BusinessInfo from './pages/wc/BusinessInfo'
import CoverageHistory from './pages/wc/CoverageHistory'
import LossDetail from './pages/wc/LossDetail'
import StateCoverages from './pages/wc/StateCoverages'
import UnderwritingQuestions from './pages/wc/UnderwritingQuestions'
import CarrierSelection, { CARRIERS } from './pages/wc/CarrierSelection'
import Loading, { RATING, FINALIZING } from './pages/wc/Loading'
import Locations from './pages/wc/Locations'
import SubClassCode from './pages/wc/SubClassCode'
import Referral, { ReferralSubmitted } from './pages/wc/Referral'
import BindFlow, { QuoteRail } from './pages/wc/BindFlow'
import { feesFor, FACTORS, premiumForCarrier } from './pages/wc/Indication'
import { Modal, ModalButton } from './components/wc/primitives'
import Indication, { INDICATION_VERSIONS } from './pages/wc/Indication'
import CarrierFlow from './pages/wc/CarrierFlow'
import Quote from './pages/wc/Quote'
import WcSubmission from './pages/wc/WcSubmission'

// Two-phase step list — Application (1) then Carrier flow (2), with the
// Price indication gate rendered between them by Sidebar.
// `group` heads the rail: everything the agent fills in is Application, and
// everything that follows a price is Quote. It is not the same split as
// `phase`, which is about what unlocks when — Price indication is reachable
// in phase 1 but belongs under Quote, because that is the screen the price
// arrives on.
/* `num` is the sort key only — it is what slots the conditional steps
   between their neighbours. The rail numbers the badges by position, so
   nothing carries a letter on screen. */
const BASE_STEPS = [
  { id: 1, num: '1',  key: 'business',    label: 'Business info',          phase: 1, group: 'application' },
  { id: 2, num: '2',  key: 'history',     label: 'Coverage history',       phase: 1, group: 'application' },
  { id: 3, num: '2b', key: 'losses',      label: 'Loss history',           phase: 1, group: 'application', cond: true },
  { id: 9, num: '2c', key: 'locations',   label: 'Locations',              phase: 1, group: 'application', condLocations: true },
  { id: 4, num: '3',  key: 'coverages',   label: 'Coverages',              phase: 1, group: 'application' },
  { id: 5, num: '4',  key: 'questions',   label: 'Credit opportunity',     phase: 1, group: 'application' },
  { id: 6, num: '5',  key: 'carriers',    label: 'Price indication',       phase: 1, group: 'quote' },
  { id: 7, num: '6',  key: 'carrierflow', label: 'Carrier questions',      phase: 2, group: 'quote' },
  { id: 8, num: '7',  key: 'quote',       label: 'Quote & bind',           phase: 2, group: 'quote' },
]

/* Save-per-page resume. The agent's answers and where they had got to are
   written on every change and read back on load, so a reload — or coming back
   tomorrow — picks up where they left off instead of dropping them on an empty
   landing page. Only the application itself is kept: the Loading interstitial
   and the bind confirmation are moments, not state worth restoring into. */
const SAVE_KEY = 'wc-submission'

function loadSaved() {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return null
    const saved = JSON.parse(raw)
    return saved && typeof saved === 'object' ? saved : null
  } catch {
    return null   // private window, or something else wrote over the key
  }
}

function App() {
  const restored = useRef(loadSaved()).current

  const [formData, setFormData] = useState(() => restored?.formData || {})
  const [activeStep, setActiveStep] = useState(() => restored?.activeStep || 1)
  const [pageZeroDone, setPageZeroDone] = useState(() => !!restored?.pageZeroDone)

  // Rating flow state
  const [rating, setRating] = useState(false)          // showing the Loading interstitial
  /* Restored with the rest: it gates which steps the nav shows, so dropping it
     would strand a resumed agent on a page the nav no longer lists. */
  const [indicationReady, setIndicationReady] = useState(() => !!restored?.indicationReady)   // results computed → gate unlocked
  const [showingIndication, setShowingIndication] = useState(false) // currently on the Indication screen
  /* Which of the three payment treatments the bind flow draws. The shell
     holds it because the third one brings a right rail with it, and that
     rail mounts out here beside <main>. */
  const [payVariant, setPayVariant] = useState(1)
  /* The second carrier call. Rating prices the markets; this one turns the
     chosen indication into the bindable number, once the carrier's own
     questions have been answered. */
  const [finalizing, setFinalizing] = useState(false)

  /* Whether a referral is already in play. The prototype's uwStatus carries a
     good deal more, but the markets callout only asks this much: it hides once
     one is running. The Referral screen itself is still to come, so this
     records the intent and says so rather than pretending to submit. */
  const [referralInPlay, setReferralInPlay] = useState(() => !!restored?.referralInPlay)
  /* A demo control, not part of the flow: three treatments of the price
     indication, switched from its own header. Deliberately not persisted —
     a reviewer's comparison is this sitting's, not the submission's. */
  const [indicationVersion, setIndicationVersion] = useState(7)

  /* Carrier flow asks for sub-class descriptors before the carrier's own
     questions, so the step has two screens rather than one. */
  const [subclassDone, setSubclassDone] = useState(false)
  // null → not referring · 'form' → filling it in · 'submitted' → sent
  const [referralStage, setReferralStage] = useState(null)
  const [binding, setBinding] = useState(false)
  /* A step the agent asked for while a referral is out, held until they
     confirm they want to reopen the submission. */
  const [pendingStep, setPendingStep] = useState(null)

  const [submitted, setSubmitted] = useState(false)
  const [bindSummary, setBindSummary] = useState(null)

  const [showSummary, setShowSummary] = useState(false)
  /* Dark mode survives a reload, and an agent whose machine is already dark
     gets a dark app on first load rather than a white flash and a light
     header — the logos key off this, so starting light showed the navy
     wordmark where the white one belongs. */
  const [darkMode, setDarkMode] = useState(() => {
    try {
      const saved = localStorage.getItem('wc-theme')
      if (saved === 'dark' || saved === 'light') return saved === 'dark'
    } catch { /* private window — fall through to the OS preference */ }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
  })
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [attemptedQuote, setAttemptedQuote] = useState(false)

  const scrollContainerRef = useRef(null)

  useEffect(() => {
    document.documentElement.setAttribute('data-dark', darkMode ? 'true' : 'false')
    try { localStorage.setItem('wc-theme', darkMode ? 'dark' : 'light') } catch { /* nothing to persist to */ }
  }, [darkMode])

  const updateFormData = useCallback((section, data) => {
    setFormData(prev => ({ ...prev, [section]: { ...prev[section], ...data } }))
  }, [])

  /* updateFormData merges, so a section can be added to but never pruned —
     removing a state left its class and payroll behind, where rating still
     read it. This hands over the whole section instead. */
  const replaceFormSection = useCallback((section, data) => {
    setFormData(prev => ({ ...prev, [section]: data }))
  }, [])

  // 1–3 claims get the detail screen; 4 or more skip it and go to an
  // underwriter with loss runs instead.
  const claimCount = formData.history?.claimCount || 0
  const hasLosses = claimCount > 0 && claimCount < 4
  /* Phase 2 is behind the indication gate and stays out of the nav until it
     opens, rather than sitting there greyed — per the VP note, the nav never
     shows more pages than the agent is ready to think about. */
  /* Locations is asked only when General Info says there are more of them. */
  const hasLocations = formData.business?.additionalLocations === 'yes'
  const steps = BASE_STEPS
    .filter(s => (!s.cond || hasLosses)
      && (!s.condLocations || hasLocations)
      && (s.phase !== 2 || indicationReady))
    .sort((a, b) => a.num.localeCompare(b.num, undefined, { numeric: true }))


  // Application-phase step keys — these all render in ONE scrolling
  // page. Clicking the sidebar scrolls to that section instead of
  // switching views.
  const APP_KEYS = ['business', 'history', 'losses', 'locations', 'coverages', 'questions']

  const goToStep = useCallback((stepId) => {
    /* Editing while an underwriter has it is the one thing we stop and ask
       about — reworking the answers can send it back round. */
    if (referralInPlayRef.current) { setPendingStep(stepId); return }
    setActiveStep(stepId)
    setShowingIndication(false)
    /* Every step is its own page now, so arriving at one means the top of
       it — there is no longer a section further down to scroll to. */
    setTimeout(() => {
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
    }, 50)
  }, [])

  /* goToStep is memoised with no deps, so it reads the lock through a ref
     rather than closing over a stale value. */
  const referralInPlayRef = useRef(false)
  useEffect(() => { referralInPlayRef.current = referralInPlay }, [referralInPlay])

  /* Confirming reopens the submission: the referral stops being in play, which
     is what puts the markets callout back and lets the nav move again. */
  const confirmEdit = () => {
    const target = pendingStep
    setPendingStep(null)
    setReferralInPlay(false)
    setReferralStage(null)
    referralInPlayRef.current = false
    if (target != null) goToStep(target)
  }

  const goToIndication = () => {
    setShowingIndication(true)
    setTimeout(() => {
      if (scrollContainerRef.current) scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' })
    }, 50)
  }

  const handleGetIndication = () => {
    setRating(true)
    setTimeout(() => {
      if (scrollContainerRef.current) scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' })
    }, 50)
  }

  const handleRatingDone = useCallback(() => {
    setRating(false)
    setIndicationReady(true)
    setShowingIndication(true)
  }, [])

  /* The descriptors and the carrier's own questions belong to the market
     that was chosen, so coming back to the indication and taking a
     different one clears them and starts that step again. CarrierFlow
     holds its answers in its own state, so dropping back to the sub-class
     screen unmounts it and those go with it. */
  const handlePickCarrier = (result) => {
    setFormData(prev => {
      const same = prev.bind?.selectedCarrierId === result.id
      /* The answers were given to the market being left, so they go with
         it — and the nav keys its "done" tick off carrierQuestions, which
         would otherwise show the step complete on the new carrier. */
      const { carrierQuestions, packageId, addonsConfirmed, ...rest } = prev.bind || {}
      const bind = same ? (prev.bind || {}) : rest
      return {
        ...prev,
        bind: { ...bind, selectedCarrier: result.name, selectedCarrierId: result.id, premium: result.price, declined: false },
        subclass: same ? prev.subclass : {},
      }
    })
    setShowingIndication(false)
    setSubclassDone(false)
    setBinding(false)
    setActiveStep(7) // carrier flow — sub-class first, then the questions
  }

  const handleContinueToQuote = () => setFinalizing(true)
  const handleFinalPriceReady = useCallback(() => {
    setFinalizing(false)
    setActiveStep(8)
  }, [])

  const handleBound = (summary) => {
    setBindSummary(summary)
    setSubmitted(true)
  }

  /* One write per change. The payload is small and this is the only place it
     is persisted, so there is nothing to keep in step by hand. */
  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        formData, activeStep, pageZeroDone, indicationReady, referralInPlay,
      }))
    } catch { /* nothing to persist to */ }
  }, [formData, activeStep, pageZeroDone, indicationReady, referralInPlay])

  const resetAll = () => {
    setFormData({})
    setActiveStep(1)
    setPageZeroDone(false)
    setRating(false)
    setIndicationReady(false)
    setShowingIndication(false)
    setFinalizing(false)
    setSubmitted(false)
    setBindSummary(null)
    setAttemptedQuote(false)
    setReferralInPlay(false)
    setSubclassDone(false)
    setReferralStage(null)
    setBinding(false)
    try { localStorage.removeItem(SAVE_KEY) } catch { /* nothing to clear */ }
  }

  /* A whole CA plumbing contractor, so a quick-jump lands on a page with
     something to look at. Indication filters carriers by
     carrierSelection.checked and prices off scheduled payroll, so a
     partial seed reads as "0 markets returned a price". */
  const seedDemoData = () => {
    /* The whole of what the first screen captures, not just the parts the
       later pages read — going back to it has to find the answers that
       were given, including the appetite result and the payroll it was
       run against. */
    updateFormData('pageZero', {
      productType: 'wc', state: 'CA', effectiveDate: '2026-04-01',
      mainClass: '5183', classDescription: 'Plumbing — shop & outside (≥ $31/hr)',
      isContractor: true,
      estimatedPayroll: '$480,000',
      contractorLicense: '1043928',
      appetite: 'good',
    })
    updateFormData('business', {
      name: 'Sierra Ridge Plumbing Inc.',
      address: '1420 Prospect Rd', city: 'Saratoga', state: 'CA', zip: '95070',
      mailSame: true,
      entityType: 'corp',
      fein: '94-3827155',
      license: '#1085512',
      firstName: 'Dana',
      lastName: 'Ruiz',
      website: 'www.sierraridgeplumbing.com',
      hasDba: false,
      mailSame: true,
      additionalLocations: 'yes',
      yearEstablished: '2014',
      industryExperience: '10+',
      phone: '(408) 555-1234',
      email: 'ops@sierraridgeplumbing.com',
    })
    /* A second site, in another state — the submission is multi-state, so
       Coverages has two tabs to answer rather than one card. */
    updateFormData('locations', {
      list: [
        { address: '2100 W Osborn Rd', suite: 'Unit B', city: 'Phoenix', state: 'AZ', zip: '85015' },
      ],
    })
    updateFormData('history', {
      coverageStatus: 'inforce',
      priorYears: '4+',
      currentCarrier: 'State Fund',
      currentPremium: '$5,980',
      operations: 'Residential and light commercial plumbing — repipes, water heater replacement, drain and sewer service, and fixture installation across the greater Sacramento area.',
      claimsPast4: 'yes',
      claimCount: 1,
      losses: [
        { date: '2025-08-14', type: 'Medical', amount: '$3,200', description: 'Technician strained back lifting a water heater.' },
      ],
    })
    updateFormData('coverage', {
      elLimits: '$1M / $1M / $1M',
      CA: {
        /* Officers are the state's own — each state card carries the people
           it schedules payroll for under that state's rules. */
        officers: [
          { name: 'Marcus Ruiz', title: 'President', status: 'include' },
        ],
        classes: [
          { location: 'Location 1', code: '5183', description: 'Plumbing NOC', payroll: '$480,000', ftEmployees: '6', ptEmployees: '1' },
          { location: 'Location 1', code: '8810', description: 'Clerical office employees', payroll: '$96,000', ftEmployees: '2', ptEmployees: '0' },
        ],
        usesSubs: 'yes',
        subPercent: '15',
        subCertificates: 'Yes',
        blanketWaiver: false,
      },
    })
    updateFormData('underwriting', {
      experienceMod: '0.87', experienceModSource: 'WCIRB',
owner_involved: 'yes',
      ten_years_exp: 'yes',
      supervisor_ratio: 'yes',
      turnover_rate: 'Under 10%',
      safety_program: 'yes',
      safety_committee: 'yes',
      safety_meetings: 'yes',
      orientation_program: 'yes',
      accident_procedures: 'yes',
      ppe_required: 'yes',
      machines_guarded: 'yes',
      first_aid: 'yes',
      benefits_provided: 'yes',
      drug_testing: 'yes',
      return_to_work: 'yes',
      cleaning_frequency: 'Daily',
    })
    updateFormData('carrierSelection', {
      checked: Object.fromEntries(CARRIERS.map(c => [c.id, true])),
    })
    setPageZeroDone(true)
  }

  /* Jumping is a demo shortcut, so it always reseeds — otherwise a jump
     made after a partial run lands on a half-empty page. */
  const jumpToStep = (stepId) => {
    seedDemoData()
    setActiveStep(stepId)
    setShowingIndication(false)
    setFinalizing(false)
    setSubmitted(false)
  }

  const jumpToIndication = () => {
    seedDemoData()
    setIndicationReady(true)
    setShowingIndication(true)
    setSubmitted(false)
  }

  const jumpToSubmission = () => {
    seedDemoData()
    /* Priced off the seeded risk rather than written down — the figure here
       was from the old rate and no longer matched anything on screen. */
    updateFormData('bind', {
      selectedCarrier: 'CNA',
      selectedCarrierId: 'cna',
      carrierQuestions: true,
      bound: true,
    })
    setBindSummary({ carrier: 'CNA' })
    setIndicationReady(true)
    setSubmitted(true)
  }

  /* Straight to Your quote on CNA, carrier questions answered, before
     binding — where the Shop more and refer boxes sit. */
  const jumpToQuote = (carrier = { name: 'CNA', id: 'cna' }, declined = false) => {
    seedDemoData()
    updateFormData('bind', {
      selectedCarrier: carrier.name,
      selectedCarrierId: carrier.id,
      declined,
      premium: null, // a figure left by an earlier pick would be another carrier's
      carrierQuestions: true,
      bound: false,
    })
    setIndicationReady(true)
    setShowingIndication(false)
    setRating(false)
    setFinalizing(false)
    setReferralStage(null)
    setBinding(false)
    setSubmitted(false)
    setActiveStep(8)
  }

  const demoJumps = [
    { key: 'landing',    label: 'Landing',           go: resetAll },
    { key: 'form',       label: 'Application form',  go: () => jumpToStep(1) },
    { key: 'indication', label: 'Price indication',  go: jumpToIndication },
    { key: 'quote',      label: 'Your quote',        go: () => jumpToQuote() },
    { key: 'declined',   label: 'Carrier declined',  go: () => jumpToQuote({ name: 'Berkshire Hathaway GUARD', id: 'clearspring' }, true) },
    { key: 'submission', label: 'Submission',        go: jumpToSubmission },
  ]

  const demoActive = submitted ? 'submission'
    : !pageZeroDone ? 'landing'
    : showingIndication ? 'indication'
    : activeStep === 8 ? (formData.bind?.declined ? 'declined' : 'quote')
    : 'form'

  if (!pageZeroDone) {
    return (
      <>
        <PageZero
          isDark={darkMode}
          /* On a revisit it opens on the answers already given, and can be
             left without changing any of them. There is nothing behind it
             on the first run, so neither applies then. */
          initial={formData.pageZero}
          onStart={(data) => {
            updateFormData('pageZero', data)
            setPageZeroDone(true)
          }}
        />
        <DemoBar jumps={demoJumps} active={demoActive} isDark={darkMode} />
      </>
    )
  }

  if (submitted) {
    return (
      <WcSubmission
        formData={formData}
        summary={bindSummary}
        onBack={resetAll}
        isDark={darkMode}
        onToggleDark={() => setDarkMode(d => !d)}
        demoJumps={demoJumps}
        demoActive={demoActive}
      />
    )
  }

  // Current screen key
  const currentKey = showingIndication
    ? 'indication'
    : rating
      ? 'loading'
      : finalizing
        ? 'finalizing'
        : (steps.find(s => s.id === activeStep)?.key || 'business')

  const inAppPhase = APP_KEYS.includes(currentKey)

  /* The market the agent went forward with — the bind flow and the carrier
     questions both key off it. */
  /* Reaching Quote & bind without coming through the indication — a jump
     straight to the step — left no carrier and no premium on the submission,
     so the payment screen totalled a $0 policy. Fall back the way Quote does,
     and price the carrier rather than trusting a figure that may never have
     been written. */
  const selectedCarrier =
    CARRIERS.find(c => c.id === formData.bind?.selectedCarrierId)
    || CARRIERS.find(c => c.name === formData.bind?.selectedCarrier)
    || CARRIERS.find(c => c.id === 'cna')
  const selectedPremium = formData.bind?.premium
    || (selectedCarrier ? premiumForCarrier(formData, selectedCarrier.id) : 0)

  const titles = {
    business:    'Business information',
    history:     'Coverage history',
    losses:      'Loss history',
    locations:   'Locations',
    coverages:   'Coverages',
    questions:   'Credit opportunity',
    carriers:    'Select markets to approach',
    loading:     'Rating',
    finalizing:  'Final price',
    indication:  'Price indication',
    subclass:    'Sub-class code',
    carrierflow: 'Carrier questions',
    referral:    'Refer to underwriter',
    referred:    'Referral submitted',
    bind:        'Bind',
    quote:       'Your quote',
  }

  /* App-phase sections, one page each, in order. `ownNav` marks the two
     that already draw their own footer; everything else gets the shared
     StepNav below. `validate` is the hook for whatever has to run before
     the agent leaves a page — returning false keeps them on it. Loss
     detail and Locations are conditional on earlier answers. */
  const appSections = [
    { id: 1, key: 'business',  title: titles.business,  el: <BusinessInfo formData={formData} updateFormData={updateFormData} showErrors={attemptedQuote} /> },
    { id: 2, key: 'history',   title: titles.history,   el: <CoverageHistory formData={formData} updateFormData={updateFormData} /> },
    ...(hasLosses ? [{ id: 3, key: 'losses', title: titles.losses, el: <LossDetail formData={formData} updateFormData={updateFormData} /> }] : []),
    ...(hasLocations ? [{ id: 9, key: 'locations', title: titles.locations, ownNav: true, el: (
      <Locations formData={formData} updateFormData={updateFormData}
        onBack={() => goToStep(hasLosses ? 3 : 2)} onContinue={() => goToStep(4)} />
    ) }] : []),
    /* Its own footer, because what stops Continue here is behind a tab:
       the page has to be able to say which state is short and open it. */
    { id: 4, key: 'coverages', title: titles.coverages, ownNav: true, el: (
      <StateCoverages
        formData={formData}
        updateFormData={updateFormData}
        replaceFormSection={replaceFormSection}
        onBack={() => goToStep(hasLocations ? 9 : hasLosses ? 3 : 2)}
        onContinue={() => goToStep(5)}
      />
    ) },
    { id: 5, key: 'questions', title: titles.questions, ownNav: true, el: (
      <UnderwritingQuestions
        formData={formData}
        updateFormData={updateFormData}
        showErrors={attemptedQuote}
        onBack={() => goToStep(4)}
        onValidateAll={() => {
          if (formData.underwriting?.safety_program !== undefined) return true
          setAttemptedQuote(true)
          return false
        }}
        /* Continuing lands on the market-selection screen; rating starts
           from there, once the agent has said which markets to approach. */
        onGetIndication={() => goToStep(6)}
      />
    ) },
  ]

  const sectionIndex = appSections.findIndex(x => x.id === activeStep)
  const currentSection = sectionIndex >= 0 ? appSections[sectionIndex] : appSections[0]
  const prevSection = sectionIndex > 0 ? appSections[sectionIndex - 1] : null
  const nextSection = sectionIndex >= 0 ? appSections[sectionIndex + 1] : null

  return (
    <div className="flex flex-col h-screen font-montserrat overflow-hidden"
      style={{ background: darkMode ? '#131629' : 'white' }}>
      {/* Header */}
      <header
        className="flex items-center justify-between shrink-0 z-10"
        style={{
          height: '56px',
          background: darkMode ? '#191D35' : 'white',
          borderBottom: darkMode ? '1px solid rgba(255,255,255,0.06)' : '1px solid #F3F4F6',
        }}
      >
        <div className="flex items-center h-full px-3 md:px-5 w-auto md:w-64 2xl:md:w-72 md:shrink-0">
          <button
            className="md:hidden mr-3 p-1.5 rounded-lg"
            style={{ color: darkMode ? '#9CA3AF' : '#6B7280' }}
            onClick={() => setMobileSidebarOpen(true)}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16"/>
            </svg>
          </button>
          <img src={darkMode ? norbielinkLogoDark : norbielinkLogo} alt="Norbielink" className="h-8" />
        </div>
        <div className="flex items-center gap-2 px-3 md:px-8">
          <span className="hidden sm:inline text-xs text-gray-400 tracking-wide whitespace-nowrap">POWERED BY</span>
          <img src={darkMode ? btisLogoDark : btisLogo} alt="btis" className="h-6 md:h-7" />
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {mobileSidebarOpen && (
          <div
            className="fixed inset-0 z-30 md:hidden"
            style={{ background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(2px)' }}
            onClick={() => setMobileSidebarOpen(false)}
          />
        )}
        <div className={`fixed md:relative inset-y-0 left-0 z-40 h-full shrink-0 transition-transform duration-300 ease-in-out ${mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
          style={{ top: 0 }}>
          <Sidebar
            steps={steps}
            activeStep={activeStep}
            /* Step 6 is the indication itself — there is no screen behind
               it any more, so going there means showing it. Before it has
               been rated there is nothing to show, and the rail locks it. */
            onStepClick={(id) => {
              if (id === 6 && indicationReady) goToIndication()
              else goToStep(id)
              setMobileSidebarOpen(false)
            }}
            formData={formData}
            isDark={darkMode}
            onToggleDark={() => setDarkMode(d => !d)}
            indicationReady={indicationReady}
            onGateClick={goToIndication}
            /* The first screen is reachable again: the state, the date and
               the class it captured are all still changeable, and nothing
               else in the rail leads back to them. */
            onPageZeroClick={() => { setPageZeroDone(false); setMobileSidebarOpen(false) }}
            demoJumps={demoJumps}
            demoActive={demoActive}
          />
        </div>

        <main
          ref={scrollContainerRef}
          /* Adopted from the one-screen trial: a grey ground with white
             cards standing on it, fields that look typed-into rather than
             filled in, and ink dark enough that an answered form does not
             read as a disabled one. Both class names come off together to
             go back. */
          className="flex-1 overflow-y-auto custom-scroll relative wc-ink-strong wc-surface-white"
          style={{ background: darkMode ? '#131629' : 'white' }}
        >
          <div className="mx-auto px-4 md:px-10 py-6 md:py-8 max-w-5xl 2xl:max-w-6xl">
            {/* App phase = one section per page. It used to be all of them
                stacked in a single scroll, with the step inferred from
                scroll position — but work runs on Continue, and there is
                no Continue to hang it on when the agent simply scrolls
                past a section. */}
            {inAppPhase && currentSection && (
              <section key={currentSection.id} className="bop-page">
                <div className="px-4 md:px-6">
                  <StepHeader title={currentSection.title} />
                </div>
                <div className="px-4 md:px-6 pb-8 md:pb-10">
                  {currentSection.el}
                  {!currentSection.ownNav && (
                    <div className="mt-6">
                      <StepNav
                        onBack={prevSection ? () => goToStep(prevSection.id) : undefined}
                        onContinue={() => {
                          if (currentSection.validate && !currentSection.validate()) return
                          if (nextSection) goToStep(nextSection.id)
                        }}
                      />
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Non-app-phase = single full-page view */}
            {!inAppPhase && (
              <section className="bop-page">
                <div className="px-4 md:px-6">
                  <StepHeader
                    title={
                      referralStage === 'form' ? titles.referral
                        : referralStage === 'submitted' ? titles.referred
                          : binding ? titles.bind
                            : currentKey === 'carrierflow' && !subclassDone ? titles.subclass
                              : (titles[currentKey] || '')
                    }
                    aside={
                      !rating && !finalizing && !referralStage && showingIndication ? (
                        <VersionSwitch
                          options={INDICATION_VERSIONS}
                          value={indicationVersion}
                          onChange={setIndicationVersion}
                        />
                      ) : undefined
                    }
                  />
                </div>
                <div className="px-4 md:px-6 pb-8 md:pb-10">
                  {rating && (
                    <Loading plan={RATING} isDark={darkMode} onDone={handleRatingDone} />
                  )}
                  {finalizing && (
                    <Loading plan={FINALIZING} isDark={darkMode} onDone={handleFinalPriceReady} />
                  )}
                  {!rating && !finalizing && !showingIndication && !referralStage && currentKey === 'carriers' && (
                    <CarrierSelection
                      formData={formData}
                      updateFormData={updateFormData}
                      onGetIndication={handleGetIndication}
                      onBack={() => goToStep(5)}
                    />
                  )}
                  {!rating && !finalizing && !referralStage && showingIndication && (
                    <Indication
                      formData={formData}
                      onPickCarrier={handlePickCarrier}
                      referralInPlay={referralInPlay}
                      onRefer={() => setReferralStage('form')}
                      version={indicationVersion}
                    />
                  )}
                  {!rating && !finalizing && referralStage === 'form' && (
                    <Referral
                      formData={formData}
                      updateFormData={updateFormData}
                      carrierName={selectedCarrier?.name}
                      carrierMandated={!!selectedCarrier && !(FACTORS[selectedCarrier.id] || {}).bind}
                      onBack={() => setReferralStage(null)}
                      onSubmit={() => { setReferralStage('submitted'); setReferralInPlay(true) }}
                    />
                  )}
                  {!rating && !finalizing && referralStage === 'submitted' && (
                    <ReferralSubmitted
                      quoteNumber="WC-2026-048291"
                      onBackToQuote={() => setReferralStage(null)}
                    />
                  )}
                  {!rating && !finalizing && !showingIndication && !referralStage && currentKey === 'carrierflow' && !subclassDone && (
                    <SubClassCode
                      formData={formData}
                      updateFormData={updateFormData}
                      carrierName={selectedCarrier?.name || 'the carrier'}
                      onBack={goToIndication}
                      onContinue={() => setSubclassDone(true)}
                    />
                  )}
                  {!rating && !finalizing && !showingIndication && !referralStage && currentKey === 'carrierflow' && subclassDone && (
                    <CarrierFlow
                      formData={formData}
                      updateFormData={updateFormData}
                      onContinueToQuote={handleContinueToQuote}
                      onGoToStep={goToStep}
                      onBack={() => setSubclassDone(false)}
                    />
                  )}
                  {!rating && !finalizing && !showingIndication && !referralStage && currentKey === 'quote' && !binding && (
                    <Quote
                      formData={formData}
                      updateFormData={updateFormData}
                      onBound={() => setBinding(true)}
                      onBack={() => setActiveStep(7)}
                      onRefer={() => setReferralStage('form')}
                      onShopMore={goToIndication}
                    />
                  )}
                  {!rating && !finalizing && !showingIndication && !referralStage && currentKey === 'quote' && binding && (
                    <BindFlow
                      carrier={selectedCarrier}
                      premium={selectedPremium}
                      fees={feesFor(selectedPremium, Number(formData.bind?.brokerFee) || 0)}
                      quoteNumber="WC-2026-048291"
                      effectiveDate={formData.pageZero?.effectiveDate}
                      onBack={() => setBinding(false)}
                      onBound={handleBound}
                      insuredName={formData.business?.name}
                      brokerFee={formData.bind?.brokerFee ?? ''}
                      onBrokerFee={v => updateFormData('bind', { brokerFee: v })}
                      payVariant={payVariant}
                      onPayVariantChange={setPayVariant}
                    />
                  )}
                </div>
              </section>
            )}

            <div className="pb-8" />
          </div>
        </main>

        {/* The third payment treatment is CBIC's, and CBIC keeps the price in
            a right rail. It mounts here, beside main, the way this app's
            right rail always did — not inside the page's own column. Desktop
            only; on a narrow viewport it would push the form. */}
        {binding && payVariant === 3 && !submitted && (
          <div className="hidden xl:block">
            <QuoteRail
              carrier={selectedCarrier}
              insured={formData.business?.name}
              premium={selectedPremium}
              service={feesFor(selectedPremium, 0).service}
              brokerFee={formData.bind?.brokerFee ?? ''}
              onBrokerFee={v => updateFormData('bind', { brokerFee: v })}
              isDark={darkMode}
            />
          </div>
        )}
      </div>

      <PrintSummary
        formData={formData}
        visible={showSummary}
        onClose={() => setShowSummary(false)}
        onEdit={goToStep}
      />

      {pendingStep != null && (
        <Modal
          title="Are you sure you want to edit this?"
          width={480}
          onDismiss={() => setPendingStep(null)}
          footer={
            <>
              <ModalButton variant="ghost" onClick={() => setPendingStep(null)}>Cancel</ModalButton>
              <ModalButton onClick={confirmEdit}>Yes, edit submission</ModalButton>
            </>
          }
        >
          <p className="text-[14px] text-gray-600 leading-relaxed">
            This submission is with an underwriter. Editing it could trigger a new
            underwriting referral, and you'll need to go back through the full
            application again.
          </p>
        </Modal>
      )}

    </div>
  )
}

export default App
