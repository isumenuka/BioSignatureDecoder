import React, { useState } from 'react';
import { TimelineEvent, Biomarker, Diagnosis } from '../types';

// --- Probability Bar Chart ---
interface ProbabilityChartProps {
  diagnoses: Diagnosis[];
}

export const ProbabilityChart: React.FC<ProbabilityChartProps> = ({ diagnoses }) => {
  const sorted = [...diagnoses].sort((a, b) => parseInt(b.probability) - parseInt(a.probability));
  
  return (
    <div className="space-y-4">
      {sorted.map((d, i) => {
        const prob = parseInt(d.probability) || 0;
        return (
          <div key={i} className="group relative">
            <div className="flex justify-between text-sm mb-1">
              <span className="font-medium text-slate-700 dark:text-slate-200">{d.diagnosis}</span>
              <span className="font-bold text-slate-900 dark:text-white">{prob}%</span>
            </div>
            <div className="h-3 w-full bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full transition-all duration-1000 ease-out group-hover:from-blue-400 group-hover:to-indigo-500"
                style={{ width: `${prob}%` }}
              ></div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

// --- Timeline Chart (Interactive 3D Cards) ---
interface TimelineChartProps {
  data: TimelineEvent[];
}

export const TimelineChart: React.FC<TimelineChartProps> = ({ data }) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (!data || data.length === 0) return <div className="text-center text-slate-400">No progression data available</div>;

  return (
    <div className="w-full py-12 px-4 [perspective:1000px]">
      <div className="relative min-h-[300px] flex items-center justify-between px-16 bg-gradient-to-b from-slate-50/80 to-white/40 dark:from-slate-800/80 dark:to-slate-900/40 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xl overflow-visible backdrop-blur-sm">
        
        {/* Background Grid Decoration */}
        <div className="absolute inset-0 opacity-10 pointer-events-none rounded-3xl overflow-hidden" 
             style={{ backgroundImage: 'radial-gradient(circle, #6366f1 1px, transparent 1px)', backgroundSize: '20px 20px' }}>
        </div>

        {/* Connection Line */}
        <div className="absolute top-1/2 left-16 right-16 h-1.5 bg-slate-200 dark:bg-slate-700 -translate-y-1/2 rounded-full overflow-hidden">
             {/* Progress Gradient */}
             <div className="h-full w-full bg-gradient-to-r from-blue-400 via-indigo-500 to-purple-600 opacity-40"></div>
        </div>

        {data.map((event, index) => {
          const isHovered = hoveredIndex === index;
          
          // Determine color based on severity
          let severityColor = 'bg-emerald-500 shadow-emerald-500/50';
          if (event.severity > 70) severityColor = 'bg-red-500 shadow-red-500/50';
          else if (event.severity > 40) severityColor = 'bg-amber-500 shadow-amber-500/50';
          
          return (
            <div 
              key={index} 
              className="relative z-10 flex flex-col items-center justify-center group"
              onMouseEnter={() => setHoveredIndex(index)}
              onMouseLeave={() => setHoveredIndex(null)}
            >
              {/* Hit Box (Invisible, Large for accessibility/ease) */}
              <div className="absolute -top-20 -bottom-20 -left-10 -right-10 z-20 cursor-pointer"></div>

              {/* The Node Point */}
              <div 
                className={`
                    w-8 h-8 rounded-full border-[3px] border-white dark:border-slate-800 
                    transition-all duration-300 ease-out z-30 shadow-lg cursor-pointer
                    ${severityColor} 
                    ${isHovered ? 'scale-125 ring-4 ring-blue-100 dark:ring-blue-900/50 brightness-110' : 'scale-100 grayscale-[0.3] hover:grayscale-0'}
                `}
              >
                  {isHovered && <div className="absolute inset-0 rounded-full animate-ping bg-white opacity-30"></div>}
              </div>

              {/* Label (Below Node) */}
              <div className={`absolute top-12 text-xs font-bold uppercase tracking-widest transition-all duration-300 whitespace-nowrap ${isHovered ? 'translate-y-1 text-slate-800 dark:text-white opacity-100 scale-110' : 'text-slate-400 opacity-70'}`}>
                {event.timeframe}
              </div>

              {/* 3D Card (Floating Above) */}
              <div 
                className={`
                    absolute bottom-16 w-72 p-5 bg-white dark:bg-slate-800 
                    rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-600 
                    transition-all duration-500 cubic-bezier(0.34, 1.56, 0.64, 1) 
                    origin-bottom transform-gpu z-50 pointer-events-none
                    ${isHovered ? 'opacity-100 translate-y-0 scale-100 rotate-x-0' : 'opacity-0 translate-y-8 scale-90 rotate-x-12'}
                `}
              >
                {/* Header */}
                <div className="flex justify-between items-center mb-3 pb-2 border-b border-slate-100 dark:border-slate-700">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{event.timeframe} OUTLOOK</span>
                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${event.severity > 70 ? 'bg-red-100 text-red-700' : event.severity > 40 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                        {event.severity}% Severity
                    </span>
                </div>
                
                {/* Content */}
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
                    {event.description}
                </p>
                
                {/* Decorative Elements */}
                <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-white dark:bg-slate-800 transform rotate-45 border-b border-r border-slate-100 dark:border-slate-600"></div>
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-blue-500 to-transparent opacity-0 group-hover:opacity-50 transition-opacity rounded-t-2xl"></div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// --- Biomarker Checklist ---
interface BiomarkerListProps {
  biomarkers: Biomarker[];
}

export const BiomarkerList: React.FC<BiomarkerListProps> = ({ biomarkers }) => {
  return (
    <div className="grid grid-cols-1 gap-3">
      {biomarkers.map((b, i) => (
        <div key={i} className="flex items-center justify-between p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:shadow-sm transition-shadow">
           <div className="flex items-center space-x-3">
              <div className={`p-1.5 rounded-full ${
                  b.status === 'Detected' ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' :
                  b.status === 'Not Detected' ? 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400' :
                  'bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400'
              }`}>
                  {b.status === 'Detected' ? (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                  ) : b.status === 'Not Detected' ? (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  ) : (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  )}
              </div>
              <span className="font-medium text-slate-700 dark:text-slate-200">{b.name}</span>
           </div>
           <span className={`text-xs font-bold px-2 py-1 rounded-full ${
               b.significance === 'High' ? 'bg-red-50 text-red-700 border border-red-200 dark:bg-red-900/20 dark:border-red-800' :
               b.significance === 'Medium' ? 'bg-orange-50 text-orange-700 border border-orange-200 dark:bg-orange-900/20 dark:border-orange-800' :
               'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-700 dark:text-slate-400 dark:border-slate-600'
           }`}>
               {b.significance} Priority
           </span>
        </div>
      ))}
    </div>
  );
};

// --- Simple Anatomical Map (Abstract) ---
interface BodyMapProps {
  location: string;
}

export const BodyMap: React.FC<BodyMapProps> = ({ location }) => {
  const loc = location.toLowerCase();
  
  // Helper to determine active class
  const isActive = (part: string) => loc.includes(part) ? "fill-red-500 opacity-80" : "fill-slate-300 dark:fill-slate-600";

  return (
    <div className="relative h-64 w-full flex items-center justify-center bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
       <svg viewBox="0 0 100 200" className="h-full w-auto drop-shadow-lg">
          {/* Head */}
          <circle cx="50" cy="20" r="15" className={`transition-colors duration-500 ${isActive('brain') || isActive('head')}`} />
          {/* Neck */}
          <rect x="45" y="35" width="10" height="10" className="fill-slate-300 dark:fill-slate-600" />
          {/* Torso/Chest */}
          <path d="M 30 45 L 70 45 L 65 110 L 35 110 Z" className={`transition-colors duration-500 ${isActive('chest') || isActive('lung') || isActive('heart')}`} />
          {/* Abdomen (lower torso) */}
          <rect x="35" y="90" width="30" height="20" className={`transition-colors duration-500 ${isActive('abdomen') || isActive('stomach') || isActive('liver')}`} />
          {/* Arms */}
          <rect x="15" y="45" width="10" height="70" rx="5" className={`transition-colors duration-500 ${isActive('arm') || isActive('shoulder')}`} />
          <rect x="75" y="45" width="10" height="70" rx="5" className={`transition-colors duration-500 ${isActive('arm') || isActive('shoulder')}`} />
          {/* Legs */}
          <rect x="35" y="115" width="12" height="80" rx="5" className={`transition-colors duration-500 ${isActive('leg') || isActive('knee')}`} />
          <rect x="53" y="115" width="12" height="80" rx="5" className={`transition-colors duration-500 ${isActive('leg') || isActive('knee')}`} />
       </svg>
       
       <div className="absolute top-2 right-2">
           <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Region Map</span>
       </div>
    </div>
  );
};