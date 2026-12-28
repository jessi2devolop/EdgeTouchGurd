export type UnitMode = 'mm' | 'px';

export type WorkspaceTab = 'simulator' | 'permissions' | 'source' | 'build';

export interface BlockedRegion {
  id: string;
  label: string;
  /** X position in screen pixels (top-left origin) */
  xPx: number;
  /** Y position in screen pixels (top-left origin) */
  yPx: number;
  /** Width in screen pixels */
  widthPx: number;
  /** Height in screen pixels */
  heightPx: number;
  enabled: boolean;
}

export interface DevicePreset {
  id: string;
  name: string;
  resolutionLabel: string;
  widthPx: number;
  heightPx: number;
  xdpi: number;
  ydpi: number;
  statusBarPx: number;
  navBarPx: number;
}

export interface GuardConfig {
  globalEnabled: boolean;
  persistentNotification: boolean;
  unit: UnitMode;
  overlayOpacity: number; // 0.05 to 0.75
  showLabels: boolean;
  deviceId: string;
  regions: BlockedRegion[];
  simulatedOverlayPermission: boolean;
  simulatedAccessibilityPermission: boolean;
}

export interface AndroidFile {
  path: string;
  category: 'Gradle & CI' | 'Manifest' | 'Java Source' | 'XML Resources' | 'Docs';
  language: 'java' | 'xml' | 'gradle' | 'yaml' | 'properties' | 'markdown' | 'text';
  summary: string;
  content: string;
}

export interface TouchEventRecord {
  id: number;
  xPx: number;
  yPx: number;
  blocked: boolean;
  regionLabel?: string;
  timestamp: string;
}
