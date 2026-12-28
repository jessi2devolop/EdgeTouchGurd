import { Plus, Trash2, Copy } from 'lucide-react';
import { BlockedRegion, DevicePreset, GuardConfig, UnitMode } from '../types';
import {
  clampRegion,
  createEdgePresetRegion,
  DEVICE_PRESETS,
  formatDim,
  mmToPx,
  pxToMm,
} from '../utils/units';

interface RegionInspectorProps {
  config: GuardConfig;
  device: DevicePreset;
  selectedRegionId: string | null;
  onUpdateConfig: (partial: Partial<GuardConfig>) => void;
  onSelectRegion: (id: string | null) => void;
  onUpdateRegion: (region: BlockedRegion) => void;
  onAddRegion: (region: BlockedRegion) => void;
  onDeleteRegion: (id: string) => void;
  onDuplicateRegion: (region: BlockedRegion) => void;
  onOpenPermissionsTab: () => void;
}

export function RegionInspector({
  config,
  device,
  selectedRegionId,
  onUpdateConfig,
  onSelectRegion,
  onUpdateRegion,
  onAddRegion,
  onDeleteRegion,
  onDuplicateRegion,
  onOpenPermissionsTab,
}: RegionInspectorProps) {
  const handleUnitChange = (unit: UnitMode) => {
    onUpdateConfig({ unit });
  };

  const handleNumericEdit = (
    region: BlockedRegion,
    field: 'xPx' | 'yPx' | 'widthPx' | 'heightPx',
    rawValue: string
  ) => {
    const parsed = parseFloat(rawValue);
    if (!Number.isFinite(parsed)) return;

    const isHorizontal = field === 'xPx' || field === 'widthPx';
    const dpi = isHorizontal ? device.xdpi : device.ydpi;
    const pxVal = config.unit === 'mm' ? mmToPx(parsed, dpi) : Math.round(parsed);

    onUpdateRegion(
      clampRegion(
        {
          ...region,
          [field]: pxVal,
        },
        device
      )
    );
  };

  const addPreset = (
    preset: 'left-edge' | 'right-edge' | 'top-notch' | 'bottom-strip' | 'center-box'
  ) => {
    const created = createEdgePresetRegion(preset, device, config.regions.length);
    onAddRegion(created);
    onSelectRegion(created.id);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Global Controls */}
      <section className="rounded-xl border border-[#E2E6EC] bg-white p-5">
        <div className="flex items-center justify-between gap-4 border-b border-[#E2E6EC] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">Guard Controls</h2>
            <p className="mt-0.5 text-xs text-[#6B7280]">
              Settings save automatically to browser storage and Android SharedPreferences.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={config.globalEnabled}
            aria-label="Global touch blocking toggle"
            onClick={() => onUpdateConfig({ globalEnabled: !config.globalEnabled })}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2 ${
              config.globalEnabled ? 'bg-[#1D4ED8]' : 'bg-[#CBD5E1]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                config.globalEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Persistent notification toggle */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-[#111827]">
                Persistent Notification Toggle
              </div>
              <div className="text-xs text-[#6B7280]">
                Keeps a quick Turn On / Turn Off / Stop bar in Android 10 shade
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={config.persistentNotification}
              aria-label="Persistent notification toggle"
              onClick={() =>
                onUpdateConfig({ persistentNotification: !config.persistentNotification })
              }
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2 ${
                config.persistentNotification ? 'bg-[#1D4ED8]' : 'bg-[#CBD5E1]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                  config.persistentNotification ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Unit switch & Device preset */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#374151]">
                Measurement Unit
              </label>
              <div className="flex rounded-lg bg-[#F1F3F6] p-1">
                <button
                  type="button"
                  onClick={() => handleUnitChange('mm')}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    config.unit === 'mm'
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  Millimeters (mm)
                </button>
                <button
                  type="button"
                  onClick={() => handleUnitChange('px')}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    config.unit === 'px'
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  Pixels (px)
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="device-preset-select"
                className="mb-1.5 block text-xs font-medium text-[#374151]"
              >
                Reference Device DPI
              </label>
              <select
                id="device-preset-select"
                value={config.deviceId}
                onChange={(e) => onUpdateConfig({ deviceId: e.target.value })}
                className="w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-2 text-xs font-medium text-[#111827] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              >
                {DEVICE_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name} ({preset.xdpi} dpi)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Overlay tint opacity */}
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label htmlFor="overlay-opacity-range" className="font-medium text-[#374151]">
                Overlay Tint Opacity
              </label>
              <span className="font-mono text-[#6B7280] tabular-nums">
                {Math.round(config.overlayOpacity * 100)}%
              </span>
            </div>
            <input
              id="overlay-opacity-range"
              type="range"
              min={0.05}
              max={0.75}
              step={0.01}
              value={config.overlayOpacity}
              onChange={(e) =>
                onUpdateConfig({ overlayOpacity: parseFloat(e.target.value) })
              }
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-[#E2E6EC] accent-[#1D4ED8]"
            />
          </div>

          {/* Permission simulation row */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E6EC] pt-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[#374151]">
                <input
                  type="checkbox"
                  checked={config.simulatedOverlayPermission}
                  onChange={(e) =>
                    onUpdateConfig({ simulatedOverlayPermission: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-[#CBD5E1] accent-[#1D4ED8]"
                />
                <span>Overlay permission</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2 text-[#374151]">
                <input
                  type="checkbox"
                  checked={config.simulatedAccessibilityPermission}
                  onChange={(e) =>
                    onUpdateConfig({
                      simulatedAccessibilityPermission: e.target.checked,
                    })
                  }
                  className="h-4 w-4 rounded border-[#CBD5E1] accent-[#1D4ED8]"
                />
                <span>Accessibility companion</span>
              </label>
            </div>
            <button
              type="button"
              onClick={onOpenPermissionsTab}
              className="font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap"
            >
              Explain permissions
            </button>
          </div>
        </div>
      </section>

      {/* Blocked Regions Editor */}
      <section className="rounded-xl border border-[#E2E6EC] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">
              Blocked Screen Regions
            </h2>
            <p className="mt-0.5 text-xs text-[#6B7280] font-mono tabular-nums">
              {config.regions.filter((r) => r.enabled).length} of {config.regions.length} active
            </p>
          </div>
          <button
            type="button"
            onClick={() => addPreset('center-box')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F9FAFB] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Zone
          </button>
        </div>

        {/* Quick edge presets */}
        <div className="mt-3 flex flex-wrap gap-1.5 border-b border-[#E2E6EC] pb-4">
          {[
            { id: 'left-edge' as const, label: 'Left Edge' },
            { id: 'right-edge' as const, label: 'Right Edge' },
            { id: 'top-notch' as const, label: 'Top Strip' },
            { id: 'bottom-strip' as const, label: 'Bottom Strip' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => addPreset(p.id)}
              className="rounded-md bg-[#F1F3F6] px-2.5 py-1 text-xs font-medium text-[#374151] transition-colors hover:bg-[#E2E6EC] hover:text-[#111827] whitespace-nowrap"
            >
              + {p.label}
            </button>
          ))}
        </div>

        {/* Region list */}
        <div className="mt-3 divide-y divide-[#E2E6EC]">
          {config.regions.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm font-medium text-[#111827]">No blocked regions yet</p>
              <p className="mt-1 text-xs text-[#6B7280]">
                Drag directly on the simulated phone screen or use a quick edge preset above.
              </p>
            </div>
          ) : (
            config.regions.map((region) => {
              const selected = region.id === selectedRegionId;
              const xVal =
                config.unit === 'mm'
                  ? pxToMm(region.xPx, device.xdpi)
                  : region.xPx;
              const yVal =
                config.unit === 'mm'
                  ? pxToMm(region.yPx, device.ydpi)
                  : region.yPx;
              const wVal =
                config.unit === 'mm'
                  ? pxToMm(region.widthPx, device.xdpi)
                  : region.widthPx;
              const hVal =
                config.unit === 'mm'
                  ? pxToMm(region.heightPx, device.ydpi)
                  : region.heightPx;
              const step = config.unit === 'mm' ? '0.5' : '1';

              return (
                <div
                  key={region.id}
                  onClick={() => onSelectRegion(region.id)}
                  className={`py-3.5 transition-colors ${
                    selected ? 'bg-[#F8FAFF] -mx-5 px-5' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={region.enabled}
                        aria-label={`Enable ${region.label}`}
                        onChange={(e) => {
                          e.stopPropagation();
                          onUpdateRegion({ ...region, enabled: e.target.checked });
                        }}
                        className="h-4 w-4 shrink-0 rounded border-[#CBD5E1] accent-[#1D4ED8]"
                      />
                      <input
                        type="text"
                        value={region.label}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          onUpdateRegion({ ...region, label: e.target.value })
                        }
                        aria-label="Region name"
                        className="min-w-0 flex-1 bg-transparent text-sm font-medium text-[#111827] focus:rounded focus:bg-white focus:px-1.5 focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]"
                      />
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span className="mr-1.5 hidden sm:inline font-mono text-[11px] text-[#6B7280] tabular-nums">
                        {formatDim(region.widthPx, device.xdpi, config.unit, false)} ×{' '}
                        {formatDim(region.heightPx, device.ydpi, config.unit, true)}
                      </span>
                      <button
                        type="button"
                        title="Duplicate region"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDuplicateRegion(region);
                        }}
                        className="rounded p-1.5 text-[#6B7280] hover:bg-[#E5E7EB] hover:text-[#111827]"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        title="Delete region"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteRegion(region.id);
                        }}
                        className="rounded p-1.5 text-[#6B7280] hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Numeric coordinate & size inputs */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mt-2.5 grid grid-cols-4 gap-2 pl-6"
                  >
                    {(
                      [
                        { key: 'xPx', label: `X (${config.unit})`, val: xVal },
                        { key: 'yPx', label: `Y (${config.unit})`, val: yVal },
                        { key: 'widthPx', label: `W (${config.unit})`, val: wVal },
                        { key: 'heightPx', label: `H (${config.unit})`, val: hVal },
                      ] as const
                    ).map((item) => (
                      <label key={item.key} className="block">
                        <span className="block text-[10px] text-[#6B7280]">
                          {item.label}
                        </span>
                        <input
                          type="number"
                          step={step}
                          min={0}
                          value={item.val}
                          onChange={(e) =>
                            handleNumericEdit(region, item.key, e.target.value)
                          }
                          className="mt-0.5 w-full rounded-md border border-[#D1D5DB] bg-white px-2 py-1 font-mono text-xs text-[#111827] tabular-nums focus:border-[#1D4ED8] focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
