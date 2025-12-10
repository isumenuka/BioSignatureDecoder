import React, { useRef, useState } from 'react';
import { PatientContext, ResolutionLevel } from '../types';

interface UploadSectionProps {
  onAnalyze: (files: File[], context: PatientContext, resolution: ResolutionLevel) => void;
  isAnalyzing: boolean;
}

export const UploadSection: React.FC<UploadSectionProps> = ({ onAnalyze, isAnalyzing }) => {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [resolution, setResolution] = useState<ResolutionLevel>('medium');
  
  // Patient Context State
  const [showContext, setShowContext] = useState(false);
  const [patientContext, setPatientContext] = useState<PatientContext>({
    age: '',
    gender: '',
    history: '',
    medications: ''
  });

  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(Array.from(e.target.files));
    }
  };

  const handleFiles = (files: File[]) => {
    // Allow images and PDFs
    const validFiles = files.filter(file => file.type.startsWith('image/') || file.type === 'application/pdf');
    if (validFiles.length !== files.length) {
      alert("Some files were rejected. Please upload valid image files (JPEG, PNG) or PDF documents.");
    }
    if (validFiles.length > 0) {
      setSelectedFiles(prev => [...prev, ...validFiles]);
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const onButtonClick = () => {
    inputRef.current?.click();
  };

  const onAnalyzeClick = () => {
      onAnalyze(selectedFiles, patientContext, resolution);
  };

  const handleContextChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const { name, value } = e.target;
      setPatientContext(prev => ({ ...prev, [name]: value }));
  };

  const getResolutionDesc = (res: ResolutionLevel) => {
      switch(res) {
          case 'low': return 'Fast Thinking • Triage Mode';
          case 'medium': return 'Standard Reasoning • Routine Checkup';
          case 'high': return 'Deep Thinking (16k) • Critical Care';
      }
  };

  return (
    <div className="max-w-4xl mx-auto mb-10 animate-fade-in-up">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Upload Area */}
          <div className="lg:col-span-2">
            <div 
                className={`relative h-full min-h-[350px] border-2 border-dashed rounded-2xl p-8 text-center transition-all duration-300 ease-in-out flex flex-col justify-center items-center ${
                dragActive 
                    ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 scale-[1.01] shadow-xl" 
                    : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:border-blue-400 dark:hover:border-blue-500 hover:shadow-lg"
                }`}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
            >
                <input
                ref={inputRef}
                type="file"
                className="hidden"
                accept="image/*,application/pdf"
                multiple
                onChange={handleChange}
                />
                
                {selectedFiles.length === 0 ? (
                <div className="space-y-6 py-6">
                    <div className="w-20 h-20 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full flex items-center justify-center mx-auto shadow-sm ring-4 ring-blue-50/50 dark:ring-blue-900/10">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-9 h-9">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                    </svg>
                    </div>
                    <div>
                    <p className="text-xl font-semibold text-slate-800 dark:text-slate-100">Upload Records & Scans</p>
                    <p className="text-slate-500 dark:text-slate-400 text-sm mt-2 max-w-xs mx-auto">
                        Drop medical PDFs, Lab Reports, or Images (X-ray, MRI, CT).
                    </p>
                    </div>
                    <button 
                    onClick={onButtonClick}
                    className="px-8 py-3 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 font-medium rounded-xl hover:bg-slate-50 dark:hover:bg-slate-600 transition-all shadow-sm hover:shadow"
                    >
                    Browse Files
                    </button>
                </div>
                ) : (
                <div className="w-full space-y-6">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 max-h-60 overflow-y-auto p-2">
                        {selectedFiles.map((file, idx) => (
                            <div key={idx} className="relative group aspect-square bg-slate-100 dark:bg-slate-700 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-600 flex items-center justify-center">
                                {file.type.startsWith('image/') ? (
                                    <img 
                                        src={URL.createObjectURL(file)} 
                                        alt={`Preview ${idx}`} 
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <div className="flex flex-col items-center p-2 text-center">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-red-500 mb-2" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                                        </svg>
                                        <span className="text-xs text-slate-600 dark:text-slate-300 font-medium truncate w-full px-2">{file.name}</span>
                                    </div>
                                )}
                                <button 
                                    onClick={() => removeFile(idx)}
                                    className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                                </button>
                            </div>
                        ))}
                        <div 
                            onClick={onButtonClick}
                            className="aspect-square flex items-center justify-center border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-lg cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                        </div>
                    </div>
                    
                    <div className="bg-slate-50 dark:bg-slate-700/50 rounded-lg p-3 inline-block">
                    <p className="font-medium text-slate-800 dark:text-slate-200">{selectedFiles.length} files selected</p>
                    </div>
                </div>
                )}
            </div>
          </div>

          {/* Right Panel: Context & Resolution */}
          <div className="flex flex-col space-y-4">
            
            {/* Resolution/Thinking Selector */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm">
                <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4 flex items-center">
                    <svg className="w-5 h-5 mr-2 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                    Analysis Mode
                </h3>
                <div className="space-y-3">
                    {(['low', 'medium', 'high'] as ResolutionLevel[]).map((level) => (
                        <label key={level} className={`flex items-center p-3 rounded-xl border-2 cursor-pointer transition-all ${
                            resolution === level 
                            ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20' 
                            : 'border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                        }`}>
                            <input 
                                type="radio" 
                                name="resolution" 
                                value={level} 
                                checked={resolution === level} 
                                onChange={() => setResolution(level)}
                                className="hidden" 
                            />
                            <div className="flex-1">
                                <div className="flex justify-between items-center">
                                    <span className="font-bold text-slate-700 dark:text-slate-200 capitalize">{level === 'low' ? 'Triage (Fast)' : level === 'high' ? 'Critical (Deep)' : 'Standard'}</span>
                                    {level === 'low' && <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded font-bold">$$$ Save</span>}
                                    {level === 'high' && <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded font-bold">Precision</span>}
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{getResolutionDesc(level)}</p>
                            </div>
                        </label>
                    ))}
                </div>
            </div>

            {/* Patient Context Form */}
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col flex-1">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center">
                        <svg className="w-5 h-5 mr-2 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                        Patient Context
                    </h3>
                    <button 
                        onClick={() => setShowContext(!showContext)}
                        className="text-xs text-blue-600 hover:text-blue-800 dark:text-blue-400 font-medium"
                    >
                        {showContext ? 'Hide' : 'Show'}
                    </button>
                </div>

                <div className={`space-y-4 flex-1 transition-all duration-300 ${showContext ? 'opacity-100' : 'opacity-50 blur-[1px] pointer-events-none'}`}>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1">Age</label>
                            <input 
                                type="number" 
                                name="age"
                                value={patientContext.age}
                                onChange={handleContextChange}
                                placeholder="e.g. 45"
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-800 dark:text-slate-100 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1">Gender</label>
                            <select 
                                name="gender"
                                value={patientContext.gender}
                                onChange={handleContextChange}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-800 dark:text-slate-100 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                            >
                                <option value="">Select...</option>
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                                <option value="Other">Other</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1">Medical History</label>
                        <textarea 
                            name="history"
                            value={patientContext.history}
                            onChange={handleContextChange}
                            placeholder="Previous conditions, surgeries..."
                            rows={2}
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 text-slate-800 dark:text-slate-100 text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                        />
                    </div>
                </div>

                {!showContext && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/50 dark:bg-slate-800/50 backdrop-blur-[1px] z-10 rounded-2xl" onClick={() => setShowContext(true)}>
                        <button className="bg-white dark:bg-slate-700 shadow-md px-4 py-2 rounded-full text-sm font-semibold text-blue-600 dark:text-blue-300 hover:scale-105 transition-transform">
                            Enable Personalized Analysis
                        </button>
                    </div>
                )}
            </div>
          </div>
      </div>

      <div className="pt-8">
        <button
            onClick={onAnalyzeClick}
            disabled={isAnalyzing || selectedFiles.length === 0}
            className={`w-full max-w-md mx-auto py-4 px-6 rounded-xl font-bold text-white shadow-lg shadow-blue-500/20 transition-all transform hover:-translate-y-1 active:translate-y-0 flex items-center justify-center space-x-2
            ${isAnalyzing || selectedFiles.length === 0
                ? "bg-slate-400 dark:bg-slate-600 cursor-not-allowed" 
                : "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500"
            }`}
        >
            {isAnalyzing ? (
            <>
                <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Processing Case...</span>
            </>
            ) : (
            <>
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z" />
                </svg>
                <span>Analyze Case</span>
            </>
            )}
        </button>
      </div>
    </div>
  );
};