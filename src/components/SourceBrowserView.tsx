import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, Search } from 'lucide-react';
import { AndroidFile } from '../types';
import { downloadSingleFile } from '../utils/zipExporter';

interface SourceBrowserViewProps {
  files: AndroidFile[];
  onDownloadZip: () => void;
}

const CATEGORY_ORDER: AndroidFile['category'][] = [
  'Java Source',
  'XML Resources',
  'Manifest',
  'Gradle & CI',
  'Docs',
];

export function SourceBrowserView({ files, onDownloadZip }: SourceBrowserViewProps) {
  const [query, setQuery] = useState('');
  const [selectedPath, setSelectedPath] = useState<string>(
    files.find((f) => f.path.endsWith('TouchGuardOverlayService.java'))?.path ??
      files[0]?.path ??
      ''
  );
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return files;
    return files.filter(
      (f) =>
        f.path.toLowerCase().includes(q) ||
        f.summary.toLowerCase().includes(q) ||
        f.content.toLowerCase().includes(q)
    );
  }, [files, query]);

  const activeFile =
    filtered.find((f) => f.path === selectedPath) ??
    files.find((f) => f.path === selectedPath) ??
    filtered[0] ??
    files[0];

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be blocked in restricted contexts.
    }
  };

  const lines = activeFile ? activeFile.content.split('\n') : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#111827]">
            Complete Android 10 Java Source
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            {files.length} files · Java 8 · Android SDK API 29 · Defaults synced automatically
            with your simulator zones.
          </p>
        </div>
        <button
          type="button"
          onClick={onDownloadZip}
          className="inline-flex items-center gap-2 rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] hover:bg-[#F9FAFB] whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download All as ZIP
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[310px_minmax(0,1fr)] items-stretch">
        {/* File Explorer */}
        <aside className="flex flex-col rounded-xl border border-[#E2E6EC] bg-white overflow-hidden">
          <div className="border-b border-[#E2E6EC] p-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7280]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter files or code..."
                className="w-full rounded-lg border border-[#D1D5DB] bg-[#F9FAFB] py-1.5 pl-8 pr-3 text-xs text-[#111827] placeholder:text-[#6B7280] focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="max-h-[620px] flex-1 overflow-y-auto p-2 space-y-4">
            {CATEGORY_ORDER.map((cat) => {
              const items = filtered.filter((f) => f.category === cat);
              if (items.length === 0) return null;
              return (
                <div key={cat}>
                  <div className="px-2 pb-1 text-[11px] font-semibold text-[#6B7280]">
                    {cat}
                  </div>
                  <div className="space-y-0.5">
                    {items.map((file) => {
                      const fileName = file.path.split('/').pop();
                      const active = activeFile?.path === file.path;
                      return (
                        <button
                          key={file.path}
                          type="button"
                          onClick={() => setSelectedPath(file.path)}
                          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                            active
                              ? 'bg-[#EFF6FF] text-[#1D4ED8] font-medium'
                              : 'text-[#374151] hover:bg-[#F3F4F6]'
                          }`}
                        >
                          <FileCode2
                            className={`h-3.5 w-3.5 shrink-0 ${
                              active ? 'text-[#1D4ED8]' : 'text-[#6B7280]'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate font-mono">{fileName}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="px-3 py-8 text-center text-xs text-[#6B7280]">
                No files match &ldquo;{query}&rdquo;.
              </div>
            )}
          </div>
        </aside>

        {/* Code Viewer */}
        <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#E2E6EC] bg-white">
          {activeFile ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6EC] bg-[#F8F9FB] px-4 py-3">
                <div className="min-w-0">
                  <div className="truncate font-mono text-xs font-semibold text-[#111827]">
                    {activeFile.path}
                  </div>
                  <div className="mt-0.5 text-xs text-[#6B7280]">
                    {activeFile.summary}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] whitespace-nowrap"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadSingleFile(activeFile)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    File
                  </button>
                </div>
              </div>

              <div className="max-h-[620px] flex-1 overflow-auto bg-[#0F172A] p-4">
                <pre className="font-mono text-xs leading-6 text-[#E2E8F0]">
                  {lines.map((line, idx) => (
                    <div key={idx} className="flex">
                      <span className="mr-4 inline-block w-8 shrink-0 select-none text-right text-[#64748B] tabular-nums">
                        {idx + 1}
                      </span>
                      <code className="whitespace-pre">{line || ' '}</code>
                    </div>
                  ))}
                </pre>
              </div>
            </>
          ) : null}
        </section>
      </div>
    </div>
  );
}
