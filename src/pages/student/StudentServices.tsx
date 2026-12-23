import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Package,
  Phone,
  Shield,
  Sparkles,
  Wifi,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePortalData } from '../../context/PortalDataContext';

export const StudentServices: React.FC = () => {
  const { user } = useAuth();
  const { mode, deliveries, settings, confirmDeliveryCollected, demoActor } = usePortalData();
  const [copiedSsid, setCopiedSsid] = useState(false);

  const myUid = mode === 'demo' ? demoActor.uid : user?.uid || '';
  const myDeliveries = deliveries.filter((d) => d.residentUid === myUid);

  const handleCopyWifi = async () => {
    if (!settings?.wifiSsid) return;
    try {
      await navigator.clipboard.writeText(settings.wifiSsid);
      setCopiedSsid(true);
      setTimeout(() => setCopiedSsid(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Residence Services</h1>
        <p className="mt-1 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
          Parcel collections, Wi-Fi access, caretaker &amp; security contacts, schedules, and house rules.
        </p>
      </div>

      {/* Parcel & Delivery Notifications */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
        <div className="flex items-center gap-2.5">
          <Package className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
          <h2 className="font-display text-lg font-bold">Parcels &amp; Deliveries</h2>
        </div>

        <div className="mt-4 space-y-3">
          {myDeliveries.length === 0 ? (
            <p className="text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
              No parcels have been logged for your room yet.
            </p>
          ) : (
            myDeliveries.map((del) => (
              <div
                key={del.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-[#0B131F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                    <span>{del.courier}</span>
                    {del.trackingRef && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{del.trackingRef}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        del.status === 'Awaiting Collection'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-[#0D8A6D] dark:text-[#35D6B0]'
                      }`}
                    >
                      {del.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold">{del.description}</p>
                  <p className="mt-0.5 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                    Logged by {del.loggedByName}
                  </p>
                </div>

                {del.status === 'Awaiting Collection' ? (
                  <button
                    type="button"
                    onClick={() => void confirmDeliveryCollected(del.id)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-4 py-2.5 text-xs font-semibold text-white dark:text-[#101B2B] min-h-[42px] whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Confirm Collection
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0D8A6D] dark:text-[#35D6B0]">
                    <CheckCircle2 className="h-4 w-4" />
                    Collected
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Wi-Fi Information */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
          <div className="flex items-center gap-2.5">
            <Wifi className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
            <h2 className="font-display text-lg font-bold">Residence Wi-Fi</h2>
          </div>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#F4F6F8] dark:bg-[#0B131F] px-4 py-3">
              <div>
                <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">Network Name (SSID)</p>
                <p className="font-mono font-semibold">{settings?.wifiSsid || 'Not configured'}</p>
              </div>
              {settings?.wifiSsid && (
                <button
                  type="button"
                  onClick={() => void handleCopyWifi()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-white dark:hover:bg-slate-800"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{copiedSsid ? 'Copied' : 'Copy'}</span>
                </button>
              )}
            </div>
            {settings?.wifiPasswordHint && (
              <p className="text-xs leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
                <strong className="text-[#101B2B] dark:text-[#F4F6F8]">Access Note:</strong> {settings.wifiPasswordHint}
              </p>
            )}
            {settings?.wifiScheduleNote && (
              <p className="text-xs leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
                {settings.wifiScheduleNote}
              </p>
            )}
          </div>
        </section>

        {/* Caretaker & Security Contacts */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
          <div className="flex items-center gap-2.5">
            <Phone className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />
            <h2 className="font-display text-lg font-bold">Caretaker &amp; Security Contacts</h2>
          </div>
          <div className="mt-4 space-y-3">
            <div className="rounded-xl bg-[#F4F6F8] dark:bg-[#0B131F] p-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">Residence Caretaker</p>
                <p className="text-sm font-semibold">{settings?.caretakerName || 'On-duty Caretaker'}</p>
              </div>
              {settings?.caretakerPhone && (
                <a
                  href={`tel:${settings.caretakerPhone}`}
                  className="rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-3.5 py-2 font-mono text-xs font-semibold text-white dark:text-[#101B2B] whitespace-nowrap"
                >
                  {settings.caretakerPhone}
                </a>
              )}
            </div>
            <div className="rounded-xl bg-[#F4F6F8] dark:bg-[#0B131F] p-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">24/7 Gate Security</p>
                <p className="text-sm font-semibold">Main Gate Desk</p>
              </div>
              {settings?.securityPhone && (
                <a
                  href={`tel:${settings.securityPhone}`}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 font-mono text-xs font-semibold whitespace-nowrap"
                >
                  {settings.securityPhone}
                </a>
              )}
            </div>
            <p className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA] flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              <span>Office Hours: {settings?.officeHours || '08:00 – 18:00 EAT'}</span>
            </p>
          </div>
        </section>
      </div>

      {/* Schedules, Facilities, Rules */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
            Schedules
          </h2>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
            {(settings?.schedules || ['No schedules added yet.']).map((s, idx) => (
              <li key={idx} className="border-b border-slate-100 dark:border-slate-800 pb-2 last:border-none last:pb-0">
                {s}
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
            Facilities
          </h2>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
            {(settings?.facilities || ['No facilities listed yet.']).map((f, idx) => (
              <li key={idx} className="border-b border-slate-100 dark:border-slate-800 pb-2 last:border-none last:pb-0">
                {f}
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-6">
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
            Residence Rules
          </h2>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
            {(settings?.rules || ['No rules published yet.']).map((r, idx) => (
              <li key={idx} className="border-b border-slate-100 dark:border-slate-800 pb-2 last:border-none last:pb-0">
                {r}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
};
