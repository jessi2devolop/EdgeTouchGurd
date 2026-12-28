import { BlockedRegion, DevicePreset, GuardConfig } from '../types';

export const MM_PER_INCH = 25.4;

export const DEVICE_PRESETS: DevicePreset[] = [
  {
    id: 'pixel4',
    name: 'Google Pixel 4',
    resolutionLabel: '1080 × 2280 · 444 dpi',
    widthPx: 1080,
    heightPx: 2280,
    xdpi: 444,
    ydpi: 444,
    statusBarPx: 84,
    navBarPx: 132,
  },
  {
    id: 's10',
    name: 'Samsung Galaxy S10',
    resolutionLabel: '1080 × 2280 · 438 dpi',
    widthPx: 1080,
    heightPx: 2280,
    xdpi: 438,
    ydpi: 438,
    statusBarPx: 96,
    navBarPx: 126,
  },
  {
    id: 'oneplus7t',
    name: 'OnePlus 7T',
    resolutionLabel: '1080 × 2400 · 402 dpi',
    widthPx: 1080,
    heightPx: 2400,
    xdpi: 402,
    ydpi: 402,
    statusBarPx: 88,
    navBarPx: 120,
  },
  {
    id: 'generic720',
    name: 'Budget 720p Device',
    resolutionLabel: '720 × 1560 · 282 dpi',
    widthPx: 720,
    heightPx: 1560,
    xdpi: 282,
    ydpi: 282,
    statusBarPx: 60,
    navBarPx: 96,
  },
];

export function getDevicePreset(deviceId: string): DevicePreset {
  return DEVICE_PRESETS.find((d) => d.id === deviceId) ?? DEVICE_PRESETS[0];
}

/** Matches Android's TypedValue.applyDimension(COMPLEX_UNIT_MM, mm, displayMetrics) */
export function mmToPx(mm: number, dpi: number): number {
  if (!Number.isFinite(mm) || !Number.isFinite(dpi) || dpi <= 0) return 0;
  return Math.round((mm * dpi) / MM_PER_INCH);
}

/** Converts screen pixels to physical millimeters using xdpi/ydpi */
export function pxToMm(px: number, dpi: number): number {
  if (!Number.isFinite(px) || !Number.isFinite(dpi) || dpi <= 0) return 0;
  return Number(((px * MM_PER_INCH) / dpi).toFixed(1));
}

export function clampRegion(region: BlockedRegion, device: DevicePreset): BlockedRegion {
  const minSize = 24;
  const widthPx = Math.max(minSize, Math.min(Math.round(region.widthPx), device.widthPx));
  const heightPx = Math.max(minSize, Math.min(Math.round(region.heightPx), device.heightPx));
  const xPx = Math.max(0, Math.min(Math.round(region.xPx), device.widthPx - widthPx));
  const yPx = Math.max(0, Math.min(Math.round(region.yPx), device.heightPx - heightPx));
  return {
    ...region,
    xPx,
    yPx,
    widthPx,
    heightPx,
  };
}

export function formatDim(
  px: number,
  dpi: number,
  unit: 'mm' | 'px',
  includeUnit = true
): string {
  if (unit === 'mm') {
    const val = pxToMm(px, dpi).toFixed(1);
    return includeUnit ? `${val} mm` : val;
  }
  const rounded = Math.round(px);
  return includeUnit ? `${rounded} px` : `${rounded}`;
}

export function createEdgePresetRegion(
  preset: 'left-edge' | 'right-edge' | 'top-notch' | 'bottom-strip' | 'center-box',
  device: DevicePreset,
  existingCount: number
): BlockedRegion {
  const id = `r-${Date.now()}-${existingCount}`;
  switch (preset) {
    case 'left-edge': {
      const w = mmToPx(4.5, device.xdpi);
      return clampRegion(
        {
          id,
          label: 'Left Curved Edge',
          xPx: 0,
          yPx: device.statusBarPx,
          widthPx: w,
          heightPx: device.heightPx - device.statusBarPx - device.navBarPx,
          enabled: true,
        },
        device
      );
    }
    case 'right-edge': {
      const w = mmToPx(4.5, device.xdpi);
      return clampRegion(
        {
          id,
          label: 'Right Curved Edge',
          xPx: device.widthPx - w,
          yPx: device.statusBarPx,
          widthPx: w,
          heightPx: device.heightPx - device.statusBarPx - device.navBarPx,
          enabled: true,
        },
        device
      );
    }
    case 'top-notch': {
      const h = mmToPx(6.0, device.ydpi);
      return clampRegion(
        {
          id,
          label: 'Top Edge Strip',
          xPx: 0,
          yPx: device.statusBarPx,
          widthPx: device.widthPx,
          heightPx: h,
          enabled: true,
        },
        device
      );
    }
    case 'bottom-strip': {
      const h = mmToPx(6.5, device.ydpi);
      return clampRegion(
        {
          id,
          label: 'Lower Palm Strip',
          xPx: 0,
          yPx: device.heightPx - device.navBarPx - h,
          widthPx: device.widthPx,
          heightPx: h,
          enabled: true,
        },
        device
      );
    }
    case 'center-box':
    default: {
      const w = mmToPx(18, device.xdpi);
      const h = mmToPx(14, device.ydpi);
      return clampRegion(
        {
          id,
          label: `Custom Zone ${existingCount + 1}`,
          xPx: Math.round((device.widthPx - w) / 2),
          yPx: Math.round((device.heightPx - h) / 2),
          widthPx: w,
          heightPx: h,
          enabled: true,
        },
        device
      );
    }
  }
}

export const DEFAULT_CONFIG: GuardConfig = {
  globalEnabled: true,
  persistentNotification: true,
  unit: 'mm',
  overlayOpacity: 0.34,
  showLabels: true,
  deviceId: 'pixel4',
  simulatedOverlayPermission: true,
  simulatedAccessibilityPermission: false,
  regions: [
    {
      id: 'default-left',
      label: 'Left Curved Edge',
      xPx: 0,
      yPx: 220,
      widthPx: 79, // ~4.5 mm on 444 dpi
      heightPx: 1620,
      enabled: true,
    },
    {
      id: 'default-right',
      label: 'Right Curved Edge',
      xPx: 1001,
      yPx: 220,
      widthPx: 79, // ~4.5 mm on 444 dpi
      heightPx: 1620,
      enabled: true,
    },
    {
      id: 'default-corner',
      label: 'Bottom-Right Palm',
      xPx: 760,
      yPx: 1890,
      widthPx: 320,
      heightPx: 258,
      enabled: false,
    },
  ],
};
