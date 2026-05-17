'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import {
  Upload, FileAudio, FileText, Mic, MicOff, Square, X,
  Loader2, CheckCircle, AlertCircle, Radio, Pencil,
} from 'lucide-react';
import type { ProcessedMeeting } from '@/lib/types';

type Step = 'idle' | 'review' | 'transcribing' | 'analyzing' | 'done' | 'error';
type InputMode = 'file' | 'text' | 'record';

interface Props {
  projectId: string;
  projectContext?: string;
  onSave: (title: string, transcript: string, result: ProcessedMeeting, audioUrl?: string) => void;
  onClose: () => void;
}

export default function UploadModal({ projectId, projectContext, onSave, onClose }: Props) {
  const [step, setStep] = useState<Step>('idle');
  const [error, setError] = useState('');
  const [editableTranscript, setEditableTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');   // committed at save time
  const [title, setTitle] = useState('');
  const [result, setResult] = useState<ProcessedMeeting | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [inputMode, setInputMode] = useState<InputMode>('file');

  // Recording
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [micError, setMicError] = useState('');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [isChunkTranscribing, setIsChunkTranscribing] = useState(false);

  // Audio playback
  const [localAudioUrl, setLocalAudioUrl] = useState<string | null>(null);
  const [supabaseAudioUrl, setSupabaseAudioUrl] = useState<string | undefined>(undefined);

  // Refs (don't cause re-renders, safe to read inside async callbacks)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chunkIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isChunkTranscribingRef = useRef(false);
  const activeRecordingRef = useRef(false);
  const mimeTypeRef = useRef('audio/webm');
  const localAudioUrlRef = useRef<string | null>(null);   // mirrors localAudioUrl for cleanup
  const liveTranscriptRef = useRef('');                   // mirrors liveTranscript for onstop callback
  const fileRef = useRef<HTMLInputElement>(null);

  // Keep refs in sync
  useEffect(() => { localAudioUrlRef.current = localAudioUrl; }, [localAudioUrl]);
  useEffect(() => { liveTranscriptRef.current = liveTranscript; }, [liveTranscript]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (chunkIntervalRef.current) clearInterval(chunkIntervalRef.current);
      activeRecordingRef.current = false;
      mediaRecorderRef.current?.stream?.getTracks().forEach((t) => t.stop());
      if (localAudioUrlRef.current) URL.revokeObjectURL(localAudioUrlRef.current);
    };
  }, []);

  // ── helpers ────────────────────────────────────────────────────────────────

  function resetForNewOperation() {
    setError('');
    setResult(null);
    setEditableTranscript('');
    setFinalTranscript('');
    setLiveTranscript('');
  }

  const uploadAudioToStorage = useCallback(async (blob: Blob): Promise<string | undefined> => {
    try {
      const fd = new FormData();
      fd.append('file', new File([blob], `recording-${Date.now()}.webm`, { type: blob.type }));
      fd.append('projectId', projectId);
      const res = await fetch('/api/upload-audio', { method: 'POST', body: fd });
      if (!res.ok) return undefined;
      const { url } = await res.json();
      return url as string | undefined;
    } catch { return undefined; }
  }, [projectId]);

  // Calls /api/transcribe, returns trimmed text or throws
  const callTranscribeAPI = useCallback(async (blob: Blob | File, model = 'base'): Promise<string> => {
    const file = blob instanceof File ? blob : new File([blob], 'audio.webm', { type: blob.type || 'audio/webm' });
    const fd = new FormData();
    fd.append('file', file);
    fd.append('model', model);
    const res = await fetch('/api/transcribe', { method: 'POST', body: fd });
    if (!res.ok) {
      const body = await res.text();
      let msg = 'Transcription failed';
      try { msg = JSON.parse(body).error ?? msg; } catch { msg = body || msg; }
      throw new Error(msg);
    }
    const { transcript: t } = await res.json();
    const text = (t as string ?? '').trim();
    if (!text) throw new Error("Couldn't transcribe anything from this audio. The file may be silent, too short, or corrupted.");
    return text;
  }, []);

  // ── Live chunk transcription (fires every 10s while recording) ──────────────
  // Re-transcribes ALL accumulated audio from the start each tick (partial WebM
  // is not a valid audio file without the initial header, so we can't send only
  // new chunks). Uses model=tiny for speed.
  const runChunkTranscription = useCallback(async () => {
    if (isChunkTranscribingRef.current || chunksRef.current.length === 0) return;
    isChunkTranscribingRef.current = true;
    setIsChunkTranscribing(true);
    try {
      const blob = new Blob(chunksRef.current, { type: mimeTypeRef.current });
      const text = await callTranscribeAPI(blob, 'tiny');
      setLiveTranscript(text);
      liveTranscriptRef.current = text;
    } catch {
      // silent during live recording — don't interrupt the session
    } finally {
      isChunkTranscribingRef.current = false;
      setIsChunkTranscribing(false);
    }
  }, [callTranscribeAPI]);

  // ── AI analysis ───────────────────────────────────────────────────────────

  const runAnalysis = useCallback(async (text: string) => {
    setStep('analyzing');
    setResult(null);
    try {
      const res = await fetch('/api/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: text, projectContext }),
      });
      if (!res.ok) {
        const body = await res.text();
        let msg = 'Analysis failed';
        try { msg = JSON.parse(body).error ?? msg; } catch { msg = body || msg; }
        throw new Error(msg);
      }
      const data = (await res.json()) as ProcessedMeeting;
      setResult(data);
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed');
      setStep('error');
    }
  }, [projectContext]);

  // ── File upload ───────────────────────────────────────────────────────────

  const handleFile = useCallback(async (file: File) => {
    resetForNewOperation();
    setTitle(file.name.replace(/\.[^.]+$/, ''));

    const isAudio = file.type.startsWith('audio/') || /\.(mp3|mp4|wav|m4a|ogg|webm)$/i.test(file.name);
    const isText = file.type.startsWith('text/') || /\.(txt|md)$/i.test(file.name);

    if (isAudio) {
      setStep('transcribing');
      try {
        const text = await callTranscribeAPI(file);
        setEditableTranscript(text);
        setStep('review');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Transcription failed');
        setStep('error');
      }
    } else if (isText) {
      const text = (await file.text()).trim();
      if (!text) { setError('The text file is empty.'); setStep('error'); return; }
      setEditableTranscript(text);
      setStep('review');
    } else {
      setError('Unsupported file type. Use audio files (.mp3, .wav, .m4a) or text files (.txt).');
      setStep('error');
    }
  }, [callTranscribeAPI]);

  // ── Recording ─────────────────────────────────────────────────────────────

  const startRecording = useCallback(async () => {
    setMicError('');
    setLiveTranscript('');
    setIsChunkTranscribing(false);
    isChunkTranscribingRef.current = false;
    // Revoke any old local audio URL
    if (localAudioUrlRef.current) { URL.revokeObjectURL(localAudioUrlRef.current); }
    setLocalAudioUrl(null);
    setSupabaseAudioUrl(undefined);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/ogg';
      mimeTypeRef.current = mimeType;

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        activeRecordingRef.current = false;

        if (chunkIntervalRef.current) { clearInterval(chunkIntervalRef.current); chunkIntervalRef.current = null; }

        const blob = new Blob(chunksRef.current, { type: mimeType });

        // Create a fresh local blob URL — always THIS recording
        const blobUrl = URL.createObjectURL(blob);
        setLocalAudioUrl(blobUrl);

        // Upload to Supabase in background
        uploadAudioToStorage(blob).then((url) => setSupabaseAudioUrl(url));

        // Go straight to review — use whatever the live chunks captured.
        // No blocking full re-transcription here (that's what caused infinite spinner).
        // The user can read/edit the transcript and click "Analyze" when ready.
        setEditableTranscript(liveTranscriptRef.current);
        setStep('review');
      };

      recorder.start(1000); // 1s chunks
      activeRecordingRef.current = true;

      setIsRecording(true);
      setRecordingSeconds(0);
      setTitle(`Recording ${new Date().toLocaleTimeString()}`);

      timerRef.current = setInterval(() => setRecordingSeconds((s) => s + 1), 1000);

      // First live update at 5s (Whisper is local — fast enough), then every 10s
      const scheduleChunkTranscription = () => {
        setTimeout(() => {
          if (!activeRecordingRef.current) return;
          runChunkTranscription();
          chunkIntervalRef.current = setInterval(() => {
            if (activeRecordingRef.current) runChunkTranscription();
          }, 10000);
        }, 5000);
      };
      scheduleChunkTranscription();

    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microphone access denied';
      setMicError(
        msg.includes('Permission denied') || msg.includes('NotAllowed')
          ? 'Microphone access denied. Please allow microphone access in your browser.'
          : msg
      );
    }
  }, [callTranscribeAPI, runChunkTranscription, uploadAudioToStorage]);

  const stopRecording = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (chunkIntervalRef.current) { clearInterval(chunkIntervalRef.current); chunkIntervalRef.current = null; }
    activeRecordingRef.current = false;
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  }, []);

  const formatTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  // ── Review step submit ────────────────────────────────────────────────────

  const handleAnalyze = useCallback(async () => {
    const text = editableTranscript.trim();
    if (!text) return;
    setFinalTranscript(text);
    await runAnalysis(text);
  }, [editableTranscript, runAnalysis]);

  // ── Drag-and-drop ─────────────────────────────────────────────────────────

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const save = () => {
    if (!result || !finalTranscript) return;
    onSave(title || 'Meeting', finalTranscript, result, supabaseAudioUrl);
  };

  const MODES: { id: InputMode; icon: React.ElementType; label: string }[] = [
    { id: 'file', icon: FileAudio, label: 'File' },
    { id: 'text', icon: FileText, label: 'Transcript' },
    { id: 'record', icon: Mic, label: 'Record' },
  ];

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl">

        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-800 px-6 py-4">
          <h2 className="text-lg font-semibold text-white">
            {step === 'review' ? 'Review & Edit Transcript' : 'Upload Meeting'}
          </h2>
          <button
            onClick={() => { if (isRecording) stopRecording(); onClose(); }}
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6">

          {/* ── IDLE ── */}
          {step === 'idle' && (
            <div className="space-y-4">
              {/* Mode tabs */}
              <div className="flex gap-2">
                {MODES.map(({ id, icon: Icon, label }) => (
                  <button
                    key={id}
                    onClick={() => { setInputMode(id); setMicError(''); }}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                      inputMode === id
                        ? 'border-violet-600 bg-violet-600/10 text-violet-400'
                        : 'border-zinc-700 text-zinc-400 hover:border-zinc-600 hover:text-zinc-300'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                ))}
              </div>

              {/* ── File tab ── */}
              {inputMode === 'file' && (
                <div
                  className={`flex cursor-pointer flex-col items-center gap-4 rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
                    isDragging ? 'border-violet-500 bg-violet-500/5' : 'border-zinc-700 hover:border-zinc-600'
                  }`}
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileRef.current?.click()}
                >
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-800">
                    <Upload className="h-6 w-6 text-zinc-400" />
                  </div>
                  <div>
                    <p className="font-medium text-zinc-200">Drop your file here or click to browse</p>
                    <p className="mt-1 text-sm text-zinc-500">Audio: MP3, WAV, M4A, OGG, WebM · Text: TXT, MD</p>
                  </div>
                  <input
                    ref={fileRef} type="file" className="hidden"
                    accept=".mp3,.mp4,.wav,.m4a,.ogg,.webm,.txt,.md,audio/*"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }}
                  />
                </div>
              )}

              {/* ── Text tab ── */}
              {inputMode === 'text' && (
                <div className="space-y-3">
                  <input
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
                    placeholder="Meeting title (optional)"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  <textarea
                    className="h-48 w-full resize-none rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
                    placeholder="Paste your meeting transcript here…"
                    value={editableTranscript}
                    onChange={(e) => setEditableTranscript(e.target.value)}
                  />
                  <button
                    onClick={() => { if (editableTranscript.trim()) setStep('review'); }}
                    disabled={!editableTranscript.trim()}
                    className="w-full rounded-lg bg-violet-600 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Review Transcript
                  </button>
                </div>
              )}

              {/* ── Record tab ── */}
              {inputMode === 'record' && (
                <div className="space-y-4">
                  <div className="flex flex-col items-center gap-4 py-4">
                    <div className="relative">
                      {isRecording && <span className="absolute inset-0 rounded-full bg-red-500/30 animate-ping" />}
                      <button
                        onClick={isRecording ? stopRecording : startRecording}
                        className={`relative flex h-20 w-20 items-center justify-center rounded-full transition-all ${
                          isRecording
                            ? 'bg-red-500 hover:bg-red-400 shadow-lg shadow-red-500/40'
                            : 'bg-violet-600 hover:bg-violet-500 shadow-lg shadow-violet-500/30'
                        }`}
                      >
                        {isRecording
                          ? <Square className="h-7 w-7 text-white" fill="white" />
                          : <Mic className="h-7 w-7 text-white" />}
                      </button>
                    </div>

                    <div className="text-center">
                      {isRecording ? (
                        <div className="flex items-center gap-2">
                          <Radio className="h-3.5 w-3.5 animate-pulse text-red-400" />
                          <p className="font-mono text-2xl font-bold text-red-400">{formatTime(recordingSeconds)}</p>
                        </div>
                      ) : (
                        <p className="font-mono text-2xl font-bold text-zinc-600">00:00</p>
                      )}
                      <p className="mt-1 text-xs text-zinc-500">
                        {isRecording ? 'Click stop when done' : 'Click the microphone to start recording'}
                      </p>
                    </div>
                  </div>

                  {/* Live transcript box — updates every ~15s via Gemini */}
                  <div className="min-h-[100px] max-h-[160px] overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-950 p-4">
                    <div className="mb-2 flex items-center gap-1.5">
                      <span className="text-xs font-medium uppercase tracking-wide text-zinc-500">Live Transcript</span>
                      {isChunkTranscribing && <Loader2 className="h-3 w-3 animate-spin text-violet-400" />}
                      {isRecording && !isChunkTranscribing && (
                        <span className="h-1.5 w-1.5 rounded-full bg-red-400 animate-pulse" />
                      )}
                    </div>
                    <p className="text-sm leading-relaxed text-zinc-300">
                      {liveTranscript || (
                        <span className="italic text-zinc-600">
                          {isRecording
                            ? recordingSeconds < 8
                              ? 'Recording… first transcript update in a few seconds'
                              : 'Updating transcript…'
                            : 'Transcript will appear here while you record'}
                        </span>
                      )}
                    </p>
                  </div>

                  {micError && (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-300">
                      <MicOff className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{micError}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── REVIEW — listen, edit, then analyze ── */}
          {step === 'review' && (
            <div className="space-y-4">
              <p className="text-sm text-zinc-400">
                {localAudioUrl
                  ? 'Listen to your recording and edit the transcript, then click Analyze.'
                  : 'Review and edit the transcript before analyzing.'}
              </p>

              {/* Audio player — key on URL so React always remounts with this recording */}
              {localAudioUrl && (
                <div className="rounded-xl border border-zinc-700 bg-zinc-950 p-3">
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">Playback</p>
                  <audio key={localAudioUrl} controls className="w-full" src={localAudioUrl} />
                </div>
              )}

              <input
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm font-medium text-white focus:border-violet-500 focus:outline-none"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Meeting title"
              />

              <div>
                <div className="mb-1.5 flex items-center gap-1.5">
                  <Pencil className="h-3 w-3 text-zinc-500" />
                  <span className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                    Transcript — edit if needed
                  </span>
                </div>
                <textarea
                  className="h-48 w-full resize-none rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-violet-500 focus:outline-none"
                  placeholder="Transcript is empty — type or paste content manually before analyzing"
                  value={editableTranscript}
                  onChange={(e) => setEditableTranscript(e.target.value)}
                />
              </div>

              <button
                onClick={handleAnalyze}
                disabled={!editableTranscript.trim()}
                className="w-full rounded-lg bg-violet-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Analyze Meeting
              </button>

              {localAudioUrl && (
                <button
                  onClick={() => {
                    setStep('idle');
                    setLiveTranscript('');
                    setEditableTranscript('');
                  }}
                  className="w-full text-xs text-zinc-600 transition-colors hover:text-zinc-400"
                >
                  ← Record again
                </button>
              )}
            </div>
          )}

          {/* ── TRANSCRIBING / ANALYZING ── */}
          {(step === 'transcribing' || step === 'analyzing') && (
            <div className="flex flex-col items-center gap-4 py-12">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-violet-600/10">
                <Loader2 className="h-8 w-8 animate-spin text-violet-400" />
              </div>
              <div className="text-center">
                <p className="text-lg font-medium text-white">
                  {step === 'transcribing' ? 'Transcribing audio…' : 'Analyzing meeting…'}
                </p>
                <p className="mt-1 text-sm text-zinc-400">
                  {step === 'transcribing'
                    ? 'Gemini AI is converting your audio to text'
                    : 'Gemini AI is extracting tasks, decisions, and insights'}
                </p>
              </div>
            </div>
          )}

          {/* ── ERROR ── */}
          {step === 'error' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg border border-red-500/20 bg-red-500/10 p-4">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                <div>
                  <p className="font-medium text-red-300">Failed</p>
                  <p className="mt-1 text-sm text-red-400">{error}</p>
                </div>
              </div>
              <button
                onClick={() => { setStep('idle'); setError(''); setResult(null); }}
                className="w-full rounded-lg border border-zinc-700 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-800"
              >
                Try Again
              </button>
            </div>
          )}

          {/* ── DONE ── */}
          {step === 'done' && result && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-400">
                <CheckCircle className="h-5 w-5" />
                <span className="font-medium">Analysis complete</span>
                {supabaseAudioUrl && <span className="ml-auto text-xs text-zinc-500">Audio saved</span>}
              </div>

              <input
                className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm font-medium text-white focus:border-violet-500 focus:outline-none"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Meeting title"
              />

              <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-4 text-sm text-zinc-300">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">Summary</p>
                <p>{result.summary}</p>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center text-sm">
                <div className="rounded-lg bg-zinc-800 p-3">
                  <p className="text-2xl font-bold text-violet-400">{result.tasks.length}</p>
                  <p className="mt-1 text-xs text-zinc-400">Tasks</p>
                </div>
                <div className="rounded-lg bg-zinc-800 p-3">
                  <p className="text-2xl font-bold text-emerald-400">{result.decisions.length}</p>
                  <p className="mt-1 text-xs text-zinc-400">Decisions</p>
                </div>
                <div className="rounded-lg bg-zinc-800 p-3">
                  <p className="text-2xl font-bold text-amber-400">{result.blockers.length}</p>
                  <p className="mt-1 text-xs text-zinc-400">Blockers</p>
                </div>
              </div>

              {result.tasks.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">Action Items</p>
                  <ul className="space-y-1.5">
                    {result.tasks.slice(0, 4).map((t, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm">
                        <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full border border-zinc-600" />
                        <span className="text-zinc-300">
                          <span className="font-medium text-white">{t.assignee || 'TBD'}</span>
                          {' → '}{t.description}
                        </span>
                      </li>
                    ))}
                    {result.tasks.length > 4 && (
                      <li className="text-xs text-zinc-500">+ {result.tasks.length - 4} more tasks</li>
                    )}
                  </ul>
                </div>
              )}

              <button
                onClick={save}
                className="w-full rounded-lg bg-violet-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-violet-500"
              >
                Save to Project Memory
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
