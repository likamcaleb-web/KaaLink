import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ShieldCheck,
  Smartphone,
  Wrench,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { resolvePostLoginRoute } from '../lib/kaalinkLogic';

const HERO_IMG = '/src/assets/images/kaalink_hero_residence_1797083817124.jpg';
const LOUNGE_IMG = '/src/assets/images/kaalink_study_lounge_1797083817834.jpg';
const ROOM_IMG = '/src/assets/images/kaalink_room_interior_1797083817477.jpg';

export const WelcomePage: React.FC = () => {
  const { user, effectiveRole, activeMembership, staffAssignments, isPlatformAdmin, accountStatus } =
    useAuth();
  const navigate = useNavigate();
  const [heroErr, setHeroErr] = useState(false);
  const [loungeErr, setLoungeErr] = useState(false);
  const [roomErr, setRoomErr] = useState(false);

  const primaryDestination = user
    ? !user.emailVerified
      ? '/auth?mode=verify'
      : resolvePostLoginRoute({
          effectiveRole,
          membershipStatus: activeMembership?.status,
          accountStatus,
          hasActiveStaff: staffAssignments.some((s) => s.active),
          isPlatformAdmin,
        })
    : '/auth';

  const primaryLabel = user ? 'Open Portal' : 'Sign In';

  return (
    <div className="min-h-screen bg-[#F4F6F8] text-[#101B2B] dark:bg-[#0B131F] dark:text-[#F4F6F8]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-[#F4F6F8]/90 dark:bg-[#0B131F]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8 h-16">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandMark />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5B6B7D] dark:text-[#8B9AAA]">
            <Link to="/register-residence" className="hover:text-[#101B2B] dark:hover:text-[#F4F6F8] transition whitespace-nowrap shrink-0">
              Register Residence
            </Link>
            <a href="#features" className="hover:text-[#101B2B] dark:hover:text-[#F4F6F8] transition whitespace-nowrap shrink-0">
              Residence Life
            </a>
            <Link to="/demo/student" className="hover:text-[#101B2B] dark:hover:text-[#F4F6F8] transition whitespace-nowrap shrink-0">
              Student Demo
            </Link>
            <Link to="/demo/management" className="hover:text-[#101B2B] dark:hover:text-[#F4F6F8] transition whitespace-nowrap shrink-0">
              Manager Demo
            </Link>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => navigate(primaryDestination)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-4 py-2 text-sm font-semibold text-[#F4F6F8] dark:text-[#101B2B] transition hover:opacity-90 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <span>{primaryLabel}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Split */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-14 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between py-2">
              <div>
                <p className="text-xs sm:text-sm font-medium text-[#0D8A6D] dark:text-[#35D6B0]">
                  Multi-Residence Student Accommodation Platform
                </p>
                <h1 className="mt-4 font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight leading-[1.08] text-[#101B2B] dark:text-[#F4F6F8]">
                  Life in your residence, connected.
                </h1>
                <p className="mt-5 max-w-xl text-base sm:text-lg leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
                  KaaLink connects students, hostel owners, residence administrators, and caretakers across
                  universities, colleges, and independent student accommodation providers — combining a
                  mobile-first Student Portal with an operational Management Dashboard.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-2.5">
                  <Link
                    to="/auth"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-4 py-3 text-sm font-semibold text-white dark:text-[#101B2B] transition hover:opacity-90 min-h-[44px] whitespace-nowrap shrink-0"
                  >
                    <span>Student &amp; Staff Sign In</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/register-residence"
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101B2B] px-4 py-3 text-sm font-semibold text-[#101B2B] dark:text-[#F4F6F8] hover:bg-slate-50 dark:hover:bg-slate-800 transition min-h-[44px] whitespace-nowrap shrink-0"
                  >
                    <Building2 className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0]" />
                    <span>Register Residence</span>
                  </Link>
                  <Link
                    to="/demo/student"
                    className="inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-4 py-3 text-sm font-medium text-[#5B6B7D] dark:text-[#8B9AAA] hover:text-[#101B2B] dark:hover:text-[#F4F6F8] transition min-h-[44px] whitespace-nowrap shrink-0"
                  >
                    Student Demo
                  </Link>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-4">
                  <PWAInstallButton />
                  <span className="text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                    Available as an installable mobile web app on Android, iOS, and desktop.
                  </span>
                </div>
              </div>

              <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
                <span className="whitespace-nowrap">Role-enforced Firebase security</span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="whitespace-nowrap">Multi-residence isolation</span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="whitespace-nowrap">Live FixIt &amp; parcel tracking</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#101B2B]">
                {!heroErr ? (
                  <img
                    src={HERO_IMG}
                    alt="KaaLink partner student residence courtyard"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroErr(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#101B2B] to-[#1a2f4a] p-8 text-center">
                    <Building2 className="h-12 w-12 text-[#35D6B0]" />
                    <p className="mt-3 font-display text-lg font-semibold text-[#F4F6F8]">
                      Chiromo Court Residence · Sample Hostel
                    </p>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#101B2B]/85 via-[#101B2B]/20 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4 text-[#F4F6F8]">
                  <div>
                    <p className="text-xs font-medium text-[#35D6B0]">
                      Universities, Colleges &amp; Independent Hostels
                    </p>
                    <p className="mt-1 font-display text-lg font-bold">
                      Verified student residences built around daily campus life
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-Column Capability Strip */}
          <div id="portals" className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                icon: <Smartphone className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />,
                title: 'Mobile-First Student Portal',
                desc: 'Check notices, track parcels, join study threads, and install directly to your home screen.',
              },
              {
                icon: <Building2 className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />,
                title: 'Management Dashboard',
                desc: 'Approve resident onboarding, assign rooms, manage staff roles, and monitor occupancy.',
              },
              {
                icon: <Wrench className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />,
                title: 'FixIt Maintenance',
                desc: 'Photo-backed room tickets moving transparently from Submitted to Resolved with student confirmation.',
              },
              {
                icon: <ShieldCheck className="h-5 w-5 text-[#0D8A6D] dark:text-[#35D6B0]" />,
                title: 'Multi-Residence Isolation',
                desc: 'Strict Firestore security rules isolate every hostel’s residents, notices, and private PII.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-5"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800/80">
                  {item.icon}
                </div>
                <h2 className="mt-4 font-display text-base font-bold text-[#101B2B] dark:text-[#F4F6F8]">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA]">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Residence Showcase Section */}
        <section id="features" className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#0D8A6D] dark:text-[#35D6B0]">
                Two Experiences · One Verified Backend
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#101B2B] dark:text-[#F4F6F8]">
                Designed for residents on the move and caretakers on duty
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-[#0B131F] overflow-hidden flex flex-col">
                <div className="h-60 w-full overflow-hidden bg-slate-200 dark:bg-slate-800">
                  {!roomErr ? (
                    <img
                      src={ROOM_IMG}
                      alt="Clean modern private student studio room"
                      referrerPolicy="no-referrer"
                      onError={() => setRoomErr(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-[#8B9AAA]">
                      Student Studio Room
                    </div>
                  )}
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-display text-xl font-bold text-[#101B2B] dark:text-[#F4F6F8]">
                      For Students: Everything in Your Room &amp; Building
                    </h3>
                    <ul className="mt-4 space-y-2.5 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0] mt-0.5 shrink-0" />
                        <span>Join with a verified hostel invitation code or approval request</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0] mt-0.5 shrink-0" />
                        <span>Log FixIt room issues with photos and confirm resolution</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0] mt-0.5 shrink-0" />
                        <span>Get parcel alerts, Wi-Fi info, caretaker contacts, and community threads</span>
                      </li>
                    </ul>
                  </div>
                  <div className="mt-6">
                    <Link
                      to="/demo/student"
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[#0D8A6D] dark:text-[#35D6B0] hover:underline"
                    >
                      <span>Explore Student Demo</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-[#0B131F] overflow-hidden flex flex-col">
                <div className="h-60 w-full overflow-hidden bg-slate-200 dark:bg-slate-800">
                  {!loungeErr ? (
                    <img
                      src={LOUNGE_IMG}
                      alt="University student residence co-working study lounge"
                      referrerPolicy="no-referrer"
                      onError={() => setLoungeErr(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-[#8B9AAA]">
                      Residence Study Lounge
                    </div>
                  )}
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-display text-xl font-bold text-[#101B2B] dark:text-[#F4F6F8]">
                      For Owners &amp; Caretakers: Calm Operational Control
                    </h3>
                    <ul className="mt-4 space-y-2.5 text-sm text-[#5B6B7D] dark:text-[#8B9AAA]">
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0] mt-0.5 shrink-0" />
                        <span>Review resident join requests, assign rooms, and generate invite codes</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0] mt-0.5 shrink-0" />
                        <span>Triage FixIt tickets with internal caretaker notes and student replies</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-[#0D8A6D] dark:text-[#35D6B0] mt-0.5 shrink-0" />
                        <span>Log incoming parcels, pin official announcements, and inspect reports</span>
                      </li>
                    </ul>
                  </div>
                  <div className="mt-6">
                    <Link
                      to="/demo/management"
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[#0D8A6D] dark:text-[#35D6B0] hover:underline"
                    >
                      <span>Explore Management Demo</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-[#F4F6F8] dark:bg-[#0B131F] py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-xs text-[#5B6B7D] dark:text-[#8B9AAA]">
            <BrandMark size={22} />
            <span aria-hidden="true">·</span>
            <span>Multi-Residence Student Accommodation Platform</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <ThemeToggle />
            <Link to="/auth" className="text-xs font-medium text-[#5B6B7D] dark:text-[#8B9AAA] hover:text-[#101B2B] dark:hover:text-[#F4F6F8]">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
