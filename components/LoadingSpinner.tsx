import React from 'react';

interface LoadingSpinnerProps {
  message: string;
}

const STEPS = [
  "Analyzing image structures and abnormalities...",
  "Performing differential diagnosis...",
  "Assessing clinical risk...",
  "Generating clinical recommendations..."
];

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ message }) => {
  const currentStepIndex = STEPS.findIndex(step => step === message);
  const activeStep = currentStepIndex === -1 ? 0 : currentStepIndex;

  return (
    <div className="max-w-xl mx-auto py-12 px-4 animate-fade-in">
      <div className="flex flex-col items-center justify-center mb-10">
        <div className="relative w-20 h-20 mb-6">
          <div className="absolute top-0 left-0 w-full h-full border-4 border-slate-200 dark:border-slate-700 rounded-full"></div>
          <div className="absolute top-0 left-0 w-full h-full border-4 border-blue-600 rounded-full border-t-transparent animate-spin"></div>
          <div className="absolute inset-0 flex items-center justify-center">
             <div className="h-8 w-8 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
             </div>
          </div>
        </div>
        <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-2 text-center">{message}</h3>
        <p className="text-slate-500 dark:text-slate-400 text-sm">Powered by Gemini 3.0 Pro</p>
      </div>

      <div className="space-y-4">
         {STEPS.map((step, idx) => {
            const isCompleted = idx < activeStep;
            const isCurrent = idx === activeStep;
            
            return (
               <div key={idx} className={`flex items-center space-x-4 p-3 rounded-xl transition-all duration-300 ${isCurrent ? 'bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800' : 'opacity-60'}`}>
                  <div className={`flex-shrink-0 h-8 w-8 rounded-full flex items-center justify-center border-2 
                     ${isCompleted 
                        ? 'bg-green-500 border-green-500 text-white' 
                        : isCurrent 
                           ? 'border-blue-600 text-blue-600 dark:text-blue-400' 
                           : 'border-slate-300 dark:border-slate-600 text-slate-300'
                     }`}>
                     {isCompleted ? (
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                     ) : (
                        <span className="text-xs font-bold">{idx + 1}</span>
                     )}
                  </div>
                  <div className="flex-1">
                     <p className={`text-sm font-medium ${isCurrent ? 'text-blue-900 dark:text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                        {step.replace('...', '')}
                     </p>
                  </div>
                  {isCurrent && (
                     <div className="flex space-x-1">
                        <div className="w-1.5 h-1.5 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0s' }}></div>
                        <div className="w-1.5 h-1.5 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                        <div className="w-1.5 h-1.5 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                     </div>
                  )}
               </div>
            );
         })}
      </div>
    </div>
  );
};