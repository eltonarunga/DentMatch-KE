import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import { SessionStore } from '../lib/dataStore';
import { ApiService, type Dentist } from '../lib/api';

export default function DentistProfile() {
  const navigate = useNavigate();
  const cachedUser = SessionStore.getUser();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [dentist, setDentist] = useState<Dentist | null>(cachedUser?.dentistProfile || null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileData, setProfileData] = useState({
    name: cachedUser?.dentistProfile?.name || '',
    specialty: cachedUser?.dentistProfile?.specialty || '',
    yearsOfPractice: parseInt(cachedUser?.dentistProfile?.experience || '8', 10) || 8,
    kmpdc: cachedUser?.dentistProfile?.license || '',
    location: cachedUser?.dentistProfile?.location || '',
  });

  const [isEditingPreferences, setIsEditingPreferences] = useState(false);
  const [preferencesData, setPreferencesData] = useState({
    locumRate: cachedUser?.dentistProfile?.locumDailyRate || 15000,
    permanentRate: cachedUser?.dentistProfile?.permanentMonthlyRate || 250000,
  });

  useEffect(() => {
    async function loadProfile() {
      setLoading(true);
      try {
        const user = await ApiService.getCurrentUser();
        if (user.dentistProfile) {
          const p = user.dentistProfile;
          setDentist(p);
          setProfileData({
            name: p.name,
            specialty: p.specialty,
            yearsOfPractice: parseInt(p.experience, 10) || 1,
            kmpdc: p.license,
            location: p.location,
          });
          setPreferencesData({
            locumRate: p.locumDailyRate || 15000,
            permanentRate: p.permanentMonthlyRate || 220000,
          });
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load practitioner profile.');
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, []);

  const handleProfileSave = async () => {
    if (!dentist) return;
    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const updated = await ApiService.updateDentistProfile(dentist.id, {
        name: profileData.name,
        specialty: profileData.specialty,
        experience: `${profileData.yearsOfPractice} Years`,
        license: profileData.kmpdc,
        location: profileData.location,
      });
      setDentist(updated);
      setIsEditingProfile(false);
      setStatusMsg('Profile details saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePreferencesSave = async () => {
    if (!dentist) return;
    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const updated = await ApiService.updateDentistProfile(dentist.id, {
        locumDailyRate: preferencesData.locumRate,
        permanentMonthlyRate: preferencesData.permanentRate,
      });
      setDentist(updated);
      setIsEditingPreferences(false);
      setStatusMsg('Compensation preferences saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !dentist) return;
    setErrorMsg('');
    setStatusMsg('');
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Document exceeds 5MB limit.');
      return;
    }
    try {
      const doc = await ApiService.uploadDentistDocument(dentist.id, {
        name: file.name,
        type: file.type,
        sizeBytes: file.size,
      });
      setDentist({
        ...dentist,
        documents: [doc, ...(dentist.documents || [])],
      });
      setStatusMsg(`Uploaded ${doc.name} for verification.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Document upload failed.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleLogout = () => {
    ApiService.logout();
    navigate('/');
  };

  return (
    <div className="bg-surface text-ink font-body-md min-h-screen pb-24">
      <AppHeader
        homeTo="/dashboard"
        maxWidthClass="max-w-4xl"
        rightSlot={
          <nav className="hidden md:flex gap-2 items-center">
            <Link
              to="/dashboard"
              className="text-label-md text-ink-muted hover:text-ink hover:bg-surface-muted px-3 py-2 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              Dashboard
            </Link>
            <Link
              to="/profile/dentist"
              className="text-label-md text-primary-ink bg-primary-container px-3 py-2 rounded-xl whitespace-nowrap shrink-0"
            >
              Profile
            </Link>
          </nav>
        }
      />

      <main className="max-w-4xl mx-auto px-4 md:px-8 pt-6 md:pt-10">
        {errorMsg && (
          <div
            className="mb-4 p-3.5 rounded-xl bg-error-container border border-error-border text-on-error-container text-xs font-medium flex items-center gap-2"
            role="alert"
          >
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span>{errorMsg}</span>
          </div>
        )}
        {statusMsg && (
          <div className="mb-4 p-3.5 rounded-xl bg-secondary-container border border-secondary-border text-on-secondary-container text-xs font-semibold flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">check_circle</span>
            <span>{statusMsg}</span>
          </div>
        )}

        {loading && !dentist ? (
          <div className="py-16 text-center text-ink-muted">
            <span className="material-symbols-outlined animate-spin text-4xl text-primary-ink mb-2">
              progress_activity
            </span>
            <p className="text-sm">Loading practitioner profile...</p>
          </div>
        ) : (
          <>
            <section className="bg-surface-card border border-outline-variant rounded-2xl p-6 md:p-8 mb-6">
              <div className="flex flex-col md:flex-row gap-6 md:items-start">
                <div className="shrink-0">
                  <div className="w-20 h-20 rounded-2xl bg-primary-container border border-outline-variant flex items-center justify-center font-mono font-bold text-2xl text-on-primary-container">
                    {dentist?.avatarInitials || <span className="material-symbols-outlined text-4xl">person</span>}
                  </div>
                </div>

                <div className="flex-1 space-y-4">
                  <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                    {!isEditingProfile ? (
                      <div>
                        <h1 className="text-headline-lg text-ink">{profileData.name}</h1>
                        <p className="text-body-md text-ink-muted flex items-center gap-1.5 mt-1">
                          <span className="material-symbols-outlined text-[18px] text-primary-ink">dentistry</span>
                          <span>
                            {profileData.specialty} · <span className="font-mono tabular-nums">{profileData.yearsOfPractice}+</span> Years
                          </span>
                        </p>
                        <div className="pt-3 flex flex-wrap items-center gap-2 text-xs text-ink-muted font-mono">
                          <span className="bg-surface-subtle border border-outline-variant px-2.5 py-1 rounded-md text-ink">
                            KMPDC {profileData.kmpdc}
                          </span>
                          <span>·</span>
                          <span>{profileData.location}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3 w-full max-w-md">
                        <div>
                          <label className="text-xs text-ink-muted font-semibold block mb-1">Full Name</label>
                          <input
                            className="w-full px-3 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none text-sm text-ink"
                            value={profileData.name}
                            onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="text-xs text-ink-muted font-semibold block mb-1">Specialty</label>
                          <input
                            className="w-full px-3 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none text-sm text-ink"
                            value={profileData.specialty}
                            onChange={(e) => setProfileData({ ...profileData, specialty: e.target.value })}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-xs text-ink-muted font-semibold block mb-1">Years</label>
                            <input
                              type="number"
                              min={1}
                              max={50}
                              className="w-full px-3 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none font-mono text-sm text-ink"
                              value={profileData.yearsOfPractice}
                              onChange={(e) =>
                                setProfileData({ ...profileData, yearsOfPractice: Number(e.target.value) })
                              }
                            />
                          </div>
                          <div>
                            <label className="text-xs text-ink-muted font-semibold block mb-1">KMPDC Number</label>
                            <input
                              className="w-full px-3 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none font-mono text-sm uppercase text-ink"
                              value={profileData.kmpdc}
                              onChange={(e) => setProfileData({ ...profileData, kmpdc: e.target.value })}
                            />
                          </div>
                        </div>
                        <div>
                          <label className="text-xs text-ink-muted font-semibold block mb-1">Location</label>
                          <input
                            className="w-full px-3 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none text-sm text-ink"
                            value={profileData.location}
                            onChange={(e) => setProfileData({ ...profileData, location: e.target.value })}
                          />
                        </div>
                      </div>
                    )}

                    {!isEditingProfile ? (
                      <div className="flex sm:flex-col items-center sm:items-end gap-2 w-full sm:w-auto justify-between">
                        <span className="bg-secondary-container border border-secondary-border text-on-secondary-container px-2.5 py-1 rounded-md text-xs font-mono font-semibold flex items-center gap-1">
                          <span className="material-symbols-outlined text-[15px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                            verified
                          </span>
                          {dentist?.isVerified ? 'Verified' : dentist?.verificationStatus || 'Pending'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsEditingProfile(true)}
                          className="text-primary-ink hover:bg-primary-container px-3 rounded-xl transition-colors flex items-center gap-1 text-xs font-semibold min-h-[44px]"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                          <span>Edit</span>
                        </button>
                      </div>
                    ) : (
                      <div className="flex sm:flex-col gap-2">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={handleProfileSave}
                          className="bg-primary hover:bg-primary-hover text-on-primary px-4 min-h-[44px] rounded-xl text-xs font-semibold transition-colors disabled:opacity-60"
                        >
                          {saving ? 'Saving...' : 'Save'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingProfile(false)}
                          className="text-ink-muted hover:text-ink hover:bg-surface-muted px-4 min-h-[44px] rounded-xl text-xs font-semibold"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <section className="bg-surface-card border border-outline-variant rounded-2xl p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-headline-md text-ink flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary-ink">description</span>
                    <span>Documents</span>
                  </h2>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    className="hidden"
                    onChange={handleDocumentUpload}
                  />
                  <button
                    type="button"
                    aria-label="Upload credential document"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-primary-ink hover:bg-primary-container rounded-xl transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
                  >
                    <span className="material-symbols-outlined">add</span>
                  </button>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-3.5 bg-surface-subtle rounded-xl border border-outline-variant">
                    <span className="material-symbols-outlined text-secondary">
                      {dentist?.isVerified ? 'check_circle' : 'schedule'}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-mono text-xs font-bold text-ink">
                        KMPDC License ({dentist?.license || 'Pending'})
                      </p>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {dentist?.isVerified ? 'Registry Verified' : dentist?.verificationStatus || 'Pending Review'}
                      </p>
                    </div>
                  </div>
                  {(dentist?.documents || []).map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center gap-3 p-3.5 bg-surface-subtle rounded-xl border border-outline-variant"
                    >
                      <span className="material-symbols-outlined text-primary-ink">attach_file</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-ink truncate">{doc.name}</p>
                        <p className="text-xs text-ink-muted">{doc.status}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-surface-card border border-outline-variant rounded-2xl p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-headline-md text-ink flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary-ink">payments</span>
                    <span>Preferences</span>
                  </h2>
                  {!isEditingPreferences ? (
                    <button
                      type="button"
                      onClick={() => setIsEditingPreferences(true)}
                      className="text-primary-ink hover:bg-primary-container px-3 rounded-xl transition-colors flex items-center gap-1 text-xs font-semibold min-h-[44px]"
                    >
                      <span className="material-symbols-outlined text-[18px]">edit</span>
                      <span>Edit</span>
                    </button>
                  ) : (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setIsEditingPreferences(false)}
                        className="text-ink-muted text-xs font-semibold hover:bg-surface-muted px-3 min-h-[44px] rounded-xl"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handlePreferencesSave}
                        className="bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold px-4 min-h-[44px] rounded-xl disabled:opacity-60"
                      >
                        {saving ? 'Saving...' : 'Save'}
                      </button>
                    </div>
                  )}
                </div>

                {!isEditingPreferences ? (
                  <div className="space-y-4">
                    <div className="p-3.5 rounded-xl bg-surface-subtle border border-outline-variant">
                      <p className="text-xs text-ink-muted mb-1">Locum Rate (Daily)</p>
                      <p className="font-mono tabular-nums text-lg font-bold text-ink">
                        KES {preferencesData.locumRate.toLocaleString()}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-surface-subtle border border-outline-variant">
                      <p className="text-xs text-ink-muted mb-1">Permanent Rate (Monthly)</p>
                      <p className="font-mono tabular-nums text-lg font-bold text-ink">
                        KES {preferencesData.permanentRate.toLocaleString()}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs text-ink-muted font-semibold mb-1 block">Locum Rate (Daily KES)</label>
                      <input
                        type="number"
                        min={1000}
                        className="w-full px-3 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none font-mono tabular-nums text-sm text-ink"
                        value={preferencesData.locumRate}
                        onChange={(e) =>
                          setPreferencesData({ ...preferencesData, locumRate: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div>
                      <label className="text-xs text-ink-muted font-semibold mb-1 block">
                        Permanent Rate (Monthly KES)
                      </label>
                      <input
                        type="number"
                        min={1000}
                        className="w-full px-3 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none font-mono tabular-nums text-sm text-ink"
                        value={preferencesData.permanentRate}
                        onChange={(e) =>
                          setPreferencesData({ ...preferencesData, permanentRate: Number(e.target.value) })
                        }
                      />
                    </div>
                  </div>
                )}
              </section>
            </div>
          </>
        )}

        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={handleLogout}
            className="text-error font-semibold text-sm px-5 hover:bg-error-container border border-outline-variant rounded-xl transition-colors flex items-center gap-2 min-h-[44px]"
          >
            <span className="material-symbols-outlined text-[18px]">logout</span>
            <span>Log Out</span>
          </button>
        </div>
      </main>

      <nav className="md:hidden fixed bottom-0 left-0 w-full z-50 h-16 pb-safe flex justify-around items-center px-4 bg-surface/90 backdrop-blur-md border-t border-outline-variant">
        <Link to="/dashboard" className="flex flex-col items-center justify-center min-h-[44px] min-w-[64px] text-ink-muted hover:text-ink">
          <span className="material-symbols-outlined text-[22px]">dashboard</span>
          <span className="text-[11px] font-medium mt-0.5">Dashboard</span>
        </Link>
        <Link to="/profile/dentist" className="flex flex-col items-center justify-center min-h-[44px] min-w-[64px] text-primary-ink">
          <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }}>
            account_circle
          </span>
          <span className="text-[11px] font-semibold mt-0.5">Profile</span>
        </Link>
      </nav>
    </div>
  );
}
