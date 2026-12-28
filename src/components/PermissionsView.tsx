import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';

interface CapabilityRow {
  feature: string;
  reliability: 'Supported' | 'Partial' | 'Not supported';
  androidNote: string;
}

const CAPABILITY_MATRIX: CapabilityRow[] = [
  {
    feature: 'Blocking touches inside user-selected rectangles over normal apps',
    reliability: 'Supported',
    androidNote:
      'TYPE_APPLICATION_OVERLAY views without FLAG_NOT_TOUCHABLE reliably absorb MotionEvents inside their bounds while passing touches outside.',
  },
  {
    feature: 'Multiple simultaneous blocked areas',
    reliability: 'Supported',
    androidNote:
      'TouchGuardOverlayService attaches one independent WindowManager view per enabled BlockedRegion.',
  },
  {
    feature: 'Adjustable width, height, X, and Y in pixels (px)',
    reliability: 'Supported',
    androidNote:
      'Mapped directly to WindowManager.LayoutParams x, y, width, and height in real display pixels.',
  },
  {
    feature: 'Adjustable width, height, X, and Y in millimeters (mm)',
    reliability: 'Partial',
    androidNote:
      'Uses DisplayMetrics.xdpi / ydpi (with densityDpi fallback). Some phones ship inaccurate OEM xdpi/ydpi firmware metadata.',
  },
  {
    feature: 'Persistent notification with quick Turn On / Turn Off / Stop',
    reliability: 'Supported',
    androidNote:
      'Implemented via Foreground Service (API 26+ NotificationChannel) and BroadcastReceiver PendingIntents.',
  },
  {
    feature: 'Blocking touches on status bar, notification shade, or lock screen',
    reliability: 'Not supported',
    androidNote:
      'Android 10 system security prevents third-party overlays from covering or intercepting input on the keyguard, status bar, or notification shade.',
  },
  {
    feature: 'Interacting with permission prompts or APK installers while overlays are active',
    reliability: 'Not supported',
    androidNote:
      'Android tapjacking protection (FLAG_WINDOW_IS_OBSCURED) refuses sensitive taps when an overlay is drawn. Pause quickly using the persistent notification.',
  },
  {
    feature: 'Overriding Android 10 back-edge gesture navigation',
    reliability: 'Partial',
    androidNote:
      'System edge gesture detectors may still intercept swipes at the outer bezel unless users switch to 3-button navigation or lower gesture sensitivity.',
  },
  {
    feature: 'Blocking arbitrary dead zones using Accessibility Service alone',
    reliability: 'Not supported',
    androidNote:
      'AccessibilityService cannot reliably create silent rectangular dead zones across all apps on Android 10 without overlay windows.',
  },
  {
    feature: 'Staying alive under aggressive OEM battery savers',
    reliability: 'Partial',
    androidNote:
      'A foreground service reduces kills, but Xiaomi, Huawei, OnePlus, and Samsung firmware can still terminate services if battery optimization is enforced.',
  },
];

export function PermissionsView() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#111827]">
          Android 10 Permissions &amp; API Limits
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[#4B5563]">
          How Edge Touch Guard uses Android&apos;s Overlay and Accessibility permissions,
          why each one is requested, and exactly what Android 10 (API 29) can and cannot
          reliably guarantee.
        </p>
      </div>

      {/* Two permission cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 items-stretch">
        <section className="flex flex-col rounded-xl border border-[#E2E6EC] bg-white p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[#1D4ED8]">
                Required Permission
              </div>
              <h2 className="mt-1 font-display text-lg font-semibold text-[#111827]">
                Display Over Other Apps
              </h2>
              <div className="mt-0.5 font-mono text-xs text-[#6B7280]">
                android.permission.SYSTEM_ALERT_WINDOW
              </div>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#374151]">
            This is the core mechanism that actually blocks accidental touches.
            Each enabled zone is added to Android&apos;s WindowManager as a{' '}
            <code className="rounded bg-[#F1F3F6] px-1 py-0.5 text-xs">
              TYPE_APPLICATION_OVERLAY
            </code>{' '}
            view with an <code className="rounded bg-[#F1F3F6] px-1 py-0.5 text-xs">OnTouchListener</code>{' '}
            returning <code className="rounded bg-[#F1F3F6] px-1 py-0.5 text-xs">true</code>.
            Touches inside the rectangle are consumed; touches outside pass straight
            through to the app underneath.
          </p>

          <div className="mt-5 border-t border-[#E2E6EC] pt-4">
            <h3 className="text-xs font-semibold text-[#111827]">
              Android 10 Activation Steps
            </h3>
            <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#4B5563] list-decimal pl-4">
              <li>Tap &ldquo;Open Overlay Settings&rdquo; inside Edge Touch Guard.</li>
              <li>Locate Edge Touch Guard in the system list.</li>
              <li>Toggle &ldquo;Allow display over other apps&rdquo; ON.</li>
              <li>Return to the app and flip the global Touch Blocking switch ON.</li>
            </ol>
          </div>
        </section>

        <section className="flex flex-col rounded-xl border border-[#E2E6EC] bg-white p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[#4B5563]">
                Optional Companion Service
              </div>
              <h2 className="mt-1 font-display text-lg font-semibold text-[#111827]">
                Accessibility Service
              </h2>
              <div className="mt-0.5 font-mono text-xs text-[#6B7280]">
                android.permission.BIND_ACCESSIBILITY_SERVICE
              </div>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#374151]">
            Edge Touch Guard ships with a minimal, privacy-respecting{' '}
            <code className="rounded bg-[#F1F3F6] px-1 py-0.5 text-xs">
              TouchGuardAccessibilityService
            </code>{' '}
            with <code className="rounded bg-[#F1F3F6] px-1 py-0.5 text-xs">canRetrieveWindowContent=&quot;false&quot;</code>.
            It reads no screen text and does not bypass overlay restrictions. Its only
            role is reacting to configuration/orientation changes so active overlays
            stay aligned with the screen dimensions.
          </p>

          <div className="mt-5 border-t border-[#E2E6EC] pt-4">
            <h3 className="text-xs font-semibold text-[#111827]">
              Why It Cannot Replace Overlay Permission
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#4B5563]">
              Android&apos;s Accessibility API does not let an app silently swallow arbitrary
              touch coordinates across other apps without an overlay window. Granting
              Accessibility is optional and does not grant permission to block the lock
              screen, status bar, or system permission prompts.
            </p>
          </div>
        </section>
      </div>

      {/* Foreground service note */}
      <div className="flex items-start gap-3 rounded-xl border border-[#E2E6EC] bg-white p-5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
        <div className="text-xs leading-relaxed text-[#374151]">
          <strong className="font-semibold text-[#111827]">
            Why a persistent notification is required:
          </strong>{' '}
          Starting with Android 8.0 and enforced strictly on Android 10 (API 29),
          long-running overlay services must run as a Foreground Service with a visible
          notification. Edge Touch Guard turns that requirement into a practical quick
          control with <strong>Turn On / Turn Off / Stop</strong> buttons so you can
          pause immediately when tapping system permission dialogs or installing apps.
        </div>
      </div>

      {/* Honest capability matrix */}
      <section className="overflow-hidden rounded-xl border border-[#E2E6EC] bg-white">
        <div className="border-b border-[#E2E6EC] px-6 py-4">
          <h2 className="font-display text-base font-semibold text-[#111827]">
            Honest Android 10 Capability Matrix
          </h2>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Real behavior of standard, non-root Java Android SDK APIs on Android 10 (API 29).
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E6EC] bg-[#F8F9FB] text-xs font-medium text-[#4B5563]">
                <th className="px-6 py-3">Capability</th>
                <th className="w-36 px-4 py-3">Reliability</th>
                <th className="px-6 py-3">Android 10 Behavior</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC]">
              {CAPABILITY_MATRIX.map((row) => (
                <tr key={row.feature} className="hover:bg-[#F9FAFB]">
                  <td className="px-6 py-3.5 text-xs font-medium text-[#111827] leading-relaxed">
                    {row.feature}
                  </td>
                  <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      {row.reliability === 'Supported' ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                          <span className="text-[#15803D]">Supported</span>
                        </>
                      ) : row.reliability === 'Partial' ? (
                        <>
                          <AlertTriangle className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
                          <span className="text-[#B45309]">Partial</span>
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="h-3.5 w-3.5 text-[#B91C1C]" aria-hidden="true" />
                          <span className="text-[#B91C1C]">Not supported</span>
                        </>
                      )}
                    </span>
                  </td>
                  <td className="px-6 py-3.5 text-xs text-[#4B5563] leading-relaxed">
                    {row.androidNote}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
