'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import {
  Upload, FileAudio, FileText, Mic, MicOff, Square, X,
  Loader2, CheckCircle, AlertCircle, Pencil, Play, Pause,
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

function AudioPlayer({ src }: { src: string }) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) { a.pause(); setPlaying(false); }
    else { a.play(); setPlaying(true); }
  };

  const handleTimeUpdate = () => {
    const a = audioRef.current;
    if (!a) return;
    setCurrentTime(a.currentTime);
    setProgress(a.duration ? (a.currentTime / a.duration) * 100 : 0);
  };

  const handleLoaded = () => setDuration(audioRef.current?.duration ?? 0);
  const handleEnded = () => setPlaying(false);

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const a = audioRef.current;
    if (!a || !a.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    a.currentTime = ((e.clientX - rect.left) / rect.width) * a.duration;
  };

  const fmt = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-900/20">
      <audio ref={audioRef} key={src} src={src} onTimeUpdate={handleTimeUpdate} onLoadedMetadata={handleLoaded} onEnded={handleEnded} className="hidden" />
      <div className="flex items-center gap-3">
        <button onClick={toggle} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white transition-colors hover:bg-blue-700">
          {playing
            ? <Pause className="h-3.5 w-3.5 fill-white" />
            : <Play className="h-3.5 w-3.5 translate-x-px fill-white" />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="relative h-1.5 cursor-pointer overflow-hidden rounded-full bg-blue-200 dark:bg-blue-800" onClick={seek}>
            <div className="absolute inset-y-0 left-0 rounded-full bg-blue-600" style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-blue-500 dark:text-blue-400">
            <span>{fmt(currentTime)}</span>
            <span>{fmt(duration)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function UploadModal({ projectId, projectContext, onSave, onClose }: Props) {
  const [step, setStep] = useState<Step>('idle');
  const [error, setError] = useState('');
  const [editableTranscript, setEditableTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [title, setTitle] = useState('');
  const [result, setResult] = useState<ProcessedMeeting | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [inputMode, setInputMode] = useState<InputMode>('file');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [micError, setMicError] = useState('');
  const [localAudioUrl, setLocalAudioUrl] = useState<string | null>(null);
  const [supabaseAudioUrl, setSupabaseAudioUrl] = useState<string | undefined>(undefined);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeRecordingRef = useRef(false);
  const mimeTypeRef = useRef('audio/webm');
  const localAudioUrlRef = useRef<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { localAudioUrlRef.current = localAudioUrl; }, [localAudioUrl]);
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      activeRecordingRef.current = false;
      mediaRecorderRef.current?.stream?.getTracks().forEach((t) => t.stop());
      if (localAudioUrlRef.current) URL.revokeObjectURL(localAudioUrlRef.current);
    };
  }, []);

  function resetForNewOperation() {
    setError(''); setResult(null); setEditableTranscript(''); setFinalTranscript('');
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

  const callTranscribeAPI = useCallback(async (blob: Blob | File, model = 'base'): Promise<string> => {
    const file = blob instanceof File ? blob : new File([blob], 'audio.webm', { type: blob.type || 'audio/webm' });
    const fd = new FormData();
    fd.append('file', file); fd.append('model', model);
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

  const runAnalysis = useCallback(async (text: string) => {
    setStep('analyzing'); setResult(null);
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
      setResult((await res.json()) as ProcessedMeeting);
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed');
      setStep('error');
    }
  }, [projectContext]);

  const handleFile = useCallback(async (file: File) => {
    resetForNewOperation();
    setTitle(file.name.replace(/\.[^.]+$/, ''));
    const isAudio = file.type.startsWith('audio/') || /\.(mp3|mp4|wav|m4a|ogg|webm)$/i.test(file.name);
    const isText = file.type.startsWith('text/') || /\.(txt|md)$/i.test(file.name);
    if (isAudio) {
      setStep('transcribing');
      try { setEditableTranscript(await callTranscribeAPI(file)); setStep('review'); }
      catch (err) { setError(err instanceof Error ? err.message : 'Transcription failed'); setStep('error'); }
    } else if (isText) {
      const text = (await file.text()).trim();
      if (!text) { setError('The text file is empty.'); setStep('error'); return; }
      setEditableTranscript(text); setStep('review');
    } else {
      setError('Unsupported file type. Use audio files (.mp3, .wav, .m4a) or text files (.txt).');
      setStep('error');
    }
  }, [callTranscribeAPI]);

  const startRecording = useCallback(async () => {
    setMicError('');
    if (localAudioUrlRef.current) URL.revokeObjectURL(localAudioUrlRef.current);
    setLocalAudioUrl(null); setSupabaseAudioUrl(undefined);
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
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const blobUrl = URL.createObjectURL(blob);
        setLocalAudioUrl(blobUrl);
        uploadAudioToStorage(blob).then((url) => setSupabaseAudioUrl(url));
        setStep('transcribing');
        callTranscribeAPI(blob)
          .then((text) => { setEditableTranscript(text); setStep('review'); })
          .catch((err) => { setError(err instanceof Error ? err.message : 'Transcription failed'); setStep('error'); });
      };
      recorder.start(1000);
      activeRecordingRef.current = true;
      setIsRecording(true); setRecordingSeconds(0);
      setTitle(`Recording ${new Date().toLocaleTimeString()}`);
      timerRef.current = setInterval(() => setRecordingSeconds((s) => s + 1), 1000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microphone access denied';
      setMicError(msg.includes('Permission denied') || msg.includes('NotAllowed')
        ? 'Microphone access denied. Please allow microphone access in your browser.' : msg);
    }
  }, [callTranscribeAPI, uploadAudioToStorage]);

  const stopRecording = useCallback(() => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    activeRecordingRef.current = false;
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  }, []);

  const formatTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const handleAnalyze = useCallback(async () => {
    const text = editableTranscript.trim();
    if (!text) return;
    setFinalTranscript(text);
    await runAnalysis(text);
  }, [editableTranscript, runAnalysis]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setIsDragging(false);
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm fade-in">
      <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-(--border) bg-(--surface)">

        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-(--border) px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {step === 'review' ? 'Review & Edit Transcript' : 'Upload Meeting'}
          </h2>
          <button
            onClick={() => { if (isRecording) stopRecording(); onClose(); }}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-(--surface-2) hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6">

          {/* IDLE */}
          {step === 'idle' && (
            <div className="space-y-4">
              <div className="flex gap-2">
                {MODES.map(({ id, icon: Icon, label }) => (
                  <button
                    key={id}
                    onClick={() => { setInputMode(id); setMicError(''); }}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                      inputMode === id
                        ? 'border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400'
                        : 'border-(--border) text-slate-500 hover:border-blue-200 hover:text-slate-700 dark:text-slate-400 dark:hover:border-blue-700'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                ))}
              </div>

              {inputMode === 'file' && (
                <div
                  className={`flex cursor-pointer flex-col items-center gap-4 rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
                    isDragging ? 'border-blue-400 bg-blue-50 dark:bg-blue-900/20' : 'border-(--border) hover:border-blue-300 dark:hover:border-blue-600'
                  }`}
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileRef.current?.click()}
                >
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-900/20">
                    <Upload className="h-6 w-6 text-blue-500" />
                  </div>
                  <div>
                    <p className="font-medium text-slate-700 dark:text-slate-300">Drop your file here or click to browse</p>
                    <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">Audio: MP3, WAV, M4A, OGG, WebM · Text: TXT, MD</p>
                  </div>
                  <input ref={fileRef} type="file" className="hidden" accept=".mp3,.mp4,.wav,.m4a,.ogg,.webm,.txt,.md,audio/*"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }} />
                </div>
              )}

              {inputMode === 'text' && (
                <div className="space-y-3">
                  <input
                    className="w-full rounded-lg border border-(--border) bg-(--surface) px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
                    placeholder="Meeting title (optional)"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  <textarea
                    className="h-48 w-full resize-none rounded-lg border border-(--border) bg-(--surface) px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
                    placeholder="Paste your meeting transcript here…"
                    value={editableTranscript}
                    onChange={(e) => setEditableTranscript(e.target.value)}
                  />
                  <button
                    onClick={() => { if (editableTranscript.trim()) setStep('review'); }}
                    disabled={!editableTranscript.trim()}
                    className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Review Transcript
                  </button>
                </div>
              )}

              {inputMode === 'record' && (
                <div className="space-y-4">
                  <div className="flex flex-col items-center gap-5 rounded-xl border border-(--border) bg-(--surface-2) py-8">
                    {/* Waveform */}
                    <div className="flex h-7 items-end gap-1">
                      {isRecording ? (
                        <>
                          <span className="w-1.5 rounded-full bg-blue-500 wave-bar-1" />
                          <span className="w-1.5 rounded-full bg-blue-400 wave-bar-2" />
                          <span className="w-1.5 rounded-full bg-blue-600 wave-bar-3" />
                          <span className="w-1.5 rounded-full bg-blue-500 wave-bar-4" />
                          <span className="w-1.5 rounded-full bg-blue-400 wave-bar-5" />
                          <span className="w-1.5 rounded-full bg-blue-600 wave-bar-2" />
                          <span className="w-1.5 rounded-full bg-blue-500 wave-bar-1" />
                        </>
                      ) : (
                        Array.from({ length: 7 }).map((_, i) => (
                          <span key={i} className="h-1 w-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                        ))
                      )}
                    </div>

                    {/* Button */}
                    <div className="relative flex items-center justify-center">
                      {isRecording && <span className="absolute h-16 w-16 rounded-full bg-blue-300 dark:bg-blue-700 animate-record-pulse" />}
                      <button
                        onClick={isRecording ? stopRecording : startRecording}
                        className="relative flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 transition-colors hover:bg-blue-700"
                      >
                        {isRecording
                          ? <Square className="h-5 w-5 fill-white text-white" />
                          : <Mic className="h-5 w-5 text-white" />}
                      </button>
                    </div>

                    {/* Timer */}
                    <div className="text-center">
                      <p className={`font-mono text-2xl font-bold tabular-nums tracking-widest ${
                        isRecording ? 'text-blue-600 dark:text-blue-400' : 'text-slate-300 dark:text-slate-600'
                      }`}>
                        {formatTime(recordingSeconds)}
                      </p>
                      <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                        {isRecording ? 'Recording — click to stop' : 'Click the mic to start recording'}
                      </p>
                    </div>
                  </div>

                  {micError && (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-400">
                      <MicOff className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{micError}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* REVIEW */}
          {step === 'review' && (
            <div className="space-y-4">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {localAudioUrl ? 'Listen to your recording and edit the transcript, then click Analyze.' : 'Review and edit the transcript before analyzing.'}
              </p>
              {localAudioUrl && <AudioPlayer src={localAudioUrl} />}
              <input
                className="w-full rounded-lg border border-(--border) bg-(--surface) px-3 py-2 text-sm font-medium text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Meeting title"
              />
              <div>
                <div className="mb-1.5 flex items-center gap-1.5">
                  <Pencil className="h-3 w-3 text-slate-400" />
                  <span className="text-xs font-medium uppercase tracking-wide text-slate-400">Transcript — edit if needed</span>
                </div>
                <textarea
                  className="h-48 w-full resize-none rounded-lg border border-(--border) bg-(--surface) px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
                  placeholder="Transcript is empty — type or paste content manually before analyzing"
                  value={editableTranscript}
                  onChange={(e) => setEditableTranscript(e.target.value)}
                />
              </div>
              <button
                onClick={handleAnalyze}
                disabled={!editableTranscript.trim()}
                className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Analyze Meeting
              </button>
              {localAudioUrl && (
                <button
                  onClick={() => { setStep('idle'); setEditableTranscript(''); }}
                  className="w-full text-xs text-slate-400 transition-colors hover:text-slate-600 dark:hover:text-slate-300"
                >
                  ← Record again
                </button>
              )}
            </div>
          )}

          {/* TRANSCRIBING / ANALYZING */}
          {(step === 'transcribing' || step === 'analyzing') && (
            <div className="flex flex-col items-center gap-4 py-12">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-900/20">
                <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
              </div>
              <div className="text-center">
                <p className="text-lg font-medium text-slate-800 dark:text-slate-200">
                  {step === 'transcribing' ? 'Transcribing audio…' : 'Analyzing meeting…'}
                </p>
                <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">
                  {step === 'transcribing' ? 'Gemini AI is converting your audio to text' : 'Gemini AI is extracting tasks, decisions, and insights'}
                </p>
              </div>
            </div>
          )}

          {/* ERROR */}
          {step === 'error' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500 dark:text-red-400" />
                <div>
                  <p className="font-medium text-red-700 dark:text-red-400">Failed</p>
                  <p className="mt-1 text-sm text-red-500 dark:text-red-500">{error}</p>
                </div>
              </div>
              <button
                onClick={() => { setStep('idle'); setError(''); setResult(null); }}
                className="w-full rounded-lg border border-(--border) py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-(--surface-2) dark:text-slate-300"
              >
                Try Again
              </button>
            </div>
          )}

          {/* DONE */}
          {step === 'done' && result && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <CheckCircle className="h-5 w-5" />
                <span className="font-medium">Analysis complete</span>
                {supabaseAudioUrl && <span className="ml-auto text-xs text-slate-400">Audio saved</span>}
              </div>
              <input
                className="w-full rounded-lg border border-(--border) bg-(--surface) px-3 py-2 text-sm font-medium text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Meeting title"
              />
              <div className="rounded-lg border border-(--border) bg-(--surface-2) p-4 text-sm text-slate-600 dark:text-slate-300">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">Summary</p>
                <p>{result.summary}</p>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center text-sm">
                {[
                  { value: result.tasks.length, label: 'Tasks', color: 'text-blue-600 dark:text-blue-400' },
                  { value: result.decisions.length, label: 'Decisions', color: 'text-emerald-600 dark:text-emerald-400' },
                  { value: result.blockers.length, label: 'Blockers', color: 'text-amber-600 dark:text-amber-400' },
                ].map((s) => (
                  <div key={s.label} className="rounded-lg border border-(--border) bg-(--surface) p-3">
                    <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                    <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">{s.label}</p>
                  </div>
                ))}
              </div>
              {result.tasks.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">Action Items</p>
                  <ul className="space-y-1.5">
                    {result.tasks.slice(0, 4).map((t, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm">
                        <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full border border-slate-300 dark:border-slate-600" />
                        <span className="text-slate-600 dark:text-slate-300">
                          <span className="font-medium text-slate-800 dark:text-slate-200">{t.assignee || 'TBD'}</span>
                          {' → '}{t.description}
                        </span>
                      </li>
                    ))}
                    {result.tasks.length > 4 && (
                      <li className="text-xs text-slate-400">+ {result.tasks.length - 4} more tasks</li>
                    )}
                  </ul>
                </div>
              )}
              <button onClick={save} className="w-full rounded-lg bg-blue-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700">
                Save to Project Memory
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
