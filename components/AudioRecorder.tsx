import React, { useState, useRef, useEffect } from 'react';
import { VoiceAnalysis } from '../types';

interface AudioRecorderProps {
    onAnalyze: (blob: Blob, transcript: string) => Promise<void>;
    isAnalyzing: boolean;
    lastResult: VoiceAnalysis | null;
}

export const AudioRecorder: React.FC<AudioRecorderProps> = ({ onAnalyze, isAnalyzing, lastResult }) => {
    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const [transcript, setTranscript] = useState('');
    const [audioUrl, setAudioUrl] = useState<string | null>(null);
    const [volumeLevel, setVolumeLevel] = useState(0);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const animationFrameRef = useRef<number>(0);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const recognitionRef = useRef<any>(null);
    const timerIntervalRef = useRef<number>(0);

    useEffect(() => {
        // Initialize Speech Recognition
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
            recognitionRef.current = new SpeechRecognition();
            recognitionRef.current.continuous = true;
            recognitionRef.current.interimResults = true;
            recognitionRef.current.lang = 'en-US';

            recognitionRef.current.onresult = (event: any) => {
                let interimTranscript = '';
                let finalTranscript = '';

                for (let i = event.resultIndex; i < event.results.length; ++i) {
                    if (event.results[i].isFinal) {
                        finalTranscript += event.results[i][0].transcript;
                    } else {
                        interimTranscript += event.results[i][0].transcript;
                    }
                }
                setTranscript(prev => {
                     // Simple logic to append final results, might need refinement for long sessions
                     if(finalTranscript) return prev + ' ' + finalTranscript;
                     return prev; // Don't replace with interim
                });
                
                // For real-time display of interim, you might want a separate state
                const displayDiv = document.getElementById('live-transcript');
                if (displayDiv) displayDiv.innerText = transcript + ' ' + interimTranscript;
            };
        }

        return () => {
            stopRecording();
        };
    }, []);

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            // Audio Context & Analyser
            const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
            const analyser = audioContext.createAnalyser();
            const source = audioContext.createMediaStreamSource(stream);
            source.connect(analyser);
            analyser.fftSize = 256;
            
            analyserRef.current = analyser;
            audioContextRef.current = audioContext;

            // Media Recorder
            const mediaRecorder = new MediaRecorder(stream);
            mediaRecorderRef.current = mediaRecorder;
            audioChunksRef.current = [];

            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    audioChunksRef.current.push(event.data);
                }
            };

            mediaRecorder.onstop = () => {
                const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
                const url = URL.createObjectURL(audioBlob);
                setAudioUrl(url);
                stream.getTracks().forEach(track => track.stop());
                
                // Trigger analysis immediately
                const currentTranscript = (document.getElementById('live-transcript')?.innerText || transcript).trim();
                onAnalyze(audioBlob, currentTranscript);
            };

            mediaRecorder.start();
            setIsRecording(true);
            setTranscript('');
            setAudioUrl(null);
            
            // Start Timer
            setRecordingTime(0);
            timerIntervalRef.current = window.setInterval(() => {
                setRecordingTime(prev => prev + 1);
            }, 1000);

            // Start Visualizer
            drawVisualizer();

            // Start STT
            if (recognitionRef.current) {
                try {
                    recognitionRef.current.start();
                } catch(e) { console.error("STT Start error", e)}
            }

        } catch (error) {
            console.error("Error accessing microphone:", error);
            alert("Could not access microphone.");
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            
            if (audioContextRef.current) {
                audioContextRef.current.close();
            }
            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
            }
            if (timerIntervalRef.current) {
                clearInterval(timerIntervalRef.current);
            }
            if (recognitionRef.current) {
                recognitionRef.current.stop();
            }
        }
    };

    const drawVisualizer = () => {
        if (!analyserRef.current || !canvasRef.current) return;

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const bufferLength = analyserRef.current.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        const draw = () => {
            if (!isRecording) return;
            
            animationFrameRef.current = requestAnimationFrame(draw);
            analyserRef.current!.getByteTimeDomainData(dataArray);

            // Calculate Volume for indicator
            let sum = 0;
            for(let i=0; i < bufferLength; i++) {
                sum += Math.abs(dataArray[i] - 128);
            }
            const avg = sum / bufferLength;
            setVolumeLevel(Math.min(100, (avg / 30) * 100)); // Normalize roughly

            // Draw Waveform
            ctx.fillStyle = 'rgb(248, 250, 252)'; // slate-50
            // Check dark mode via class on body/html effectively
            if (document.documentElement.classList.contains('dark')) {
                ctx.fillStyle = 'rgb(15, 23, 42)'; // slate-900
            }
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.lineWidth = 2;
            ctx.strokeStyle = 'rgb(79, 70, 229)'; // indigo-600
            ctx.beginPath();

            const sliceWidth = canvas.width * 1.0 / bufferLength;
            let x = 0;

            for (let i = 0; i < bufferLength; i++) {
                const v = dataArray[i] / 128.0;
                const y = v * canvas.height / 2;

                if (i === 0) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y);
                }

                x += sliceWidth;
            }

            ctx.lineTo(canvas.width, canvas.height / 2);
            ctx.stroke();
        };

        draw();
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    return (
        <div className="space-y-6 animate-fade-in-up">
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl p-6 border border-slate-200 dark:border-slate-700">
                <div className="flex flex-col items-center justify-center space-y-6">
                    
                    {/* Visualizer Canvas */}
                    <div className="relative w-full h-40 bg-slate-50 dark:bg-slate-900 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                        <canvas ref={canvasRef} width="600" height="160" className="w-full h-full" />
                        
                        {/* Recording Status Overlay */}
                        <div className="absolute top-4 right-4 flex items-center space-x-2 bg-black/50 backdrop-blur-md px-3 py-1 rounded-full text-white text-sm font-mono">
                            <div className={`w-2 h-2 rounded-full ${isRecording ? 'bg-red-500 animate-pulse' : 'bg-slate-400'}`}></div>
                            <span>{formatTime(recordingTime)}</span>
                        </div>
                        
                        {/* Volume/Quality Indicator */}
                        <div className="absolute bottom-4 left-4 flex items-center space-x-2">
                             <span className="text-xs font-bold text-slate-400 uppercase">Input Level</span>
                             <div className="w-24 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                 <div 
                                    className={`h-full transition-all duration-100 ${volumeLevel > 80 ? 'bg-red-500' : 'bg-green-500'}`} 
                                    style={{ width: `${volumeLevel}%` }}
                                 ></div>
                             </div>
                        </div>
                    </div>

                    {/* Controls */}
                    <div className="flex items-center space-x-6">
                        {!isRecording ? (
                            <button
                                onClick={startRecording}
                                className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 text-white shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
                                title="Start Recording"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                                </svg>
                            </button>
                        ) : (
                            <button
                                onClick={stopRecording}
                                className="w-16 h-16 rounded-full bg-slate-800 dark:bg-slate-600 hover:bg-slate-700 text-white shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
                                title="Stop Recording"
                            >
                                <div className="w-6 h-6 bg-white rounded-sm"></div>
                            </button>
                        )}
                    </div>

                    {isAnalyzing && (
                        <div className="flex items-center space-x-2 text-indigo-600 dark:text-indigo-400 animate-pulse">
                            <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            <span className="font-medium">Processing Audio Signature...</span>
                        </div>
                    )}
                </div>

                {/* Live Transcript Area */}
                <div className="mt-6 border-t border-slate-100 dark:border-slate-700 pt-4">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Live Transcript</p>
                    <div 
                        id="live-transcript" 
                        className="min-h-[60px] max-h-32 overflow-y-auto p-3 bg-slate-50 dark:bg-slate-900/50 rounded-lg text-slate-700 dark:text-slate-300 text-sm font-mono leading-relaxed"
                    >
                        {transcript || (isRecording ? "Listening..." : "Ready to record.")}
                    </div>
                </div>

                {audioUrl && (
                    <div className="mt-4">
                        <audio src={audioUrl} controls className="w-full h-10" />
                    </div>
                )}
            </div>

            {/* Analysis Results Card */}
            {lastResult && (
                <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                    <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-4 text-white">
                        <div className="flex justify-between items-center">
                            <h3 className="text-lg font-bold flex items-center">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" /></svg>
                                Voice Analysis
                            </h3>
                            <span className="text-xs bg-white/20 px-2 py-1 rounded font-bold">{lastResult.confidence} Confidence</span>
                        </div>
                    </div>
                    
                    <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Metrics */}
                        <div className="space-y-4">
                             <div>
                                <span className="text-xs font-bold text-slate-400 uppercase">Emotional State</span>
                                <div className="text-xl font-bold text-slate-800 dark:text-white mt-1">{lastResult.emotionalState}</div>
                             </div>
                             
                             <div>
                                <span className="text-xs font-bold text-slate-400 uppercase mb-1 block">Stress Level</span>
                                <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-3">
                                    <div 
                                        className={`h-3 rounded-full ${parseInt(lastResult.stressLevel) > 50 ? 'bg-red-500' : 'bg-green-500'}`} 
                                        style={{ width: `${lastResult.stressLevel}%` }}
                                    ></div>
                                </div>
                                <span className="text-xs text-right block mt-1 text-slate-500">{lastResult.stressLevel}/100</span>
                             </div>

                             <div>
                                <span className="text-xs font-bold text-slate-400 uppercase mb-1 block">Clarity Score</span>
                                <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-3">
                                    <div 
                                        className="h-3 rounded-full bg-blue-500" 
                                        style={{ width: `${lastResult.clarityScore}%` }}
                                    ></div>
                                </div>
                                <span className="text-xs text-right block mt-1 text-slate-500">{lastResult.clarityScore}/100</span>
                             </div>
                        </div>

                        {/* Symptoms & Summary */}
                        <div className="space-y-4">
                             <div>
                                 <span className="text-xs font-bold text-slate-400 uppercase">Detected Symptoms (Voice/Content)</span>
                                 <div className="flex flex-wrap gap-2 mt-2">
                                     {lastResult.detectedSymptoms.length > 0 ? lastResult.detectedSymptoms.map((s, i) => (
                                         <span key={i} className="px-2 py-1 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-xs font-bold rounded-md border border-red-100 dark:border-red-800">
                                             {s}
                                         </span>
                                     )) : <span className="text-sm text-slate-500">None detected</span>}
                                 </div>
                             </div>
                             
                             <div className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-100 dark:border-slate-700">
                                 <span className="text-xs font-bold text-slate-400 uppercase block mb-1">Clinical Summary</span>
                                 <p className="text-sm text-slate-700 dark:text-slate-300 leading-snug">{lastResult.summary}</p>
                             </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};