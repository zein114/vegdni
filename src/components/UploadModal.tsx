'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import {
  Upload,
  FileAudio,
  FileText,
  Mic,
  MicOff,
  Square,
  X,
  Loader2,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';
import type { ProcessedMeeting } from '@/lib/types';

type Step = 'idle' | 'transcribing' | 'analyzing' | 'done' | 'error';
type InputMode = 'file' | 'text' | 'record';

interface Props {
  projectId: string;
  projectContext?: string;
  onSave: (title: string, transcript: string, result: ProcessedMeeting) => void;
  onClose: () => void;
}

export default function UploadModal({ projectId, projectContext, onSave, onClose }: Props) {
  const [step, setStep] = useState<Step>('idle');
  const [error, setError] = useState('');
  const [transcript, setTranscript] = useState('');
  const [title, setTitle] = useState('');
  const [result, setResult] = useState<ProcessedMeeting | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [inputMode, setInputMode] = useState<InputMode>('file');

  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [micError, setMicError] = useState('');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      mediaRecorderRef.current?.stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const processAudio = useCallback(
    async (audioBlob: Blob, fileName: string) => {
      setStep('transcribing');
      setError('');
      const file = new File([audioBlob], fileName, { type: audioBlob.type || 'audio/webm' });
      const formData = new FormData();
      formData.append('file', file);

      try {
        const res = await fetch('/api/transcribe', { method: 'POST', body: formData });
        if (!res.ok) {
          const body = await res.text();
          let msg = 'Transcription failed';
          try { msg = JSON.parse(body).error ?? msg; } catch { msg = body || msg; }
          throw new Error(msg);
        }
        const { transcript: t } = await res.json();
        setTranscript(t);
        await processTranscript(t);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
        setStep('error');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projectContext]
  );

  const processTranscript = useCallback(
    async (text: string) => {
      setStep('analyzing');
      try {
        const res = await fetch('/api/process', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transcript: text, projectContext }),
        });
        if (!res.ok) {
          const body = await res.text();
          let msg = 'Processing failed';
          try { msg = JSON.parse(body).error ?? msg; } catch { msg = body || msg; }
          throw new Error(msg);
        }
        const data = (await res.json()) as ProcessedMeeting;
        setResult(data);
        setStep('done');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
        setStep('error');
      }
    },
    [projectContext]
  );

  const handleFile = useCallback(
    async (file: File) => {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
      setError('');
      const isAudio = file.type.startsWith('audio/') || /\.(mp3|mp4|wav|m4a|ogg|webm)$/i.test(file.name);
      const isText = file.type.startsWith('text/') || /\.(txt|md)$/i.test(file.name);

      if (isAudio) {
        await processAudio(file, file.name);
      } else if (isText) {
        const text = await file.text();
        setTranscript(text);
        await processTranscript(text);
      } else {
        setError('Unsupported file type. Use audio files (.mp3, .wav, .m4a) or text files (.txt).');
        setStep('error');
      }
    },
    [processAudio, processTranscript]
  );

  // ── Recording ──────────────────────────────────────────────────────────────

  const startRecording = useCallback(async () => {
    setMicError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/ogg';

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const recordingTitle = `Recording ${new Date().toLocaleTimeString()}`;
        setTitle(recordingTitle);
        await processAudio(blob, 'recording.webm');
      };

      recorder.start(250); // collect chunks every 250ms
      setIsRecording(true);
      setRecordingSeconds(0);

      timerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microphone access denied';
      setMicError(
        msg.includes('Permission denied') || msg.includes('NotAllowed')
          ? 'Microphone access denied. Please allow microphone access in your browser.'
          : msg
      );
    }
  }, [processAudio]);

  const stopRecording = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  }, []);

  const formatTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  // ── Helpers ────────────────────────────────────────────────────────────────

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handleTextSubmit = async () => {
    if (!transcript.trim()) return;
    await processTranscript(transcript);
  };

  const save = () => {
    if (!result || !transcript) return;
    onSave(title || 'Meeting', transcript, result);
  };

  // ── Mode tabs ──────────────────────────────────────────────────────────────

  const MODES: { id: InputMode; icon: React.ElementType; label: string }[] = [
    { id: 'file', icon: FileAudio, label: 'File' },
    { id: 'text', icon: FileText, label: 'Transcript' },
    { id: 'record', icon: Mic, label: 'Record' },
  ];

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <h2 className="text-lg font-semibold text-white">Upload Meeting</h2>
          <button
            onClick={() => {
              if (isRecording) stopRecording();
              onClose();
            }}
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {/* ── IDLE state ── */}
          {step === 'idle' && (
            <div className="space-y-4">
              {/* Mode selector */}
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

              {/* File drop zone */}
              {inputMode === 'file' && (
                <div
                  className={`flex cursor-pointer flex-col items-center gap-4 rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
                    isDragging
                      ? 'border-violet-500 bg-violet-500/5'
                      : 'border-zinc-700 hover:border-zinc-600'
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
                    <p className="mt-1 text-sm text-zinc-500">
                      Audio: MP3, WAV, M4A, OGG, WebM · Text: TXT, MD
                    </p>
                  </div>
                  <input
                    ref={fileRef}
                    type="file"
                    className="hidden"
                    accept=".mp3,.mp4,.wav,.m4a,.ogg,.webm,.txt,.md,audio/*"
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
                  />
                </div>
              )}

              {/* Paste transcript */}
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
                    value={transcript}
                    onChange={(e) => setTranscript(e.target.value)}
                  />
                  <button
                    onClick={handleTextSubmit}
                    disabled={!transcript.trim()}
                    className="w-full rounded-lg bg-violet-600 py-2.5 text-sm font-medium text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Analyze Transcript
                  </button>
                </div>
              )}

              {/* Record */}
              {inputMode === 'record' && (
                <div className="flex flex-col items-center gap-6 py-8">
                  {/* Big record button */}
                  <div className="relative">
                    {isRecording && (
                      <span className="absolute inset-0 rounded-full bg-red-500/30 animate-ping" />
                    )}
                    <button
                      onClick={isRecording ? stopRecording : startRecording}
                      className={`relative flex h-24 w-24 items-center justify-center rounded-full transition-all ${
                        isRecording
                          ? 'bg-red-500 hover:bg-red-400 shadow-lg shadow-red-500/40'
                          : 'bg-violet-600 hover:bg-violet-500 shadow-lg shadow-violet-500/30'
                      }`}
                    >
                      {isRecording ? (
                        <Square className="h-8 w-8 text-white" fill="white" />
                      ) : (
                        <Mic className="h-8 w-8 text-white" />
                      )}
                    </button>
                  </div>

                  {/* Timer */}
                  <div className="text-center">
                    {isRecording ? (
                      <>
                        <p className="font-mono text-3xl font-bold text-red-400">
                          {formatTime(recordingSeconds)}
                        </p>
                        <p className="mt-1 text-sm text-zinc-400">Recording… click the button to stop</p>
                      </>
                    ) : (
                      <>
                        <p className="font-mono text-3xl font-bold text-zinc-600">00:00</p>
                        <p className="mt-1 text-sm text-zinc-500">Click the microphone to start recording</p>
                      </>
                    )}
                  </div>

                  {/* Recording indicator dots */}
                  {isRecording && (
                    <div className="flex gap-1.5">
                      {[0, 1, 2, 3, 4].map((i) => (
                        <div
                          key={i}
                          className="h-1.5 w-1.5 rounded-full bg-red-400 animate-bounce"
                          style={{ animationDelay: `${i * 100}ms` }}
                        />
                      ))}
                    </div>
                  )}

                  {/* Mic permission error */}
                  {micError && (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-300">
                      <MicOff className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{micError}</span>
                    </div>
                  )}

                  <p className="text-xs text-zinc-600">
                    Audio is sent to Whisper AI for transcription after you stop recording
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ── PROCESSING states ── */}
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
                    ? 'Whisper AI is converting your audio to text'
                    : 'Gemini AI is extracting tasks, decisions, and insights'}
                </p>
              </div>
              <div className="flex gap-1.5">
                {['Transcribing', 'Summarizing', 'Extracting tasks', 'Building memory'].map((label, i) => (
                  <div
                    key={i}
                    className={`h-1.5 rounded-full transition-all duration-500 ${
                      i <= (step === 'transcribing' ? 0 : 2) ? 'bg-violet-500 w-8' : 'bg-zinc-700 w-4'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* ── ERROR state ── */}
          {step === 'error' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg border border-red-500/20 bg-red-500/10 p-4">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                <div>
                  <p className="font-medium text-red-300">Processing failed</p>
                  <p className="mt-1 text-sm text-red-400">{error}</p>
                  {error.includes('GEMINI_API_KEY') && (
                    <p className="mt-2 text-xs text-zinc-400">
                      Add{' '}
                      <code className="rounded bg-zinc-800 px-1 py-0.5 text-zinc-300">GEMINI_API_KEY</code>{' '}
                      to your{' '}
                      <code className="rounded bg-zinc-800 px-1 py-0.5 text-zinc-300">.env.local</code> file to
                      enable AI features.
                    </p>
                  )}
                </div>
              </div>
              <button
                onClick={() => { setStep('idle'); setError(''); }}
                className="w-full rounded-lg border border-zinc-700 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-800"
              >
                Try Again
              </button>
            </div>
          )}

          {/* ── DONE state ── */}
          {step === 'done' && result && (
            <div className="space-y-4 fade-in">
              <div className="flex items-center gap-2 text-emerald-400">
                <CheckCircle className="h-5 w-5" />
                <span className="font-medium">Analysis complete</span>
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
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">
                    Action Items
                  </p>
                  <ul className="space-y-1.5">
                    {result.tasks.slice(0, 4).map((t, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm">
                        <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full border border-zinc-600" />
                        <span className="text-zinc-300">
                          <span className="font-medium text-white">{t.assignee || 'TBD'}</span>
                          {' → '}
                          {t.description}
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
