import React, { useRef, useState } from 'react';
import { Bell, Hand, MousePointer2, RotateCcw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { BlockedRegion, DevicePreset, GuardConfig, TouchEventRecord } from '../types';
import { clampRegion, formatDim, pxToMm } from '../utils/units';

interface PhoneSimulatorProps {
  config: GuardConfig;
  device: DevicePreset;
  selectedRegionId: string | null;
  onSelectRegion: (id: string | null) => void;
  onUpdateRegion: (region: BlockedRegion) => void;
  onAddRegion: (region: BlockedRegion) => void;
  onToggleGlobal: () => void;
  onStopService: () => void;
}

type InteractionMode = 'edit' | 'test';
type DragHandle = 'draw' | 'move' | 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface DragState {
  mode: DragHandle;
  regionId: string | null;
  startX: number;
  startY: number;
  initial: { xPx: number; yPx: number; widthPx: number; heightPx: number };
}

interface RippleItem {
  id: number;
  leftPct: number;
  topPct: number;
  blocked: boolean;
}

export function PhoneSimulator({
  config,
  device,
  selectedRegionId,
  onSelectRegion,
  onUpdateRegion,
  onAddRegion,
  onToggleGlobal,
  onStopService,
}: PhoneSimulatorProps) {
  const screenRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<InteractionMode>('edit');
  const [showShade, setShowShade] = useState(false);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [draftRect, setDraftRect] = useState<{
    xPx: number;
    yPx: number;
    widthPx: number;
    heightPx: number;
  } | null>(null);

  const [blockedCount, setBlockedCount] = useState(0);
  const [passedCount, setPassedCount] = useState(0);
  const [appTapCounter, setAppTapCounter] = useState(0);
  const [ripples, setRipples] = useState<RippleItem[]>([]);
  const [recentEvents, setRecentEvents] = useState<TouchEventRecord[]>([]);

  const isGuardActivelyBlocking =
    config.globalEnabled && config.simulatedOverlayPermission;
  const enabledCount = config.regions.filter((r) => r.enabled).length;

  const clientToDeviceCoords = (clientX: number, clientY: number) => {
    const el = screenRef.current;
    if (!el) return { xPx: 0, yPx: 0 };
    const rect = el.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return {
      xPx: Math.round(nx * device.widthPx),
      yPx: Math.round(ny * device.heightPx),
    };
  };

  const recordTouch = (xPx: number, yPx: number) => {
    // Android overlays cannot intercept touches inside the status bar region.
    const inStatusBar = yPx < device.statusBarPx;
    const hitRegion =
      isGuardActivelyBlocking && !inStatusBar
        ? [...config.regions]
            .reverse()
            .find(
              (r) =>
                r.enabled &&
                xPx >= r.xPx &&
                xPx <= r.xPx + r.widthPx &&
                yPx >= r.yPx &&
                yPx <= r.yPx + r.heightPx
            )
        : undefined;

    const blocked = Boolean(hitRegion);
    const id = Date.now() + Math.floor(Math.random() * 1000);

    if (blocked) {
      setBlockedCount((c) => c + 1);
    } else {
      setPassedCount((c) => c + 1);
    }

    const leftPct = (xPx / device.widthPx) * 100;
    const topPct = (yPx / device.heightPx) * 100;
    setRipples((prev) => [...prev.slice(-7), { id, leftPct, topPct, blocked }]);
    setTimeout(() => {
      setRipples((prev) => prev.filter((item) => item.id !== id));
    }, 450);

    const timeStr = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    setRecentEvents((prev) => [
      {
        id,
        xPx,
        yPx,
        blocked,
        regionLabel: hitRegion?.label ?? (inStatusBar ? 'Status bar (OS protected)' : undefined),
        timestamp: timeStr,
      },
      ...prev.slice(0, 4),
    ]);

    return blocked;
  };

  const handleScreenPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (showShade) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const pt = clientToDeviceCoords(e.clientX, e.clientY);

    if (mode === 'test') {
      recordTouch(pt.xPx, pt.yPx);
      return;
    }

    // Edit mode: starting a drag on empty screen draws a new rectangle.
    if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.drawSurface) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    onSelectRegion(null);
    setDragState({
      mode: 'draw',
      regionId: null,
      startX: pt.xPx,
      startY: pt.yPx,
      initial: { xPx: pt.xPx, yPx: pt.yPx, widthPx: 0, heightPx: 0 },
    });
    setDraftRect({ xPx: pt.xPx, yPx: pt.yPx, widthPx: 0, heightPx: 0 });
  };

  const startRegionDrag = (
    e: React.PointerEvent,
    region: BlockedRegion,
    handle: DragHandle
  ) => {
    if (mode !== 'edit' || showShade) return;
    e.stopPropagation();
    const pt = clientToDeviceCoords(e.clientX, e.clientY);
    onSelectRegion(region.id);
    screenRef.current?.setPointerCapture(e.pointerId);
    setDragState({
      mode: handle,
      regionId: region.id,
      startX: pt.xPx,
      startY: pt.yPx,
      initial: {
        xPx: region.xPx,
        yPx: region.yPx,
        widthPx: region.widthPx,
        heightPx: region.heightPx,
      },
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState) return;
    const pt = clientToDeviceCoords(e.clientX, e.clientY);
    const dx = pt.xPx - dragState.startX;
    const dy = pt.yPx - dragState.startY;
    const minSize = 36;

    if (dragState.mode === 'draw') {
      const xPx = Math.min(dragState.startX, pt.xPx);
      const yPx = Math.min(dragState.startY, pt.yPx);
      const widthPx = Math.abs(pt.xPx - dragState.startX);
      const heightPx = Math.abs(pt.yPx - dragState.startY);
      setDraftRect({ xPx, yPx, widthPx, heightPx });
      return;
    }

    const region = config.regions.find((r) => r.id === dragState.regionId);
    if (!region) return;

    let { xPx, yPx, widthPx, heightPx } = dragState.initial;

    if (dragState.mode === 'move') {
      xPx += dx;
      yPx += dy;
    } else {
      if (dragState.mode.includes('w')) {
        const nextX = Math.max(0, Math.min(xPx + dx, xPx + widthPx - minSize));
        widthPx += xPx - nextX;
        xPx = nextX;
      }
      if (dragState.mode.includes('e')) {
        widthPx = Math.max(minSize, Math.min(widthPx + dx, device.widthPx - xPx));
      }
      if (dragState.mode.includes('n')) {
        const nextY = Math.max(0, Math.min(yPx + dy, yPx + heightPx - minSize));
        heightPx += yPx - nextY;
        yPx = nextY;
      }
      if (dragState.mode.includes('s')) {
        heightPx = Math.max(minSize, Math.min(heightPx + dy, device.heightPx - yPx));
      }
    }

    onUpdateRegion(clampRegion({ ...region, xPx, yPx, widthPx, heightPx }, device));
  };

  const handlePointerUp = () => {
    if (!dragState) return;
    if (dragState.mode === 'draw' && draftRect) {
      if (draftRect.widthPx >= 28 && draftRect.heightPx >= 28) {
        const created = clampRegion(
          {
            id: `r-${Date.now()}`,
            label: `Custom Zone ${config.regions.length + 1}`,
            xPx: draftRect.xPx,
            yPx: draftRect.yPx,
            widthPx: draftRect.widthPx,
            heightPx: draftRect.heightPx,
            enabled: true,
          },
          device
        );
        onAddRegion(created);
        onSelectRegion(created.id);
      }
      setDraftRect(null);
    }
    setDragState(null);
  };

  const handleAppButtonClick = (e: React.MouseEvent, offsetX?: number, offsetY?: number) => {
    if (mode !== 'test') return;
    const x = offsetX ?? clientToDeviceCoords(e.clientX, e.clientY).xPx;
    const y = offsetY ?? clientToDeviceCoords(e.clientX, e.clientY).yPx;
    const hitBlocked =
      isGuardActivelyBlocking &&
      y >= device.statusBarPx &&
      config.regions.some(
        (r) =>
          r.enabled &&
          x >= r.xPx &&
          x <= r.xPx + r.widthPx &&
          y >= r.yPx &&
          y <= r.yPx + r.heightPx
      );
    if (!hitBlocked) {
      setAppTapCounter((c) => c + 1);
    }
  };

  const totalWidthMm = pxToMm(device.widthPx, device.xdpi);
  const totalHeightMm = pxToMm(device.heightPx, device.ydpi);
  const horizontalTicks =
    config.unit === 'mm'
      ? Array.from({ length: Math.floor(totalWidthMm / 10) + 1 }, (_, i) => ({
          label: `${i * 10}`,
          pct: ((i * 10) / totalWidthMm) * 100,
        }))
      : [0, 270, 540, 810, device.widthPx]
          .filter((v, idx, arr) => v <= device.widthPx && arr.indexOf(v) === idx)
          .map((v) => ({ label: `${v}`, pct: (v / device.widthPx) * 100 }));

  const verticalTicks =
    config.unit === 'mm'
      ? Array.from({ length: Math.floor(totalHeightMm / 20) + 1 }, (_, i) => ({
          label: `${i * 20}`,
          pct: ((i * 20) / totalHeightMm) * 100,
        }))
      : [0, 500, 1000, 1500, 2000, device.heightPx]
          .filter((v, idx, arr) => v <= device.heightPx && arr.indexOf(v) === idx)
          .map((v) => ({ label: `${v}`, pct: (v / device.heightPx) * 100 }));

  const aspectRatio = device.widthPx / device.heightPx;

  return (
    <div className="flex flex-col rounded-xl border border-[#E2E6EC] bg-white p-5 sm:p-6">
      {/* Simulator toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6EC] pb-4">
        <div className="flex items-center gap-1 rounded-lg bg-[#F1F3F6] p-1">
          <button
            type="button"
            onClick={() => setMode('edit')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'edit'
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-[#4B5563] hover:text-[#111827]'
            }`}
          >
            <MousePointer2 className="h-3.5 w-3.5" aria-hidden="true" />
            Edit Zones
          </button>
          <button
            type="button"
            onClick={() => setMode('test')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'test'
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-[#4B5563] hover:text-[#111827]'
            }`}
          >
            <Hand className="h-3.5 w-3.5" aria-hidden="true" />
            Test Touches
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowShade((s) => !s)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showShade
                ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                : 'border-[#E2E6EC] bg-white text-[#374151] hover:bg-[#F9FAFB]'
            }`}
          >
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            {showShade ? 'Hide Notification' : 'Preview Notification'}
          </button>
        </div>
      </div>

      {/* Status caption (zero pills, plain unboxed text with separators) */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4B5563]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#111827]">
            {isGuardActivelyBlocking ? (
              <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
            )}
            {isGuardActivelyBlocking
              ? `Blocking active · ${enabledCount} zone${enabledCount === 1 ? '' : 's'}`
              : !config.simulatedOverlayPermission
              ? 'Paused · Overlay permission missing'
              : 'Paused · Global toggle OFF'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {device.widthPx}×{device.heightPx} px
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {totalWidthMm.toFixed(1)}×{totalHeightMm.toFixed(1)} mm
          </span>
        </div>
        <span className="text-[#6B7280]">
          {mode === 'edit'
            ? 'Drag on screen to draw a zone or resize handles'
            : 'Click screen to test blocked vs pass-through touch'}
        </span>
      </div>

      {/* Phone canvas + physical rulers */}
      <div className="mt-5 flex flex-1 flex-col items-center justify-center rounded-lg bg-[#F6F7F9] px-4 py-6 sm:px-8">
        <div className="relative pl-9 pt-6">
          {/* Top horizontal ruler */}
          <div className="absolute left-9 right-0 top-0 h-5 select-none">
            {horizontalTicks.map((t) => (
              <div
                key={`x-${t.label}`}
                style={{ left: `${t.pct}%` }}
                className="absolute bottom-0 flex -translate-x-1/2 flex-col items-center"
              >
                <span className="font-mono text-[10px] leading-none text-[#6B7280] tabular-nums">
                  {t.label}
                </span>
                <span className="mt-0.5 h-1.5 w-px bg-[#CBD5E1]" />
              </div>
            ))}
          </div>

          {/* Left vertical ruler */}
          <div className="absolute bottom-0 left-0 top-6 w-8 select-none">
            {verticalTicks.map((t) => (
              <div
                key={`y-${t.label}`}
                style={{ top: `${t.pct}%` }}
                className="absolute right-0 flex -translate-y-1/2 items-center gap-1"
              >
                <span className="font-mono text-[10px] leading-none text-[#6B7280] tabular-nums">
                  {t.label}
                </span>
                <span className="h-px w-1.5 bg-[#CBD5E1]" />
              </div>
            ))}
          </div>

          {/* Android 10 device bezel */}
          <div
            className="relative rounded-[28px] border-[6px] border-[#1F2937] bg-[#111827] p-1 shadow-lg"
            style={{
              width: 'min(300px, 72vw)',
              aspectRatio: `${aspectRatio}`,
            }}
          >
            {/* Inner screen viewport */}
            <div
              ref={screenRef}
              onPointerDown={handleScreenPointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              data-draw-surface="true"
              className={`relative h-full w-full overflow-hidden rounded-[21px] bg-[#F8FAFC] select-none touch-none ${
                mode === 'edit' ? 'cursor-crosshair' : 'cursor-pointer'
              }`}
            >
              {/* Simulated Android 10 Status Bar (OS protected) */}
              <div
                data-draw-surface="true"
                style={{ height: `${(device.statusBarPx / device.heightPx) * 100}%` }}
                className="pointer-events-none flex items-center justify-between bg-[#E2E8F0]/90 px-4 text-[10px] font-medium text-[#1E293B]"
              >
                <span className="font-mono tabular-nums">10:04</span>
                <span className="text-[9px] text-[#475569]">Android 10 · Status Bar</span>
                <span className="font-mono tabular-nums">84%</span>
              </div>

              {/* Simulated app content underneath overlays */}
              <div
                data-draw-surface="true"
                className="flex h-full flex-col gap-2.5 px-3.5 pt-3 pb-16 pointer-events-none"
              >
                <div className="rounded-lg bg-white p-3 border border-[#E2E8F0]">
                  <div className="text-[11px] font-semibold text-[#1E293B]">
                    Sample App Underlay
                  </div>
                  <div className="mt-0.5 text-[10px] leading-snug text-[#64748B]">
                    Touches outside blocked zones reach these controls normally.
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-[#334155] tabular-nums">
                      App taps: {appTapCounter}
                    </span>
                    <button
                      type="button"
                      onClick={handleAppButtonClick}
                      className={`pointer-events-auto rounded bg-[#0F172A] px-2.5 py-1 text-[10px] font-medium text-white ${
                        mode === 'test' ? 'cursor-pointer' : 'pointer-events-none opacity-80'
                      }`}
                    >
                      Tap Target
                    </button>
                  </div>
                </div>

                {/* Edge targets simulating scrollable rows / edge buttons */}
                <div className="grid grid-cols-2 gap-2">
                  {['Left Action', 'Right Action', 'List Row A', 'List Row B'].map((lbl) => (
                    <div
                      key={lbl}
                      className="rounded-md border border-[#E2E8F0] bg-white px-2 py-2.5 text-[10px] text-[#475569]"
                    >
                      {lbl}
                    </div>
                  ))}
                </div>

                <div className="mt-1 space-y-1.5">
                  <div className="h-2.5 w-3/4 rounded bg-[#E2E8F0]" />
                  <div className="h-2.5 w-5/6 rounded bg-[#E2E8F0]" />
                  <div className="h-2.5 w-2/3 rounded bg-[#E2E8F0]" />
                  <div className="h-2.5 w-4/5 rounded bg-[#E2E8F0]" />
                </div>

                <div className="mt-auto rounded-lg border border-dashed border-[#CBD5E1] bg-white/80 p-2 text-center text-[10px] text-[#64748B]">
                  Side &amp; palm contact test zone
                </div>
              </div>

              {/* Android 10 Gesture / Nav bar */}
              <div
                style={{ height: `${(device.navBarPx / device.heightPx) * 100}%` }}
                className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center bg-[#F1F5F9]/90"
              >
                <div className="h-1 w-20 rounded-full bg-[#64748B]/70" />
              </div>

              {/* Render blocked overlay regions */}
              {config.regions.map((region) => {
                const isSelected = region.id === selectedRegionId;
                const leftPct = (region.xPx / device.widthPx) * 100;
                const topPct = (region.yPx / device.heightPx) * 100;
                const widthPct = (region.widthPx / device.widthPx) * 100;
                const heightPct = (region.heightPx / device.heightPx) * 100;

                const isVisuallyBlocking = isGuardActivelyBlocking && region.enabled;

                // In test mode, disabled zones fade away so users see only active blocking overlays.
                if (mode === 'test' && !isVisuallyBlocking) return null;

                const borderColor = !region.enabled
                  ? 'border-[#6B7280]/60'
                  : isSelected && mode === 'edit'
                  ? 'border-[#1D4ED8]'
                  : 'border-[#B45309]';

                const hatchClass = !region.enabled
                  ? 'guard-hatch-disabled'
                  : isSelected && mode === 'edit'
                  ? 'guard-hatch-selected'
                  : 'guard-hatch';

                return (
                  <div
                    key={region.id}
                    onPointerDown={(e) => startRegionDrag(e, region, 'move')}
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      width: `${widthPct}%`,
                      height: `${heightPct}%`,
                      opacity: Math.max(0.28, Math.min(1, config.overlayOpacity + 0.45)),
                    }}
                    className={`absolute border-[1.5px] ${borderColor} ${hatchClass} ${
                      mode === 'edit'
                        ? 'cursor-move pointer-events-auto'
                        : 'pointer-events-none'
                    } ${isSelected && mode === 'edit' ? 'z-20' : 'z-10'}`}
                  >
                    {config.showLabels && widthPct > 18 && heightPct > 7 && (
                      <div className="pointer-events-none m-1 inline-block max-w-[calc(100%-8px)] truncate rounded bg-[#111827]/85 px-1.5 py-0.5 font-mono text-[9px] font-medium text-white tabular-nums">
                        {formatDim(region.widthPx, device.xdpi, config.unit, false)}×
                        {formatDim(region.heightPx, device.ydpi, config.unit, true)}
                      </div>
                    )}

                    {/* Resize handles in Edit mode for selected region */}
                    {mode === 'edit' && isSelected && (
                      <>
                        {(
                          [
                            ['nw', '-left-1.5 -top-1.5 cursor-nwse-resize'],
                            ['ne', '-right-1.5 -top-1.5 cursor-nesw-resize'],
                            ['sw', '-left-1.5 -bottom-1.5 cursor-nesw-resize'],
                            ['se', '-right-1.5 -bottom-1.5 cursor-nwse-resize'],
                            ['n', 'left-1/2 -top-1.5 -translate-x-1/2 cursor-ns-resize'],
                            ['s', 'left-1/2 -bottom-1.5 -translate-x-1/2 cursor-ns-resize'],
                            ['w', '-left-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize'],
                            ['e', '-right-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize'],
                          ] as [DragHandle, string][]
                        ).map(([handle, posClass]) => (
                          <div
                            key={handle}
                            onPointerDown={(e) => startRegionDrag(e, region, handle)}
                            className={`absolute h-3 w-3 rounded-sm border border-[#1D4ED8] bg-white shadow-xs ${posClass}`}
                          />
                        ))}
                      </>
                    )}
                  </div>
                );
              })}

              {/* Draft rectangle while drawing */}
              {draftRect && draftRect.widthPx > 4 && draftRect.heightPx > 4 && (
                <div
                  style={{
                    left: `${(draftRect.xPx / device.widthPx) * 100}%`,
                    top: `${(draftRect.yPx / device.heightPx) * 100}%`,
                    width: `${(draftRect.widthPx / device.widthPx) * 100}%`,
                    height: `${(draftRect.heightPx / device.heightPx) * 100}%`,
                  }}
                  className="pointer-events-none absolute z-30 border-2 border-dashed border-[#1D4ED8] bg-[#1D4ED8]/15"
                >
                  <span className="absolute -top-5 left-0 rounded bg-[#1D4ED8] px-1.5 py-0.5 font-mono text-[9px] text-white whitespace-nowrap tabular-nums">
                    {formatDim(draftRect.widthPx, device.xdpi, config.unit, false)}×
                    {formatDim(draftRect.heightPx, device.ydpi, config.unit, true)}
                  </span>
                </div>
              )}

              {/* Touch test ripples */}
              {ripples.map((rp) => (
                <div
                  key={rp.id}
                  style={{ left: `${rp.leftPct}%`, top: `${rp.topPct}%` }}
                  className={`touch-ripple pointer-events-none absolute z-40 h-7 w-7 rounded-full border-2 ${
                    rp.blocked
                      ? 'border-[#DC2626] bg-[#DC2626]/20'
                      : 'border-[#15803D] bg-[#15803D]/20'
                  }`}
                />
              ))}

              {/* Android 10 Persistent Notification Shade Preview */}
              {showShade && (
                <div className="absolute inset-0 z-50 flex flex-col bg-[#0F172A]/85 p-3 backdrop-blur-xs">
                  <div className="flex items-center justify-between text-[10px] text-slate-300">
                    <span>Android 10 Shade</span>
                    <button
                      type="button"
                      onClick={() => setShowShade(false)}
                      className="rounded px-1.5 py-0.5 text-white hover:bg-white/10"
                    >
                      Close
                    </button>
                  </div>

                  {config.persistentNotification && config.simulatedOverlayPermission ? (
                    <div className="mt-3 rounded-xl bg-white p-3 text-left shadow-md">
                      <div className="text-[10px] font-medium text-[#4B5563]">
                        Edge Touch Guard · Ongoing
                      </div>
                      <div className="mt-1 text-xs font-semibold text-[#111827]">
                        {config.globalEnabled
                          ? 'Edge Touch Guard is ON'
                          : 'Edge Touch Guard is paused'}
                      </div>
                      <div className="mt-0.5 text-[11px] leading-snug text-[#4B5563]">
                        {config.globalEnabled
                          ? `${enabledCount} blocked area(s) active. Tap Turn Off to pause for system dialogs.`
                          : 'Overlays are hidden. Tap Turn On to resume protection.'}
                      </div>
                      <div className="mt-2.5 flex items-center gap-4 border-t border-[#E5E7EB] pt-2 text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={onToggleGlobal}
                          className="text-[#1D4ED8] hover:text-[#1E40AF]"
                        >
                          {config.globalEnabled ? 'Turn Off' : 'Turn On'}
                        </button>
                        <button
                          type="button"
                          onClick={onStopService}
                          className="text-[#4B5563] hover:text-[#111827]"
                        >
                          Stop
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 rounded-xl border border-white/15 bg-white/10 p-3 text-[11px] leading-relaxed text-slate-200">
                      {!config.simulatedOverlayPermission
                        ? 'Notification service stopped because overlay permission is missing.'
                        : 'Persistent notification toggle is turned OFF.'}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Live touch test readout strip */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E6EC] pt-3.5 text-xs">
        <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-[#374151]">
          <span>
            Blocked: <strong className="text-[#B45309]">{blockedCount}</strong>
          </span>
          <span>
            Passed through: <strong className="text-[#15803D]">{passedCount}</strong>
          </span>
          {recentEvents[0] && (
            <span className="text-[#6B7280]">
              Last: {recentEvents[0].blocked ? 'BLOCKED' : 'PASSED'} at{' '}
              {config.unit === 'mm'
                ? `${pxToMm(recentEvents[0].xPx, device.xdpi)}×${pxToMm(
                    recentEvents[0].yPx,
                    device.ydpi
                  )} mm`
                : `${recentEvents[0].xPx}, ${recentEvents[0].yPx} px`}
              {recentEvents[0].regionLabel ? ` · ${recentEvents[0].regionLabel}` : ''}
            </span>
          )}
        </div>
        {(blockedCount > 0 || passedCount > 0) && (
          <button
            type="button"
            onClick={() => {
              setBlockedCount(0);
              setPassedCount(0);
              setAppTapCounter(0);
              setRecentEvents([]);
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#4B5563] hover:text-[#111827]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset counters
          </button>
        )}
      </div>
    </div>
  );
}
