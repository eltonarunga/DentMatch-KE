import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import { SessionStore } from '../lib/dataStore';
import { ApiService, type ClinicProfile as ClinicProfileData, type Dentist, type Offer } from '../lib/api';

export default function ClinicProfile() {
  const navigate = useNavigate();
  const cachedClinic = SessionStore.getUser()?.clinicProfile;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileData, setProfileData] = useState<ClinicProfileData>({
    id: cachedClinic?.id || 'clinic-1',
    name: cachedClinic?.name || 'Smilecare Dental Clinic',
    location: cachedClinic?.location || 'Westlands, Nairobi',
    phone: cachedClinic?.phone || '+254 700 000 000',
    email: cachedClinic?.email || 'admin@smilecare.co.ke',
    kmpdc: cachedClinic?.kmpdc || 'FAC-89302',
    chairs: cachedClinic?.chairs || '4 fully equipped dental chairs',
    equipment: cachedClinic?.equipment || ['OPG', 'Intraoral Camera', 'Rotary Endo'],
    isVerified: cachedClinic?.isVerified ?? true,
  });

  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [equipmentInput, setEquipmentInput] = useState(profileData.equipment.join(', '));

  const [offers, setOffers] = useState<Offer[]>([]);
  const [editingOffer, setEditingOffer] = useState<Offer | null>(null);
  const [editSalary, setEditSalary] = useState('');
  const [editDates, setEditDates] = useState('');

  const [selectedCv, setSelectedCv] = useState<Dentist | null>(null);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setErrorMsg('');
      try {
        const [clinic, offerList] = await Promise.all([
          ApiService.getClinicProfile(),
          ApiService.getOffers(),
        ]);
        setProfileData(clinic);
        setEquipmentInput(clinic.equipment.join(', '));
        setOffers(offerList);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load clinic profile.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleProfileSave = async () => {
    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const updated = await ApiService.updateClinicProfile({
        name: profileData.name,
        location: profileData.location,
        phone: profileData.phone,
        email: profileData.email,
      });
      setProfileData(updated);
      setIsEditingProfile(false);
      setStatusMsg('Clinic profile updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update clinic profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleDetailsSave = async () => {
    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const parsedEquipment = equipmentInput
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
      const updated = await ApiService.updateClinicProfile({
        kmpdc: profileData.kmpdc,
        chairs: profileData.chairs,
        equipment: parsedEquipment,
      });
      setProfileData(updated);
      setEquipmentInput(updated.equipment.join(', '));
      setIsEditingDetails(false);
      setStatusMsg('Facility specifications saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save facility details.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOffer = async (id: string) => {
    setErrorMsg('');
    try {
      await ApiService.deleteOffer(id);
      setOffers((prev) => prev.filter((o) => o.id !== id));
      setStatusMsg('Offer withdrawn.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete offer.');
    }
  };

  const handleReleaseEscrow = async (id: string) => {
    setErrorMsg('');
    try {
      const res = await ApiService.releaseOfferEscrow(id);
      setOffers((prev) => prev.map((o) => (o.id === id ? res.offer : o)));
      setStatusMsg('M-Pesa escrow funds released to practitioner.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not release escrow.');
    }
  };

  const startEditOffer = (offer: Offer) => {
    setEditingOffer(offer);
    setEditSalary(offer.salaryValue?.toString() || '');
    setEditDates(offer.dates || '');
  };

  const handleSaveOfferEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOffer) return;
    setErrorMsg('');
    try {
      const updated = await ApiService.updateOffer(editingOffer.id, {
        salaryValue: Number(editSalary),
        dates: editDates,
      });
      setOffers((prev) => prev.map((o) => (o.id === editingOffer.id ? updated : o)));
      setEditingOffer(null);
      setStatusMsg('Offer updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update offer.');
    }
  };

  const handleOpenCv = async (dentistId: string) => {
    try {
      const dentist = await ApiService.getDentistById(dentistId);
      setSelectedCv(dentist);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load practitioner CV.');
    }
  };

  const handleLogout = () => {
    ApiService.logout();
    navigate('/');
  };

  return (
    <div className="bg-surface text-ink font-body-md min-h-screen pb-24">
      <AppHeader
        homeTo="/browse"
        maxWidthClass="max-w-4xl"
        rightSlot={
          <nav className="hidden md:flex items-center gap-2">
            <Link
              to="/browse"
              className="text-label-md text-ink-muted hover:text-ink hover:bg-surface-muted px-3 py-2 rounded-xl transition-colors whitespace-nowrap"
            >
              Browse Doctors
            </Link>
            <Link
              to="/profile/clinic"
              className="text-label-md text-primary-ink bg-primary-container px-3 py-2 rounded-xl whitespace-nowrap"
            >
              Clinic & Offers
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

        <section className="bg-surface-card border border-outline-variant rounded-2xl p-6 md:p-8 mb-6">
          <div className="flex flex-col md:flex-row gap-6 md:items-start">
            <div className="shrink-0">
              <div className="w-20 h-20 rounded-2xl bg-surface-subtle border border-outline-variant flex items-center justify-center">
                <span className="material-symbols-outlined text-4xl text-primary-ink">domain</span>
              </div>
            </div>

            <div className="flex-1 space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                {!isEditingProfile ? (
                  <div>
                    <h1 className="text-headline-lg text-ink">{profileData.name}</h1>
                    <p className="text-body-md text-ink-muted flex items-center gap-1.5 font-medium mt-1">
                      <span className="material-symbols-outlined text-[18px] text-primary-ink">location_on</span>
                      {profileData.location}
                    </p>
                    <div className="pt-3 flex flex-wrap gap-2 text-xs font-mono">
                      <span className="bg-surface-subtle border border-outline-variant px-2.5 py-1 rounded-md flex items-center gap-1.5 text-ink">
                        <span className="material-symbols-outlined text-[14px]">call</span> {profileData.phone}
                      </span>
                      {profileData.email && (
                        <span className="bg-surface-subtle border border-outline-variant px-2.5 py-1 rounded-md flex items-center gap-1.5 text-ink">
                          <span className="material-symbols-outlined text-[14px]">mail</span> {profileData.email}
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 w-full max-w-md">
                    <div>
                      <label className="text-xs font-semibold text-ink-muted block mb-1">Clinic Name</label>
                      <input
                        className="w-full px-3 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none text-sm text-ink"
                        value={profileData.name}
                        onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-ink-muted block mb-1">Location</label>
                      <input
                        className="w-full px-3 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none text-sm text-ink"
                        value={profileData.location}
                        onChange={(e) => setProfileData({ ...profileData, location: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-ink-muted block mb-1">Phone Number</label>
                      <input
                        className="w-full px-3 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none font-mono text-sm text-ink"
                        value={profileData.phone}
                        onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-ink-muted block mb-1">Email</label>
                      <input
                        className="w-full px-3 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none text-sm text-ink"
                        value={profileData.email}
                        onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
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
                      {profileData.isVerified ? 'KMPDC Verified' : 'Pending Review'}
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
                      className="bg-primary hover:bg-primary-hover text-on-primary px-4 min-h-[44px] rounded-xl text-xs font-semibold disabled:opacity-60"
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
                <span className="material-symbols-outlined text-primary-ink">corporate_fare</span>
                <span>Clinic Details</span>
              </h2>
              {!isEditingDetails ? (
                <button
                  type="button"
                  onClick={() => setIsEditingDetails(true)}
                  className="text-primary-ink hover:bg-primary-container px-3 rounded-xl transition-colors flex items-center gap-1 text-xs font-semibold min-h-[44px]"
                >
                  <span className="material-symbols-outlined text-[18px]">edit</span>
                  <span>Edit</span>
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingDetails(false)}
                    className="text-ink-muted text-xs font-semibold hover:bg-surface-muted px-3 min-h-[44px] rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleDetailsSave}
                    className="bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold px-4 min-h-[44px] rounded-xl disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              )}
            </div>

            {!isEditingDetails ? (
              <div className="space-y-4">
                <div>
                  <p className="text-[11px] text-ink-muted uppercase font-semibold tracking-wider mb-0.5">
                    Clinic Registration
                  </p>
                  <p className="font-mono font-bold text-ink">{profileData.kmpdc}</p>
                </div>
                <div>
                  <p className="text-[11px] text-ink-muted uppercase font-semibold tracking-wider mb-0.5">
                    Operatory Capacity
                  </p>
                  <p className="text-sm text-ink">{profileData.chairs}</p>
                </div>
                <div>
                  <p className="text-[11px] text-ink-muted uppercase font-semibold tracking-wider mb-1.5">
                    Equipment Available
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {profileData.equipment.map((eq, i) => (
                      <span
                        key={i}
                        className="bg-surface-subtle border border-outline-variant px-2.5 py-1 rounded-md text-xs font-medium text-ink"
                      >
                        {eq}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-ink-muted mb-1 block">Clinic Registration (KMPDC)</label>
                  <input
                    className="w-full px-3 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary outline-none font-mono text-sm text-ink"
                    value={profileData.kmpdc}
                    onChange={(e) => setProfileData({ ...profileData, kmpdc: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-muted mb-1 block">Number of Chairs</label>
                  <input
                    className="w-full px-3 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary outline-none text-sm text-ink"
                    value={profileData.chairs}
                    onChange={(e) => setProfileData({ ...profileData, chairs: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-muted mb-1 block">
                    Equipment Available (comma-separated)
                  </label>
                  <input
                    className="w-full px-3 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary outline-none text-sm text-ink"
                    value={equipmentInput}
                    onChange={(e) => setEquipmentInput(e.target.value)}
                  />
                </div>
              </div>
            )}
          </section>

          <section className="bg-surface-card border border-outline-variant rounded-2xl p-6 flex flex-col">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-headline-md text-ink flex items-center gap-2">
                <span className="material-symbols-outlined text-primary-ink">team_dashboard</span>
                <span>Current Team</span>
              </h2>
            </div>
            <div className="space-y-3 flex-1">
              <div className="flex items-center gap-3 p-3 bg-surface-subtle rounded-xl border border-outline-variant">
                <div className="w-10 h-10 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center font-mono font-bold text-sm">
                  SK
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-ink truncate">Dr. Sarah Kimani</p>
                  <p className="text-xs text-ink-muted">Lead GP Dentist</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 bg-surface-subtle rounded-xl border border-outline-variant">
                <div className="w-10 h-10 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center font-mono font-bold text-sm">
                  JW
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-ink truncate">Dr. James Wanjohi</p>
                  <p className="text-xs text-ink-muted">Orthodontist (Visiting)</p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/browse')}
              className="mt-4 w-full bg-primary-container hover:bg-primary text-on-primary-container hover:text-on-primary min-h-[44px] rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span>Recruit Member</span>
            </button>
          </section>
        </div>

        <section className="mt-6 bg-surface-card border border-outline-variant rounded-2xl p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-headline-md text-ink flex items-center gap-2">
              <span className="material-symbols-outlined text-primary-ink">send</span>
              <span>Clinician Offers Log</span>
            </h2>
          </div>

          <div className="space-y-4">
            {loading ? (
              <div className="py-8 text-center text-ink-muted text-sm">Loading sent offers...</div>
            ) : offers.length === 0 ? (
              <div className="py-8 text-center text-ink-muted space-y-2">
                <p className="text-sm">No offers sent out yet.</p>
                <button
                  type="button"
                  onClick={() => navigate('/browse')}
                  className="text-primary-ink text-xs font-semibold hover:underline min-h-[44px] px-3"
                >
                  Browse dentists to send offers
                </button>
              </div>
            ) : (
              offers.map((offer) => (
                <div
                  key={offer.id}
                  className="border border-outline-variant rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface-subtle hover:border-outline transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-ink text-sm">{offer.dentistName}</h3>
                      <button
                        type="button"
                        onClick={() => handleOpenCv(offer.dentistId)}
                        className="text-xs font-semibold text-primary-ink hover:underline px-1.5 py-0.5"
                      >
                        View CV
                      </button>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-mono uppercase font-semibold tracking-wider ${
                          offer.status === 'Accepted'
                            ? 'bg-secondary-container text-on-secondary-container border-secondary-border'
                            : offer.status === 'Declined'
                            ? 'bg-error-container text-on-error-container border-error-border'
                            : 'bg-surface-card text-ink border-outline-variant'
                        }`}
                      >
                        {offer.status}
                      </span>
                      {offer.escrowStatus && offer.escrowStatus !== 'None' && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono uppercase font-semibold tracking-wider bg-primary-container text-on-primary-container">
                          Escrow: {offer.escrowStatus}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-muted">
                      {offer.role} · {offer.dates} ·{' '}
                      <span className="font-mono tabular-nums text-primary-ink font-semibold">{offer.rate}</span>
                    </p>
                    {offer.counterOffer && (
                      <p className="text-xs text-warning font-semibold">
                        Counter Proposal: {offer.counterOffer.proposedRate} — "{offer.counterOffer.note}"
                      </p>
                    )}
                    <p className="text-[11px] font-mono text-ink-subtle flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">schedule</span> {offer.timeAgo}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {offer.status === 'Accepted' && offer.escrowStatus === 'Holding' && (
                      <button
                        type="button"
                        onClick={() => handleReleaseEscrow(offer.id)}
                        className="bg-[#16A34A] hover:bg-[#15803D] text-white px-3.5 rounded-xl font-semibold text-xs flex items-center gap-1.5 min-h-[44px] transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">payments</span>
                        <span>Release Escrow</span>
                      </button>
                    )}
                    {offer.status !== 'Accepted' && offer.status !== 'Declined' && (
                      <button
                        type="button"
                        onClick={() => startEditOffer(offer)}
                        className="text-ink hover:bg-surface-muted bg-surface-card px-3.5 rounded-xl transition-colors flex items-center gap-1 font-semibold text-xs border border-outline-variant min-h-[44px]"
                      >
                        <span className="material-symbols-outlined text-[18px] text-primary-ink">edit</span>
                        <span>Edit</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteOffer(offer.id)}
                      className="text-error hover:bg-error-container bg-surface-card px-3.5 rounded-xl transition-colors flex items-center gap-1 font-semibold text-xs border border-outline-variant min-h-[44px]"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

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

      {editingOffer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit offer parameters"
          className="fixed inset-0 bg-black/70 z-[100] flex items-center justify-center p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleSaveOfferEdit}
            className="bg-surface-card border border-outline-variant w-full max-w-md rounded-2xl overflow-hidden flex flex-col p-6 space-y-4"
          >
            <div className="flex justify-between items-center pb-3 border-b border-outline-variant">
              <h3 className="text-headline-sm text-ink">Edit Offer Parameters</h3>
              <button
                type="button"
                aria-label="Close edit offer modal"
                onClick={() => setEditingOffer(null)}
                className="text-ink-muted hover:text-ink hover:bg-surface-muted rounded-xl min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs text-ink-muted font-semibold mb-1.5 block">Offer Rate (KES)</label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-primary-ink">
                    KES
                  </span>
                  <input
                    type="number"
                    min={1000}
                    value={editSalary}
                    onChange={(e) => setEditSalary(e.target.value)}
                    required
                    className="w-full pl-14 pr-4 min-h-[44px] bg-surface-subtle border border-outline rounded-xl font-mono tabular-nums font-bold text-sm text-ink outline-none focus:bg-surface-card focus:border-primary"
                  />
                </div>
                <p className="text-[11px] text-ink-muted mt-1">
                  Updates daily rate for Locums or monthly salary for permanent staff.
                </p>
              </div>

              <div>
                <label className="text-xs text-ink-muted font-semibold mb-1.5 block">Fulfillment Dates</label>
                <input
                  type="text"
                  value={editDates}
                  onChange={(e) => setEditDates(e.target.value)}
                  required
                  className="w-full px-3.5 min-h-[44px] bg-surface-subtle border border-outline rounded-xl font-medium text-sm text-ink outline-none focus:bg-surface-card focus:border-primary"
                />
              </div>
            </div>

            <div className="flex gap-2.5 pt-2 justify-end">
              <button
                type="button"
                onClick={() => setEditingOffer(null)}
                className="px-4 min-h-[44px] font-semibold border border-outline-variant rounded-xl text-ink hover:bg-surface-muted text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 min-h-[44px] bg-primary hover:bg-primary-hover text-on-primary font-semibold rounded-xl transition-colors text-xs"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedCv && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`CV snapshot for ${selectedCv.name}`}
          className="fixed inset-0 bg-black/70 z-[100] flex items-center justify-center p-4 backdrop-blur-xs"
        >
          <div className="bg-surface-card border border-outline-variant w-full max-w-2xl rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-outline-variant flex justify-between items-center">
              <h2 className="text-headline-sm text-ink">Dentist CV Snapshot</h2>
              <button
                type="button"
                aria-label="Close CV snapshot"
                onClick={() => setSelectedCv(null)}
                className="text-ink-muted hover:text-ink hover:bg-surface-muted rounded-xl min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center font-mono font-bold text-lg shrink-0">
                  {selectedCv.avatarInitials || <span className="material-symbols-outlined text-3xl">account_circle</span>}
                </div>
                <div>
                  <h3 className="text-headline-md text-ink flex items-center gap-2">
                    <span>{selectedCv.name}</span>
                    {selectedCv.isVerified && (
                      <span
                        className="material-symbols-outlined text-secondary text-[20px]"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        verified
                      </span>
                    )}
                  </h3>
                  <p className="text-primary-ink font-semibold uppercase tracking-wider text-xs mt-0.5">
                    {selectedCv.specialty}
                  </p>
                  <p className="text-xs text-ink-muted flex items-center gap-1 mt-1">
                    <span className="material-symbols-outlined text-[15px]">location_on</span> {selectedCv.location}
                  </p>
                  {selectedCv.phone && (
                    <p className="font-mono text-xs text-secondary font-semibold mt-1">
                      Direct Line: {selectedCv.phone}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-surface-subtle p-4 rounded-xl border border-outline-variant">
                  <p className="text-[11px] text-ink-muted mb-1 uppercase tracking-wider font-semibold">Experience</p>
                  <p className="font-mono tabular-nums text-headline-sm text-ink">{selectedCv.experience}</p>
                </div>
                <div className="bg-surface-subtle p-4 rounded-xl border border-outline-variant">
                  <p className="text-[11px] text-ink-muted mb-1 uppercase tracking-wider font-semibold">KMPDC License</p>
                  <p className="font-mono text-headline-sm text-secondary">{selectedCv.license}</p>
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-xs mb-2 pb-1.5 border-b border-outline-variant text-ink uppercase tracking-wider">
                  Education
                </h4>
                <p className="font-semibold text-sm text-ink">{selectedCv.education.degree}</p>
                <p className="text-xs text-ink-muted mt-0.5">
                  {selectedCv.education.school} · {selectedCv.education.year}
                </p>
              </div>

              <div>
                <h4 className="font-semibold text-xs mb-2 pb-1.5 border-b border-outline-variant text-ink uppercase tracking-wider">
                  Proficient Equipment
                </h4>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {selectedCv.equipment.map((eq) => (
                    <span
                      key={eq}
                      className="bg-surface-subtle text-ink px-2.5 py-1 rounded-md text-xs border border-outline-variant"
                    >
                      {eq}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-outline-variant bg-surface-card flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedCv(null)}
                className="px-6 min-h-[44px] font-semibold border border-outline-variant text-ink rounded-xl hover:bg-surface-muted text-sm"
              >
                Close Snapshot
              </button>
            </div>
          </div>
        </div>
      )}

      <nav className="fixed bottom-0 left-0 w-full z-50 h-16 pb-safe flex justify-around items-center px-4 bg-surface/90 backdrop-blur-md md:hidden border-t border-outline-variant">
        <Link to="/browse" className="flex flex-col items-center justify-center min-h-[44px] min-w-[64px] text-ink-muted hover:text-ink">
          <span className="material-symbols-outlined text-[22px]">person_search</span>
          <span className="text-[11px] font-medium mt-0.5">Browse</span>
        </Link>
        <Link to="/profile/clinic" className="flex flex-col items-center justify-center min-h-[44px] min-w-[64px] text-primary-ink">
          <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }}>
            domain
          </span>
          <span className="text-[11px] font-semibold mt-0.5">Profile</span>
        </Link>
      </nav>
    </div>
  );
}
