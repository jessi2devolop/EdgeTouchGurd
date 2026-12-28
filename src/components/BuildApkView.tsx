import { useState } from 'react';
import { AlertCircle, Check, Copy, Download, FolderOpen, GitBranch, Terminal } from 'lucide-react';

interface BuildApkViewProps {
  onDownloadZip: () => void;
  fileCount: number;
}

function CopySnippet({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API unavailable.
    }
  };

  return (
    <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-[#0F172A] px-3.5 py-2.5">
      <code className="overflow-x-auto font-mono text-xs text-[#E2E8F0] whitespace-nowrap">
        {code}
      </code>
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex shrink-0 items-center gap-1 rounded bg-white/10 px-2 py-1 text-[11px] font-medium text-white hover:bg-white/20"
      >
        {copied ? <Check className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

export function BuildApkView({ onDownloadZip, fileCount }: BuildApkViewProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#111827]">
          Build the Android 10 APK
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[#4B5563]">
          Download the complete {fileCount}-file Android Studio project archive and
          compile a signed debug APK using Android Studio, Gradle CLI, or the included
          GitHub Actions workflow.
        </p>
      </div>

      {/* Transparent environment notice */}
      <div className="flex items-start gap-3 rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] p-5">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" aria-hidden="true" />
        <div className="text-xs leading-relaxed text-[#78350F]">
          <p className="font-semibold text-[#92400E]">
            Important note about uploaded files &amp; APK compilation
          </p>
          <p className="mt-1">
            No existing Android Studio files were present in this workspace when the
            session started, and this browser-based environment does not have Java,
            Gradle, or the Android SDK installed—so it cannot compile a binary{' '}
            <code className="font-mono font-medium">.apk</code> file directly here.
            Instead, this studio provides the full, API-29-compatible Java source project
            plus a ready-to-run GitHub Actions workflow so you can generate{' '}
            <code className="font-mono font-medium">app-debug.apk</code> cleanly in a
            couple of minutes.
          </p>
        </div>
      </div>

      {/* Download primary block */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E6EC] bg-white p-6">
        <div>
          <h2 className="font-display text-base font-semibold text-[#111827]">
            EdgeTouchGuard-Android10-Java.zip
          </h2>
          <p className="mt-1 text-xs text-[#4B5563]">
            Includes compileSdk 29, targetSdk 29, minSdk 23, AndroidX dependencies safe
            for Android 10, all Java classes, XML layouts, your current simulator zones,
            and <code className="font-mono">.github/workflows/build-apk.yml</code>.
          </p>
        </div>
        <button
          type="button"
          onClick={onDownloadZip}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E40AF] whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Download Project ZIP
        </button>
      </div>

      {/* Three build paths */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 items-stretch">
        <section className="flex flex-col rounded-xl border border-[#E2E6EC] bg-white p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#111827]">
            <FolderOpen className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
            <span>01. Android Studio</span>
          </div>
          <ol className="mt-4 flex-1 space-y-2 text-xs leading-relaxed text-[#4B5563] list-decimal pl-4">
            <li>Extract <code className="font-mono">EdgeTouchGuard-Android10-Java.zip</code>.</li>
            <li>Open the <code className="font-mono">EdgeTouchGuard</code> folder in Android Studio.</li>
            <li>Ensure JDK 11 and Android SDK Platform 29 (Android 10) are installed.</li>
            <li>Wait for Gradle sync to finish.</li>
            <li>Click <strong>Build &gt; Build Bundle(s) / APK(s) &gt; Build APK(s)</strong>.</li>
          </ol>
          <p className="mt-4 border-t border-[#E2E6EC] pt-3 font-mono text-[11px] text-[#374151]">
            Output: app/build/outputs/apk/debug/app-debug.apk
          </p>
        </section>

        <section className="flex flex-col rounded-xl border border-[#E2E6EC] bg-white p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#111827]">
            <Terminal className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
            <span>02. Command Line</span>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-[#4B5563]">
            With JDK 11, Gradle 7.5, and Android SDK Platform 29 installed locally, build
            and install directly over ADB:
          </p>
          <CopySnippet code="gradle assembleDebug" />
          <CopySnippet code="adb install -r app/build/outputs/apk/debug/app-debug.apk" />
          <p className="mt-4 flex-1 text-xs leading-relaxed text-[#6B7280]">
            If Android Studio is installed, you can generate a local wrapper anytime using{' '}
            <code className="font-mono">gradle wrapper --gradle-version 7.5</code>.
          </p>
        </section>

        <section className="flex flex-col rounded-xl border border-[#E2E6EC] bg-white p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#111827]">
            <GitBranch className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
            <span>03. GitHub Actions (No Local Setup)</span>
          </div>
          <ol className="mt-4 flex-1 space-y-2 text-xs leading-relaxed text-[#4B5563] list-decimal pl-4">
            <li>Create a new GitHub repository and upload the extracted project folder.</li>
            <li>Open the <strong>Actions</strong> tab on GitHub.</li>
            <li>
              The bundled <code className="font-mono">build-apk.yml</code> workflow runs
              automatically on push (or click <strong>Run workflow</strong>).
            </li>
            <li>Download the <strong>EdgeTouchGuard-debug-apk</strong> artifact zip and install on your Android 10 phone.</li>
          </ol>
          <p className="mt-4 border-t border-[#E2E6EC] pt-3 text-[11px] text-[#6B7280]">
            Uses official Ubuntu runner with JDK 11, Android API 29, and Gradle 7.5.
          </p>
        </section>
      </div>
    </div>
  );
}
