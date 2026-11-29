import React, { useEffect, useState, useMemo } from 'react';
import {
  MapPin,
  Phone,
  Clock,
  Navigation,
  ExternalLink,
  QrCode,
  Search,
  Building2,
  X,
  CalendarPlus,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useApp } from '../context/AppContext.tsx';
import { BLOOD_GROUPS, type BloodBank, type BloodGroup } from '../types/blood.ts';
import { StatusChip, StockGrid } from '../components/BloodBadge.tsx';
import { haversineDistanceKm } from '../utils/bloodUtils.ts';

export function FindBloodPage() {
  const {
    banks,
    selectedBloodGroupFilter,
    setSelectedBloodGroupFilter,
    navigate,
    addToast,
    loadingInitial,
  } = useApp();

  const [cityFilter, setCityFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [qrBank, setQrBank] = useState<BloodBank | null>(null);

  const cities = useMemo(
    () => Array.from(new Set(banks.map((b) => b.city))).sort(),
    [banks],
  );

  const handleNearMe = () => {
    if (!navigator.geolocation) {
      addToast('info', 'Geolocation unavailable — filter by your city instead.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
        addToast('success', 'Sorted blood banks by distance from your location.');
      },
      () => {
        setLocating(false);
        addToast('info', 'Location permission declined — select a city from the dropdown.');
      },
      { timeout: 6000 },
    );
  };

  const filteredBanks = useMemo(() => {
    return banks
      .map((bank) => ({
        ...bank,
        distanceKm: userCoords
          ? haversineDistanceKm(userCoords.lat, userCoords.lng, bank.lat, bank.lng)
          : undefined,
      }))
      .filter((bank) => {
        if (cityFilter !== 'ALL' && bank.city !== cityFilter) return false;
        if (
          selectedBloodGroupFilter !== 'ALL' &&
          (bank.stockByGroup[selectedBloodGroupFilter as BloodGroup] ?? 0) <= 0
        ) {
          return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          if (
            !bank.name.toLowerCase().includes(q) &&
            !bank.city.toLowerCase().includes(q) &&
            !bank.address.toLowerCase().includes(q)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        if (a.distanceKm !== undefined && b.distanceKm !== undefined) {
          return a.distanceKm - b.distanceKm;
        }
        if (selectedBloodGroupFilter !== 'ALL') {
          return (
            (b.stockByGroup[selectedBloodGroupFilter as BloodGroup] ?? 0) -
            (a.stockByGroup[selectedBloodGroupFilter as BloodGroup] ?? 0)
          );
        }
        return 0;
      });
  }, [banks, cityFilter, selectedBloodGroupFilter, searchQuery, userCoords]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#222222] dark:text-white">
          Find Available Blood Stock
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Live non-expired unit counts across verified blood banks. Green indicates healthy supply, amber indicates low stock, red indicates zero units.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search bank name or area..."
            className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
        </div>

        <select
          value={selectedBloodGroupFilter}
          onChange={(e) => setSelectedBloodGroupFilter(e.target.value)}
          className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          aria-label="Filter by blood group"
        >
          <option value="ALL">All Blood Groups</option>
          {BLOOD_GROUPS.map((g) => (
            <option key={g} value={g}>
              Blood Group {g}
            </option>
          ))}
        </select>

        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          aria-label="Filter by city"
        >
          <option value="ALL">All Cities</option>
          {cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleNearMe}
          disabled={locating}
          className="min-h-[44px] px-4 rounded-xl bg-[#FDECEA] dark:bg-red-950/50 text-[#9A0007] dark:text-red-200 font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#D32F2F] hover:text-white transition-colors"
        >
          <Navigation className="w-4 h-4" />
          <span>{locating ? 'Locating...' : userCoords ? 'Sorted Near Me' : 'Sort Near Me'}</span>
        </button>
      </div>

      {/* Results */}
      {loadingInitial ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-64 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : filteredBanks.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center">
          <p className="text-base font-semibold">No matching blood banks found</p>
          <p className="text-sm text-slate-500 mt-1">
            Try clearing the blood group or city filter to see all verified banks.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedBloodGroupFilter('ALL');
              setCityFilter('ALL');
              setSearchQuery('');
            }}
            className="mt-4 min-h-[40px] px-4 rounded-xl bg-[#D32F2F] text-white text-sm font-semibold"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredBanks.map((bank) => (
            <div
              key={bank.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display font-bold text-lg text-[#222222] dark:text-white">
                      {bank.name}
                    </h2>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-2">
                      <span>{bank.city}</span>
                      {bank.distanceKm !== undefined && (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-[#D32F2F] tabular-nums">
                            {bank.distanceKm} km away
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {bank.verified && <StatusChip kind="verified" />}
                    {bank.expiringSoonCount > 0 && <StatusChip kind="expiring_soon" />}
                  </div>
                </div>

                <div className="mt-4 space-y-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>{bank.address}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                    <a href={`tel:${bank.phone}`} className="hover:text-[#D32F2F] font-medium">
                      {bank.phone}
                    </a>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>{bank.hours}</span>
                  </div>
                </div>

                <div className="mt-5">
                  <StockGrid stockByGroup={bank.stockByGroup} />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${bank.name} ${bank.address}`,
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Map</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setQrBank(bank)}
                    className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>QR</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => navigate('bank-detail', bank.id)}
                  className="min-h-[38px] px-4 rounded-xl bg-[#D32F2F] hover:bg-[#9A0007] text-white text-xs font-semibold transition-colors"
                >
                  View Bank & Book Slot
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {qrBank && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-base truncate">{qrBank.name}</h3>
              <button
                type="button"
                onClick={() => setQrBank(null)}
                className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="inline-block p-4 bg-white rounded-2xl border border-slate-200">
              <QRCodeSVG
                value={`${window.location.origin}${window.location.pathname}?page=bank-detail&id=${qrBank.id}`}
                size={180}
              />
            </div>
            <p className="text-xs text-slate-500 mt-3">
              Scan to open live stock and appointment booking for {qrBank.city}.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export function BanksDirectoryPage() {
  const { banks, navigate, user, setAuthModalOpen, apiFetch, addToast } = useApp();
  const [query, setQuery] = useState('');
  const [showRegister, setShowRegister] = useState(false);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [hours, setHours] = useState('08:00 AM – 09:00 PM · Mon–Sun');

  const filtered = banks.filter(
    (b) =>
      b.name.toLowerCase().includes(query.toLowerCase()) ||
      b.city.toLowerCase().includes(query.toLowerCase()),
  );

  const submitBank = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/banks/register', {
        method: 'POST',
        body: JSON.stringify({ name, city, address, phone, hours }),
      });
      addToast('success', 'Blood bank submitted for Super Admin verification.');
      setShowRegister(false);
      setName('');
      setCity('');
      setAddress('');
      setPhone('');
    } catch (err: any) {
      addToast('error', err.message);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl">Blood Banks Directory</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Browse verified partner blood banks or apply to register a new licensed center.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!user) setAuthModalOpen(true);
            else setShowRegister(!showRegister);
          }}
          className="min-h-[44px] px-4 rounded-xl bg-[#D32F2F] hover:bg-[#9A0007] text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Building2 className="w-4 h-4" />
          <span>Register a Blood Bank</span>
        </button>
      </div>

      {showRegister && (
        <form
          onSubmit={submitBank}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 shadow-sm"
        >
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Blood Bank / Hospital Name"
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
          <input
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City"
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
          <input
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Full Street Address"
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm sm:col-span-2"
          />
          <input
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone Number"
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
          <input
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            placeholder="Operating Hours"
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowRegister(false)}
              className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 rounded-xl bg-[#D32F2F] text-white text-sm font-semibold"
            >
              Submit for Approval
            </button>
          </div>
        </form>
      )}

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter banks by name or city..."
          className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {filtered.map((bank) => (
          <div
            key={bank.id}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm flex flex-col"
          >
            <div className="h-40 bg-slate-100 dark:bg-slate-800">
              <img
                src={bank.imageUrl}
                alt={bank.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display font-bold text-base">{bank.name}</h3>
                  {bank.verified && <StatusChip kind="verified" />}
                </div>
                <p className="text-xs text-slate-500 mt-1">{bank.city} · {bank.hours}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-2">{bank.address}</p>
              </div>
              <button
                type="button"
                onClick={() => navigate('bank-detail', bank.id)}
                className="mt-4 w-full min-h-[40px] rounded-xl bg-[#FDECEA] dark:bg-red-950/50 text-[#9A0007] dark:text-red-200 text-xs font-semibold hover:bg-[#D32F2F] hover:text-white transition-colors"
              >
                Open Bank Details
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BankDetailPage() {
  const { pageParamId, navigate, user, setAuthModalOpen, apiFetch, addToast } = useApp();
  const [bank, setBank] = useState<BloodBank | null>(null);
  const [loading, setLoading] = useState(true);
  const [apptDate, setApptDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  );
  const [slot, setSlot] = useState('10:00 AM');
  const [notes, setNotes] = useState('');
  const [booking, setBooking] = useState(false);

  useEffect(() => {
    if (!pageParamId) return;
    setLoading(true);
    fetch(`/api/banks/${pageParamId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        setBank(data);
        if (data?.name) {
          document.title = `${data.name} (${data.city}) – VitalDrop Blood Bank Network`;
        }
      })
      .finally(() => setLoading(false));
  }, [pageParamId]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setBooking(true);
    try {
      await apiFetch('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          bankId: bank?.id,
          appointmentDate: apptDate,
          slot,
          notes,
        }),
      });
      addToast('success', 'Donation appointment requested! Track it in your Donor Dashboard.');
      navigate('donor-dashboard');
    } catch (err: any) {
      addToast('error', err.message);
    } finally {
      setBooking(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10">
        <div className="h-72 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  if (!bank) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display font-bold text-2xl">Blood Bank Not Found</h1>
        <button
          type="button"
          onClick={() => navigate('banks')}
          className="mt-4 min-h-[42px] px-5 rounded-xl bg-[#D32F2F] text-white text-sm font-semibold"
        >
          Back to Blood Banks
        </button>
      </div>
    );
  }

  const shareUrl = `${window.location.origin}${window.location.pathname}?page=bank-detail&id=${bank.id}`;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5 h-56 lg:h-auto bg-slate-100 dark:bg-slate-800">
            <img
              src={bank.imageUrl}
              alt={bank.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {bank.verified && <StatusChip kind="verified" />}
                {bank.expiringSoonCount > 0 && <StatusChip kind="expiring_soon" />}
              </div>
              <h1 className="font-display font-bold text-2xl sm:text-3xl mt-3">{bank.name}</h1>
              <div className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#D32F2F]" />
                  <span>{bank.address}, {bank.city}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#D32F2F]" />
                  <span>{bank.phone}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#D32F2F]" />
                  <span>{bank.hours}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white rounded-xl border border-slate-200">
                  <QRCodeSVG value={shareUrl} size={64} />
                </div>
                <div className="text-xs text-slate-500">
                  <div className="font-semibold text-[#222222] dark:text-white">Shareable Bank QR</div>
                  <div>Scan for live stock & directions</div>
                </div>
              </div>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `${bank.name} ${bank.address}`,
                )}`}
                target="_blank"
                rel="noreferrer"
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Open in Maps</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
          <h2 className="font-display font-bold text-lg mb-4">Available Units by Blood Group</h2>
          <StockGrid stockByGroup={bank.stockByGroup} />
        </div>

        <form
          onSubmit={handleBook}
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center gap-2">
            <CalendarPlus className="w-5 h-5 text-[#D32F2F]" />
            <h2 className="font-display font-bold text-lg">Book Donation Appointment</h2>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Preferred Date</label>
            <input
              type="date"
              required
              min={new Date().toISOString().slice(0, 10)}
              value={apptDate}
              onChange={(e) => setApptDate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Time Slot</label>
            <select
              value={slot}
              onChange={(e) => setSlot(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              <option>09:00 AM</option>
              <option>10:00 AM</option>
              <option>11:30 AM</option>
              <option>02:00 PM</option>
              <option>04:30 PM</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Notes (optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Whole blood / platelet volunteer"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={booking}
            className="w-full min-h-[44px] rounded-xl bg-[#D32F2F] hover:bg-[#9A0007] text-white font-semibold text-sm transition-colors"
          >
            {booking ? 'Booking...' : user ? 'Confirm Slot Request' : 'Sign In to Book Slot'}
          </button>
        </form>
      </div>
    </div>
  );
}
