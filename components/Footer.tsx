import React from 'react';

export const Footer: React.FC = () => {
  return (
    <footer className="mt-16 py-8 border-t border-slate-200 dark:border-slate-800 text-center animate-fade-in">
      <div className="flex flex-col items-center justify-center mb-4">
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">BioSignature Decoder v2.0</p>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Powered by Gemini 3.0 Pro</p>
      </div>
      
      <div className="max-w-3xl mx-auto px-6">
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50 rounded-lg p-3">
          <p className="text-xs text-amber-800 dark:text-amber-500/90 leading-relaxed">
            <span className="font-bold block mb-1">MEDICAL DISCLAIMER</span>
            This application is for educational and demonstration purposes only. It uses artificial intelligence to analyze medical images and may produce inaccurate results. It is not a medical device and should not be used for diagnosis, treatment, or medical decision-making. Always consult a qualified healthcare professional.
          </p>
        </div>
      </div>
      
      <p className="text-xs text-slate-300 dark:text-slate-700 mt-6">
        &copy; {new Date().getFullYear()} BioSignature Decoder. All rights reserved.
      </p>
    </footer>
  );
};