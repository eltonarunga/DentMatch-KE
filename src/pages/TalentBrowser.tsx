import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import { ApiService, type Dentist, type MarketAnalytics } from '../lib/api';

const SPECIALTIES = [
  'General Dentistry',
  'Orthodontics Specialist',
  'Oral & Maxillofacial Surgery',
  'Pediatric Dentistry',
  'Periodontics & Implantology',
  'Prosthodontics',
  'Endodontics',
];
const LOCATIONS = ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Eldoret'];

export default function TalentBrowser() {
  const [dentists, setDentists] = useState<Dentist[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpecialties, setSelectedSpecialties] = useState<string[]>([]);
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);
  const [isSpecOpen, setIsSpecOpen] = useState(false);
  const [isLocOpen, setIsLocOpen] = useState(false);
  const [analytics, setAnalytics] = useState<MarketAnalytics | null>(null);

  const [selectedCv, setSelectedCv] = useState<Dentist | null>(null);

  const specRef = useRef<HTMLDivElement>(null);
  const locRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setErrorMsg('');
      try {
        const [dentistList, analyticsData] = await Promise.all([
          ApiService.getDentists(),
          ApiService.getMarketAnalytics(),
        ]);
        setDentists(dentistList);
        if (analyticsData) setAnalytics(analyticsData);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load dental talent directory.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const filteredDentists = dentists.filter((dentist) => {
    const query = searchQuery.toLowerCase().trim();
    const matchesSearch =
      query === '' ||
      dentist.name.toLowerCase().includes(query) ||
      dentist.specialty.toLowerCase().includes(query) ||
      dentist.location.toLowerCase().includes(query) ||
      dentist.license.toLowerCase().includes(query) ||
      dentist.equipment.some((eq) => eq.toLowerCase().includes(query));

    const matchesSpecialty =
      selectedSpecialties.length === 0 ||
      selectedSpecialties.some((spec) => dentist.specialty.toLowerCase().includes(spec.toLowerCase()));

    const matchesLocation =
      selectedLocations.length === 0 ||
      selectedLocations.some((loc) => dentist.location.toLowerCase().includes(loc.toLowerCase()));

    return matchesSearch && matchesSpecialty && matchesLocation;
  });

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (specRef.current && !specRef.current.contains(event.target as Node)) {
        setIsSpecOpen(false);
      }
      if (locRef.current && !locRef.current.contains(event.target as Node)) {
        setIsLocOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedCv(null);
        setIsSpecOpen(false);
        setIsLocOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const toggleSpecialty = (spec: string) => {
    setSelectedSpecialties((prev) => (prev.includes(spec) ? prev.filter((s) => s !== spec) : [...prev, spec]));
  };

  const toggleLocation = (loc: string) => {
    setSelectedLocations((prev) => (prev.includes(loc) ? prev.filter((l) => l !== loc) : [...prev, loc]));
  };

  const clearAllFilters = () => {
    setSelectedSpecialties([]);
    setSelectedLocations([]);
    setSearchQuery('');
  };

  const hasActiveFilters = selectedSpecialties.length > 0 || selectedLocations.length > 0 || searchQuery !== '';

  return (
    <div className="bg-surface text-ink font-body-md min-h-screen pb-24">
      <AppHeader
        homeTo="/browse"
        rightSlot={
          <nav className="hidden md:flex gap-2 items-center">
            <Link
              to="/browse"
              className="text-label-md text-primary-ink bg-primary-container px-3 py-2 rounded-xl whitespace-nowrap shrink-0"
            >
              Browse Doctors
            </Link>
            <Link
              to="/profile/clinic"
              className="text-label-md text-ink-muted hover:text-ink hover:bg-surface-muted px-3 py-2 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              Clinic & Offers
            </Link>
          </nav>
        }
      />

      <main className="pt-6 md:pt-8 px-4 md:px-8 max-w-7xl mx-auto">
        <section className="mb-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-label-md font-mono uppercase tracking-wider text-secondary flex items-center gap-1.5 mb-1">
                <span className="material-symbols-outlined text-[15px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                  verified
                </span>
                <span>KMPDC Verified Talent Directory</span>
              </p>
              <h1 className="text-headline-lg text-ink">Kenyan Dental Talent Network</h1>
              <p className="text-body-md text-ink-muted mt-1">
                Browse verified dental surgeons by specialty, county, and operatory hardware, then send binding offers.
              </p>
            </div>
            <Link
              to="/profile/clinic"
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] bg-surface-card border border-outline-variant rounded-xl text-xs font-semibold text-ink hover:bg-surface-muted transition-colors shrink-0"
            >
              <span className="material-symbols-outlined text-[18px] text-primary-ink">history_edu</span>
              <span>Track Sent Offers</span>
            </Link>
          </div>

          <div className="flex gap-2 overflow-x-auto py-1 no-scrollbar">
            {['All', 'Orthodontics Specialist', 'General Dentistry', 'Oral & Maxillofacial Surgery', 'Pediatric Dentistry'].map(
              (chip) => {
                const isActive = chip === 'All' ? selectedSpecialties.length === 0 : selectedSpecialties.includes(chip);
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      if (chip === 'All') setSelectedSpecialties([]);
                      else toggleSpecialty(chip);
                    }}
                    className={`px-3.5 min-h-[40px] rounded-xl text-xs font-semibold whitespace-nowrap transition-colors border shrink-0 ${
                      isActive
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-surface-card text-ink-muted border-outline-variant hover:text-ink hover:bg-surface-muted'
                    }`}
                  >
                    {chip}
                  </button>
                );
              }
            )}
          </div>

          <div className="p-4 bg-surface-card rounded-2xl border border-outline-variant flex flex-col gap-3">
            <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
              <div className="w-full md:flex-1 relative">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted text-[20px]">
                  search
                </span>
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-11 pr-10 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:border-primary focus:bg-surface-card focus:ring-2 focus:ring-primary/20 text-sm text-ink placeholder:text-ink-subtle outline-none transition-all"
                  placeholder="Search by doctor name, specialty, KMPDC number, or equipment (e.g. CBCT, iTero)..."
                  type="text"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg"
                  >
                    <span className="material-symbols-outlined text-[18px]">close</span>
                  </button>
                )}
              </div>

              <div className="w-full md:w-auto flex flex-wrap md:flex-nowrap gap-2 z-20">
                <div className="relative flex-1 md:flex-initial" ref={specRef}>
                  <button
                    type="button"
                    onClick={() => setIsSpecOpen(!isSpecOpen)}
                    className="w-full bg-surface-subtle hover:bg-surface-muted border border-outline rounded-xl px-4 min-h-[44px] text-sm text-ink focus:ring-2 focus:ring-primary/20 flex items-center gap-2 justify-between min-w-[180px]"
                  >
                    <span className="font-medium">
                      Specialties {selectedSpecialties.length > 0 && `(${selectedSpecialties.length})`}
                    </span>
                    <span className="material-symbols-outlined text-[20px] text-ink-muted">
                      {isSpecOpen ? 'expand_less' : 'expand_more'}
                    </span>
                  </button>
                  {isSpecOpen && (
                    <div className="absolute top-full mt-1 left-0 bg-surface-card border border-outline-variant rounded-xl shadow-lg py-2 flex flex-col max-h-64 overflow-y-auto w-[260px] z-50">
                      {SPECIALTIES.map((spec) => (
                        <label
                          key={spec}
                          className="flex items-center gap-3 px-4 min-h-[44px] hover:bg-surface-subtle cursor-pointer text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={selectedSpecialties.includes(spec)}
                            onChange={() => toggleSpecialty(spec)}
                            className="w-4 h-4 accent-primary rounded cursor-pointer"
                          />
                          <span className="text-ink">{spec}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                <div className="relative flex-1 md:flex-initial" ref={locRef}>
                  <button
                    type="button"
                    onClick={() => setIsLocOpen(!isLocOpen)}
                    className="w-full bg-surface-subtle hover:bg-surface-muted border border-outline rounded-xl px-4 min-h-[44px] text-sm text-ink focus:ring-2 focus:ring-primary/20 flex items-center gap-2 justify-between min-w-[155px]"
                  >
                    <span className="font-medium">
                      Locations {selectedLocations.length > 0 && `(${selectedLocations.length})`}
                    </span>
                    <span className="material-symbols-outlined text-[20px] text-ink-muted">
                      {isLocOpen ? 'expand_less' : 'expand_more'}
                    </span>
                  </button>
                  {isLocOpen && (
                    <div className="absolute top-full mt-1 right-0 md:left-0 bg-surface-card border border-outline-variant rounded-xl shadow-lg py-2 flex flex-col max-h-60 overflow-y-auto w-[210px] z-50">
                      {LOCATIONS.map((loc) => (
                        <label
                          key={loc}
                          className="flex items-center gap-3 px-4 min-h-[44px] hover:bg-surface-subtle cursor-pointer text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={selectedLocations.includes(loc)}
                            onChange={() => toggleLocation(loc)}
                            className="w-4 h-4 accent-primary rounded cursor-pointer"
                          />
                          <span className="text-ink">{loc}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {hasActiveFilters && (
              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-outline-variant text-xs">
                <span className="text-ink-muted font-semibold uppercase tracking-wider mr-1">Active:</span>
                {selectedSpecialties.map((spec) => (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => toggleSpecialty(spec)}
                    className="inline-flex items-center gap-1 bg-primary-container text-on-primary-container font-semibold px-2.5 py-1 rounded-md hover:opacity-90"
                  >
                    <span>{spec}</span>
                    <span className="material-symbols-outlined text-[14px]">close</span>
                  </button>
                ))}
                {selectedLocations.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => toggleLocation(loc)}
                    className="inline-flex items-center gap-1 bg-surface-muted text-ink border border-outline-variant font-semibold px-2.5 py-1 rounded-md hover:bg-surface-hover"
                  >
                    <span>{loc}</span>
                    <span className="material-symbols-outlined text-[14px]">close</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="ml-auto font-semibold text-error hover:underline px-2 py-1"
                >
                  Reset all
                </button>
              </div>
            )}
          </div>
        </section>

        {errorMsg && (
          <div
            className="mb-5 p-3.5 rounded-xl bg-error-container border border-error-border text-on-error-container text-xs font-medium flex items-center gap-2"
            role="alert"
          >
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span>{errorMsg}</span>
          </div>
        )}

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {loading ? (
            <div className="col-span-full py-16 text-center text-ink-muted">
              <span className="material-symbols-outlined animate-spin text-4xl text-primary-ink mb-2">
                progress_activity
              </span>
              <p className="text-sm font-medium">Loading verified Kenyan dental talent...</p>
            </div>
          ) : filteredDentists.length === 0 ? (
            <div className="col-span-full py-16 text-center text-ink-muted bg-surface-card rounded-2xl border border-outline-variant p-8">
              <span className="material-symbols-outlined text-5xl text-ink-subtle mb-3">person_search</span>
              <h2 className="text-headline-sm text-ink mb-1">No dentists match your criteria</h2>
              <p className="text-body-md text-ink-muted max-w-md mx-auto mb-5">
                Clear active filters or broaden your county and equipment search.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="bg-primary hover:bg-primary-hover text-on-primary px-6 min-h-[44px] rounded-xl font-semibold text-sm"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            filteredDentists.map((dentist) => (
              <div
                key={dentist.id}
                className="bg-surface-card border border-outline-variant hover:border-outline rounded-2xl p-5 flex flex-col transition-colors"
              >
                <div className="flex justify-between items-center gap-2 mb-3 text-xs">
                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-secondary">
                    <span className="material-symbols-outlined text-[15px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                      verified
                    </span>
                    KMPDC {dentist.license}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-primary-container text-on-primary-container text-[11px] font-semibold">
                    {dentist.status || 'Available'}
                  </span>
                </div>

                <div className="flex items-start gap-3.5 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-surface-subtle border border-outline-variant text-primary-ink flex items-center justify-center shrink-0 font-mono font-bold text-base">
                    {dentist.avatarInitials || 'DR'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-headline-sm text-ink truncate">{dentist.name}</h2>
                    <p className="text-xs text-primary-ink font-semibold uppercase tracking-wide truncate mt-0.5">
                      {dentist.specialty}
                    </p>
                    <p className="flex items-center gap-1 mt-1 text-ink-muted text-xs truncate">
                      <span className="material-symbols-outlined text-[14px]">location_on</span>
                      <span className="truncate">{dentist.location}</span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 mb-4 p-3 bg-surface-subtle rounded-xl border border-outline-variant">
                  <div>
                    <span className="text-[10px] text-ink-muted uppercase font-semibold tracking-wider block">
                      Experience
                    </span>
                    <span className="font-mono tabular-nums text-sm text-ink font-bold">{dentist.experience}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-ink-muted uppercase font-semibold tracking-wider block">
                      Locum Rate
                    </span>
                    <span className="font-mono tabular-nums text-sm text-primary-ink font-bold">
                      {dentist.locumDailyRate ? `KES ${dentist.locumDailyRate.toLocaleString()}` : dentist.expectedSalary}
                    </span>
                  </div>
                </div>

                {dentist.bio && (
                  <p className="text-xs text-ink-muted line-clamp-2 mb-3 leading-relaxed">{dentist.bio}</p>
                )}

                <div className="mb-4">
                  <span className="text-[10px] text-ink-muted uppercase font-semibold tracking-wider block mb-1.5">
                    Equipped & Proficient
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {dentist.equipment.slice(0, 3).map((eq) => (
                      <span
                        key={eq}
                        className="bg-surface-muted text-ink-muted px-2 py-0.5 rounded-md text-[11px] font-medium border border-outline-variant"
                      >
                        {eq}
                      </span>
                    ))}
                    {dentist.equipment.length > 3 && (
                      <span className="text-[11px] text-primary-ink font-semibold px-1 py-0.5">
                        +{dentist.equipment.length - 3} more
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-auto pt-2 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCv(dentist)}
                    className="w-full border border-outline-variant bg-surface-card hover:bg-surface-muted text-ink min-h-[44px] rounded-xl font-semibold text-xs transition-colors active:scale-[0.98] flex items-center justify-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[16px]">visibility</span>
                    <span>View CV</span>
                  </button>
                  <Link
                    to={`/send-offer?dentistId=${dentist.id}`}
                    className="w-full bg-primary hover:bg-primary-hover text-on-primary min-h-[44px] rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
                  >
                    <span className="material-symbols-outlined text-[16px]">send</span>
                    <span>Send Offer</span>
                  </Link>
                </div>
              </div>
            ))
          )}
        </section>

        {analytics && (
          <section className="mt-10 mb-6 bg-surface-card rounded-2xl border border-outline-variant p-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
              <div>
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary-ink text-xl">monitoring</span>
                  <h2 className="text-headline-sm text-ink">Kenyan Dental Market Benchmarks</h2>
                </div>
                <p className="text-xs text-ink-muted mt-1">
                  Median locum and full-time compensations across verified Kenyan dental clinics.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                <span className="px-3 py-1.5 bg-surface-subtle rounded-lg border border-outline-variant text-ink">
                  Avg Match: <strong className="tabular-nums">{analytics.averageTimeToMatchHours}h</strong>
                </span>
                <span className="px-3 py-1.5 bg-surface-subtle rounded-lg border border-outline-variant text-ink">
                  Active Offers: <strong className="tabular-nums">{analytics.activeOffersCount}</strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {analytics.benchmarks.map((bm) => (
                <div key={bm.county} className="p-3.5 bg-surface-subtle rounded-xl border border-outline-variant">
                  <p className="text-xs font-bold text-ink truncate mb-2">{bm.county}</p>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-ink-muted">Locum / day</span>
                      <span className="font-mono tabular-nums font-bold text-primary-ink">
                        KES {bm.locumDailyMedian.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-ink-muted">Monthly</span>
                      <span className="font-mono tabular-nums font-semibold text-ink">
                        KES {(bm.permanentMonthlyMedian / 1000).toFixed(0)}k
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {selectedCv && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`CV for ${selectedCv.name}`}
          className="fixed inset-0 bg-black/70 z-[100] flex items-center justify-center p-4 backdrop-blur-xs"
        >
          <div className="bg-surface-card w-full max-w-2xl rounded-2xl border border-outline-variant overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-outline-variant flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary-ink">medical_information</span>
                <h2 className="text-headline-sm text-ink">Practitioner Profile & Credentials</h2>
              </div>
              <button
                type="button"
                aria-label="Close practitioner profile"
                onClick={() => setSelectedCv(null)}
                className="text-ink-muted hover:text-ink hover:bg-surface-muted rounded-xl transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0 font-mono font-bold text-lg">
                  {selectedCv.avatarInitials || 'DR'}
                </div>
                <div>
                  <h3 className="text-headline-md text-ink flex items-center gap-2">
                    <span>{selectedCv.name}</span>
                    <span
                      className="material-symbols-outlined text-secondary text-[20px]"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      verified
                    </span>
                  </h3>
                  <p className="text-primary-ink font-semibold uppercase tracking-wide text-xs mt-0.5">
                    {selectedCv.specialty}
                  </p>
                  <p className="text-xs text-ink-muted flex items-center gap-1 mt-1">
                    <span className="material-symbols-outlined text-[15px]">location_on</span>
                    {selectedCv.location}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="bg-surface-subtle p-3.5 rounded-xl border border-outline-variant">
                  <p className="text-[10px] text-ink-muted uppercase font-semibold tracking-wider">Experience</p>
                  <p className="font-mono tabular-nums text-base font-bold text-ink mt-0.5">{selectedCv.experience}</p>
                </div>
                <div className="bg-surface-subtle p-3.5 rounded-xl border border-outline-variant">
                  <p className="text-[10px] text-ink-muted uppercase font-semibold tracking-wider">KMPDC License</p>
                  <p className="font-mono text-base font-bold text-secondary mt-0.5">{selectedCv.license}</p>
                </div>
                <div className="bg-surface-subtle p-3.5 rounded-xl border border-outline-variant col-span-2 sm:col-span-1">
                  <p className="text-[10px] text-ink-muted uppercase font-semibold tracking-wider">Locum Expectation</p>
                  <p className="font-mono tabular-nums text-base font-bold text-primary-ink mt-0.5">
                    {selectedCv.expectedSalary}
                  </p>
                </div>
              </div>

              {selectedCv.bio && (
                <div>
                  <h4 className="font-semibold text-sm text-ink mb-1.5">Clinical Statement</h4>
                  <p className="text-xs text-ink-muted leading-relaxed bg-surface-subtle p-3.5 rounded-xl border border-outline-variant">
                    {selectedCv.bio}
                  </p>
                </div>
              )}

              <div>
                <h4 className="font-semibold text-sm text-ink mb-2 flex items-center gap-2 border-b border-outline-variant pb-2">
                  <span className="material-symbols-outlined text-primary-ink text-[18px]">school</span>
                  <span>Academic Qualifications</span>
                </h4>
                <div className="p-3.5 bg-surface-subtle rounded-xl border border-outline-variant">
                  <p className="font-semibold text-sm text-ink">{selectedCv.education.degree}</p>
                  <p className="text-xs text-ink-muted mt-0.5">
                    {selectedCv.education.school} · Graduated {selectedCv.education.year}
                  </p>
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-sm text-ink mb-2 flex items-center gap-2 border-b border-outline-variant pb-2">
                  <span className="material-symbols-outlined text-primary-ink text-[18px]">work</span>
                  <span>Clinical Practice History</span>
                </h4>
                <div className="space-y-2">
                  {selectedCv.history.map((job, idx) => (
                    <div key={idx} className="p-3.5 bg-surface-subtle rounded-xl border border-outline-variant">
                      <p className="font-semibold text-sm text-ink">{job.role}</p>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {job.clinic} · {job.duration}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-sm text-ink mb-2 flex items-center gap-2 border-b border-outline-variant pb-2">
                  <span className="material-symbols-outlined text-primary-ink text-[18px]">precision_manufacturing</span>
                  <span>Equipment & Technical Proficiencies</span>
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {selectedCv.equipment.map((eq: string) => (
                    <span
                      key={eq}
                      className="bg-surface-subtle text-ink px-2.5 py-1 rounded-md text-xs font-medium border border-outline-variant"
                    >
                      {eq}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-outline-variant bg-surface-card flex gap-3">
              <button
                type="button"
                onClick={() => setSelectedCv(null)}
                className="flex-1 min-h-[44px] text-ink font-semibold border border-outline-variant rounded-xl hover:bg-surface-muted transition-colors text-sm"
              >
                Close
              </button>
              <Link
                to={`/send-offer?dentistId=${selectedCv.id}`}
                className="flex-1 min-h-[44px] bg-primary hover:bg-primary-hover text-on-primary font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors text-sm"
              >
                <span className="material-symbols-outlined text-[18px]">send</span>
                <span>Send Binding Offer</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      <nav className="fixed bottom-0 left-0 w-full z-50 h-16 pb-safe flex justify-around items-center px-4 bg-surface/90 backdrop-blur-md md:hidden border-t border-outline-variant">
        <Link to="/browse" className="flex flex-col items-center justify-center min-h-[44px] min-w-[64px] text-primary-ink">
          <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }}>
            person_search
          </span>
          <span className="text-[11px] font-semibold mt-0.5">Talent</span>
        </Link>
        <Link to="/profile/clinic" className="flex flex-col items-center justify-center min-h-[44px] min-w-[64px] text-ink-muted hover:text-ink">
          <span className="material-symbols-outlined text-[22px]">domain</span>
          <span className="text-[11px] font-medium mt-0.5">My Clinic</span>
        </Link>
      </nav>
    </div>
  );
}
