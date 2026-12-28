import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { PhoneSimulator } from './components/PhoneSimulator';
import { RegionInspector } from './components/RegionInspector';
import { PermissionsView } from './components/PermissionsView';
import { SourceBrowserView } from './components/SourceBrowserView';
import { BuildApkView } from './components/BuildApkView';
import { generateAndroidProject } from './data/androidProject';
import { BlockedRegion, GuardConfig, WorkspaceTab } from './types';
import { DEFAULT_CONFIG, clampRegion, getDevicePreset } from './utils/units';
import { downloadAndroidProjectZip } from './utils/zipExporter';

const STORAGE_KEY = 'edge_touch_guard_studio_config_v1';

function loadInitialConfig(): GuardConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<GuardConfig>;
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      regions: Array.isArray(parsed.regions) ? parsed.regions : DEFAULT_CONFIG.regions,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export default function App() {
  const [config, setConfig] = useState<GuardConfig>(loadInitialConfig);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('simulator');
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(
    () => loadInitialConfig().regions[0]?.id ?? null
  );
  const [isExporting, setIsExporting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const device = useMemo(() => getDevicePreset(config.deviceId), [config.deviceId]);
  const androidFiles = useMemo(() => generateAndroidProject(config), [config]);

  // Auto-save settings continuously (mirrors Android SharedPreferences behavior).
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors in private browsing.
    }
  }, [config]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const handleUpdateConfig = (partial: Partial<GuardConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...partial };
      if (partial.deviceId && partial.deviceId !== prev.deviceId) {
        const nextDevice = getDevicePreset(partial.deviceId);
        next.regions = next.regions.map((r) => clampRegion(r, nextDevice));
      }
      return next;
    });
  };

  const handleUpdateRegion = (updated: BlockedRegion) => {
    setConfig((prev) => ({
      ...prev,
      regions: prev.regions.map((r) => (r.id === updated.id ? updated : r)),
    }));
  };

  const handleAddRegion = (region: BlockedRegion) => {
    setConfig((prev) => ({
      ...prev,
      regions: [...prev.regions, region],
    }));
  };

  const handleDeleteRegion = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      regions: prev.regions.filter((r) => r.id !== id),
    }));
    setSelectedRegionId((prev) => (prev === id ? null : prev));
  };

  const handleDuplicateRegion = (region: BlockedRegion) => {
    const copy = clampRegion(
      {
        ...region,
        id: `r-${Date.now()}`,
        label: `${region.label} Copy`,
        xPx: region.xPx + 40,
        yPx: region.yPx + 40,
      },
      device
    );
    handleAddRegion(copy);
    setSelectedRegionId(copy.id);
  };

  const handleDownloadZip = async () => {
    setIsExporting(true);
    try {
      await downloadAndroidProjectZip(androidFiles);
      showToast('Downloaded EdgeTouchGuard-Android10-Java.zip with your current zones.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#111827] flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onDownloadZip={handleDownloadZip}
        isExporting={isExporting}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {activeTab === 'simulator' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#111827] sm:text-[28px]">
                  Edge Touch Guard Studio
                </h1>
                <p className="mt-1 max-w-2xl text-sm text-[#4B5563]">
                  Configure and test rectangular touch-blocking zones in millimeters or
                  pixels, then export the complete Android 10 Java project ready for
                  Android Studio or GitHub Actions APK builds.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs text-[#6B7280]">
                <span>Java · Android SDK API 29</span>
                <span aria-hidden="true">·</span>
                <span>Auto-saved</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('build')}
                  className="font-medium text-[#1D4ED8] hover:text-[#1E40AF]"
                >
                  APK build steps
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] items-stretch">
              <PhoneSimulator
                config={config}
                device={device}
                selectedRegionId={selectedRegionId}
                onSelectRegion={setSelectedRegionId}
                onUpdateRegion={handleUpdateRegion}
                onAddRegion={handleAddRegion}
                onToggleGlobal={() =>
                  handleUpdateConfig({ globalEnabled: !config.globalEnabled })
                }
                onStopService={() => {
                  handleUpdateConfig({
                    globalEnabled: false,
                    persistentNotification: false,
                  });
                  showToast('Overlay service and persistent notification stopped.');
                }}
              />

              <RegionInspector
                config={config}
                device={device}
                selectedRegionId={selectedRegionId}
                onUpdateConfig={handleUpdateConfig}
                onSelectRegion={setSelectedRegionId}
                onUpdateRegion={handleUpdateRegion}
                onAddRegion={handleAddRegion}
                onDeleteRegion={handleDeleteRegion}
                onDuplicateRegion={handleDuplicateRegion}
                onOpenPermissionsTab={() => setActiveTab('permissions')}
              />
            </div>
          </div>
        )}

        {activeTab === 'permissions' && <PermissionsView />}

        {activeTab === 'source' && (
          <SourceBrowserView
            files={androidFiles}
            onDownloadZip={handleDownloadZip}
          />
        )}

        {activeTab === 'build' && (
          <BuildApkView
            onDownloadZip={handleDownloadZip}
            fileCount={androidFiles.length}
          />
        )}
      </main>

      <footer className="border-t border-[#E2E6EC] bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-4 text-xs text-[#6B7280] sm:px-6 lg:px-8">
          <span>Edge Touch Guard · Android 10 (API 29) Java Reference Project</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('permissions')}
              className="hover:text-[#111827]"
            >
              Permissions &amp; Limits
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('source')}
              className="hover:text-[#111827]"
            >
              Source Browser
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('build')}
              className="hover:text-[#111827]"
            >
              Build APK
            </button>
          </div>
        </div>
      </footer>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg bg-[#111827] px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 text-[#4ADE80]" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
