import React, { useState, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { UploadSection } from './components/UploadSection';
import { ResultsPanel } from './components/ResultsPanel';
import { LoadingSpinner } from './components/LoadingSpinner';
import { Footer } from './components/Footer';
import { Toast } from './components/Toast';
import { ComparisonSlider } from './components/ComparisonSlider';
import { AudioRecorder } from './components/AudioRecorder';
import { analyzeMedicalImage, analyzeMedicalDocument, analyzeVoice } from './services/geminiService';
import { FullAnalysis, VoiceAnalysis, PatientContext, ResolutionLevel } from './types';

const API_KEY = process.env.API_KEY || '';

type AppMode = 'image' | 'voice';

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>('image');
  const [analysisState, setAnalysisState] = useState<'idle' | 'analyzing' | 'complete' | 'error'>('idle');
  const [progressMessage, setProgressMessage] = useState<string>('');
  
  // Image Analysis State
  const [results, setResults] = useState<FullAnalysis[]>([]);
  const [images, setImages] = useState<Map<string, string>>(new Map()); 
  const [activeTab, setActiveTab] = useState<number>(0); 
  const [compareMode, setCompareMode] = useState<boolean>(false);
  const [currentPatientContext, setCurrentPatientContext] = useState<PatientContext | undefined>(undefined);
  
  // Voice Analysis State
  const [voiceResult, setVoiceResult] = useState<VoiceAnalysis | null>(null);

  // Common UI State
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [toast, setToast] = useState<{message: string, type: 'success' | 'error'} | null>(null);

  // Cancellation
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      setIsDarkMode(true);
    }
  }, []);

  const toggleDarkMode = () => {
    setIsDarkMode(!isDarkMode);
  };

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
  };

  const handleCancelAnalysis = () => {
      if (abortControllerRef.current) {
          abortControllerRef.current.abort();
          setAnalysisState('idle'); // Or 'complete' if we want to keep partials
          showToast("Analysis cancelled.", "error");
      }
  };

  // --- Image & Document Handlers ---
  const handleAnalyzeFiles = async (files: File[], context: PatientContext, resolution: ResolutionLevel) => {
    if (!API_KEY) {
      showToast("API Key is missing. Check configuration.", 'error');
      return;
    }

    images.forEach(url => URL.revokeObjectURL(url));
    const newImageMap = new Map<string, string>();
    // Only map images for display
    files.filter(f => f.type.startsWith('image/')).forEach(f => newImageMap.set(f.name, URL.createObjectURL(f)));
    setImages(newImageMap);
    setCurrentPatientContext(context);

    setAnalysisState('analyzing');
    setProgressMessage('Initializing analysis...');
    setErrorMsg('');
    setResults([]);
    setActiveTab(0);
    setCompareMode(false);
    
    // Create placeholders for results so we can update them partially
    const placeholders: FullAnalysis[] = files.map(f => ({
        id: crypto.randomUUID(),
        fileName: f.name,
        timestamp: Date.now(),
        reasoning: { differentialDiagnosis: [], concerningFeatures: [], clinicalSignificance: "", nextSteps: "", reasoningSteps: [], ruledOut: [] },
        risk: { riskLevel: "UNKNOWN", riskScore: "0", criticalFindings: [], urgency: "", recommendedAction: "", confidence: "0" },
        recommendations: { immediateActions: "", furtherImaging: "", specialistConsultation: "", followUpTimeline: "", patientEducation: "", preventiveMeasures: "", clinicalTrials: [] },
        glossary: [],
        audioSummary: "",
        progression: [],
        biomarkers: [],
        medicationInteractions: [],
        biasAssessment: "",
        resolutionLevel: resolution
    }));
    setResults(placeholders);

    abortControllerRef.current = new AbortController();

    try {
      const promises = files.map((file, index) => {
          const onPartial = (partial: FullAnalysis) => {
              // Update the specific result in the array immutably
              setResults(prev => {
                  const newResults = [...prev];
                  // Use file name to find index if possible or just map by index since map preserves order
                  if (newResults[index]) {
                      newResults[index] = { ...newResults[index], ...partial };
                  }
                  return newResults;
              });
              
              // If we have at least vision data or basic reasoning, switch state to complete to show ResultsPanel
              if (partial.vision || partial.reasoning?.differentialDiagnosis?.length > 0 || partial.documents) {
                   setAnalysisState('complete'); // Show results panel while streaming continues
              }
          };

          if (file.type === 'application/pdf') {
              return analyzeMedicalDocument(file, API_KEY, context, (msg) => {
                  setProgressMessage(`Processing Doc ${file.name}: ${msg.split('...')[0]}`);
              }, onPartial);
          } else {
              // Pass resolution here
              return analyzeMedicalImage(file, API_KEY, context, resolution, (msg) => {
                  setProgressMessage(`Analyzing Scan ${file.name}: ${msg.split('...')[0]}`);
              }, onPartial);
          }
      });

      await Promise.all(promises);
      // Ensure state is complete at end
      setAnalysisState('complete');
      showToast(`Analyzed ${files.length} records successfully`, 'success');
      
    } catch (error: any) {
      console.error(error);
      if (error.name !== 'AbortError') {
          setAnalysisState('error');
          setErrorMsg(error.message || "An unexpected error occurred during analysis.");
          showToast("Analysis failed", 'error');
      }
    }
  };

  // --- Voice Handlers ---
  const handleAnalyzeVoice = async (audioBlob: Blob, transcript: string) => {
      if (!API_KEY) {
          showToast("API Key is missing.", 'error');
          return;
      }
      
      setAnalysisState('analyzing');
      setProgressMessage('Processing voice signature...');
      setErrorMsg('');

      try {
          const result = await analyzeVoice(audioBlob, API_KEY, transcript);
          setVoiceResult(result);
          setAnalysisState('complete');
          showToast("Voice analysis complete", 'success');
      } catch (error: any) {
          console.error(error);
          setAnalysisState('error');
          setErrorMsg(error.message || "Voice analysis failed.");
          showToast("Voice analysis failed", 'error');
      }
  };

  const handleReset = () => {
    setAnalysisState('idle');
    setResults([]);
    setVoiceResult(null);
    images.forEach(url => URL.revokeObjectURL(url));
    setImages(new Map());
    setCurrentPatientContext(undefined);
  };

  return (
    <div className={isDarkMode ? 'dark' : ''}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 transition-colors duration-300">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          
          <Header darkMode={isDarkMode} toggleDarkMode={toggleDarkMode} />
          
          <main className="max-w-7xl mx-auto">
            
            {/* Mode Switcher */}
            <div className="flex justify-center mb-8">
                <div className="bg-white dark:bg-slate-800 p-1.5 rounded-xl shadow-md border border-slate-200 dark:border-slate-700 flex space-x-2">
                    <button 
                        onClick={() => { setMode('image'); handleReset(); }}
                        className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all ${mode === 'image' ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
                    >
                        <span className="flex items-center gap-2">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                            Medical Records
                        </span>
                    </button>
                    <button 
                         onClick={() => { setMode('voice'); handleReset(); }}
                         className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all ${mode === 'voice' ? 'bg-gradient-to-r from-red-600 to-pink-600 text-white shadow' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
                    >
                        <span className="flex items-center gap-2">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
                            Voice Analysis
                        </span>
                    </button>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl overflow-hidden border border-slate-100 dark:border-slate-700 transition-colors duration-300 min-h-[600px] relative">
              
              <div className={`h-2 bg-gradient-to-r ${mode === 'image' ? 'from-blue-500 via-purple-500 to-indigo-500' : 'from-red-500 via-pink-500 to-orange-500'}`}></div>
              
              <div className="p-6 sm:p-10">
                
                {/* --- IMAGE/DOC MODE --- */}
                {mode === 'image' && (
                    <>
                        {analysisState === 'idle' && (
                        <UploadSection onAnalyze={handleAnalyzeFiles} isAnalyzing={false} />
                        )}

                        {analysisState === 'analyzing' && results.every(r => !r.vision) && (
                            <div className="flex flex-col items-center">
                                <LoadingSpinner message={progressMessage} />
                                <button onClick={handleCancelAnalysis} className="mt-4 text-red-500 hover:text-red-700 text-sm font-medium">
                                    Cancel Analysis
                                </button>
                            </div>
                        )}

                        {analysisState === 'complete' && results.length > 0 && (
                            <div className="animate-fade-in">
                                {/* ... (Keeping existing Image Result Logic) ... */}
                                <div className="flex flex-col md:flex-row justify-between items-center mb-8 pb-4 border-b border-slate-100 dark:border-slate-700">
                                    <div className="flex items-center gap-3">
                                        <h2 className="text-2xl font-bold text-slate-800 dark:text-white mb-4 md:mb-0">Analysis Results</h2>
                                        {/* Show simple spinner if streaming is still active implicitly */}
                                        {results.some(r => r.risk?.riskLevel === 'UNKNOWN' || r.recommendations?.immediateActions === "") && (
                                            <span className="flex items-center text-xs font-medium text-blue-600 bg-blue-50 px-2 py-1 rounded-full animate-pulse">
                                                <svg className="animate-spin -ml-1 mr-1 h-3 w-3 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                </svg>
                                                Streaming Insight...
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex space-x-4">
                                        {results.length >= 2 && (
                                            <button onClick={() => setCompareMode(!compareMode)} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${compareMode ? 'bg-purple-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200'}`}>
                                                {compareMode ? 'Exit Comparison' : 'Compare Cases'}
                                            </button>
                                        )}
                                        <button onClick={handleReset} className="flex items-center space-x-2 text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 bg-blue-50 dark:bg-blue-900/20 px-4 py-2 rounded-lg">
                                            <span>New Case</span>
                                        </button>
                                    </div>
                                </div>

                                {results.length > 1 && !compareMode && (
                                    <div className="flex overflow-x-auto gap-2 mb-6 pb-2 scrollbar-hide">
                                        {results.map((res, idx) => (
                                            <button key={res.id} onClick={() => setActiveTab(idx)} className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all ${activeTab === idx ? 'bg-slate-800 dark:bg-white text-white dark:text-slate-900 shadow-md' : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600 hover:bg-slate-50'}`}>
                                                {res.fileName}
                                            </button>
                                        ))}
                                    </div>
                                )}

                                {compareMode && results.length >= 2 && images.get(results[0].fileName) && images.get(results[1].fileName) ? (
                                    <div className="space-y-8">
                                        <div className="bg-slate-100 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
                                            <h3 className="text-center font-bold text-slate-700 dark:text-slate-200 mb-4">Visual Comparison</h3>
                                            <ComparisonSlider beforeImage={images.get(results[0].fileName)!} afterImage={images.get(results[1].fileName)!} beforeLabel={results[0].fileName} afterLabel={results[1].fileName} />
                                        </div>
                                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 relative">
                                            <div className="relative"><ResultsPanel analysis={results[0]} imageUrl={images.get(results[0].fileName)} patientContext={currentPatientContext} /></div>
                                            <div className="hidden lg:block absolute inset-y-0 left-1/2 w-px bg-slate-200 dark:bg-slate-700 transform -translate-x-1/2"></div>
                                            <div className="relative"><ResultsPanel analysis={results[1]} imageUrl={images.get(results[1].fileName)} patientContext={currentPatientContext} /></div>
                                        </div>
                                    </div>
                                ) : (
                                    <ResultsPanel analysis={results[activeTab]} imageUrl={images.get(results[activeTab].fileName)} patientContext={currentPatientContext} />
                                )}
                            </div>
                        )}
                    </>
                )}

                {/* --- VOICE MODE --- */}
                {mode === 'voice' && (
                    <div className="max-w-3xl mx-auto">
                        <div className="text-center mb-8">
                            <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Voice Biomarker Analysis</h2>
                            <p className="text-slate-500 dark:text-slate-400">Record patient voice to detect respiratory symptoms, stress, and cognitive markers.</p>
                        </div>
                        
                        <AudioRecorder 
                            onAnalyze={handleAnalyzeVoice} 
                            isAnalyzing={analysisState === 'analyzing'} 
                            lastResult={voiceResult}
                        />
                    </div>
                )}

                {/* --- ERROR STATE --- */}
                {analysisState === 'error' && (
                  <div className="text-center py-16 animate-fade-in">
                    <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-red-100 dark:bg-red-900/30 mb-6">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-10 h-10 text-red-600 dark:text-red-400">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                      </svg>
                    </div>
                    <h3 className="text-2xl font-bold text-slate-800 dark:text-white mb-3">Analysis Failed</h3>
                    <p className="text-slate-600 dark:text-slate-300 max-w-md mx-auto mb-8 leading-relaxed">{errorMsg}</p>
                    <button 
                      onClick={handleReset}
                      className="px-8 py-3 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors font-semibold shadow-lg"
                    >
                      Try Again
                    </button>
                  </div>
                )}

              </div>
            </div>
          </main>
          
          <Footer />

          {toast && (
            <Toast 
              message={toast.message} 
              type={toast.type} 
              onClose={() => setToast(null)} 
            />
          )}

        </div>
      </div>
    </div>
  );
};

export default App;