import React, { useState, useRef } from 'react';
import { BoundingBox, SpatialMarker } from '../types';

interface ImagePreviewProps {
  src: string;
  alt?: string;
  className?: string;
  boxes?: BoundingBox[];
  markers?: SpatialMarker[];
  onRegionClick?: (x: number, y: number) => void;
  isAnalyzingRegion?: boolean;
}

export const ImagePreview: React.FC<ImagePreviewProps> = ({ 
    src, 
    alt = "Preview", 
    className = "", 
    boxes = [], 
    markers = [],
    onRegionClick,
    isAnalyzingRegion = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [showOverlays, setShowOverlays] = useState(true);
  const [drillDownMode, setDrillDownMode] = useState(false);
  const [clickCoords, setClickCoords] = useState<{x: number, y: number} | null>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // Function to calculate style for box
  const getBoxStyle = (box: BoundingBox) => ({
    top: `${box.ymin * 100}%`,
    left: `${box.xmin * 100}%`,
    height: `${(box.ymax - box.ymin) * 100}%`,
    width: `${(box.xmax - box.xmin) * 100}%`,
  });

  const getMarkerStyle = (marker: SpatialMarker) => ({
    top: `${marker.y * 100}%`,
    left: `${marker.x * 100}%`,
  });

  const handleImageClick = (e: React.MouseEvent<HTMLDivElement>) => {
      if (drillDownMode && onRegionClick && imageRef.current) {
          e.stopPropagation();
          const rect = imageRef.current.getBoundingClientRect();
          const x = (e.clientX - rect.left) / rect.width;
          const y = (e.clientY - rect.top) / rect.height;
          setClickCoords({ x, y });
          onRegionClick(x, y);
      } else {
          setIsOpen(true);
      }
  };

  const handleLargeImageClick = (e: React.MouseEvent<HTMLDivElement>, largeImageRef: HTMLImageElement | null) => {
      if (drillDownMode && onRegionClick && largeImageRef) {
          e.stopPropagation();
          const rect = largeImageRef.getBoundingClientRect();
          const x = (e.clientX - rect.left) / rect.width;
          const y = (e.clientY - rect.top) / rect.height;
          setClickCoords({ x, y });
          onRegionClick(x, y);
      }
  };

  return (
    <>
      <div 
        className={`relative group overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm ${className} ${drillDownMode ? 'cursor-crosshair ring-2 ring-blue-500' : 'cursor-zoom-in'}`}
        onClick={handleImageClick}
      >
        <img ref={imageRef} src={src} alt={alt} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
        
        {/* Overlays */}
        {showOverlays && (
            <>
                {boxes.map((box, i) => (
                    <div 
                        key={`box-${i}`}
                        className="absolute border-2 border-red-500 bg-red-500/10 z-10"
                        style={getBoxStyle(box)}
                        title={box.label}
                    />
                ))}
                {markers.map((marker, i) => (
                    <div 
                        key={`marker-${i}`}
                        className="absolute z-20 w-3 h-3 -ml-1.5 -mt-1.5 bg-yellow-400 border-2 border-white rounded-full shadow-md animate-pulse"
                        style={getMarkerStyle(marker)}
                        title={marker.label}
                    />
                ))}
            </>
        )}
        
        {/* Click Indicator for Drill Down */}
        {drillDownMode && clickCoords && (
             <div 
                className="absolute w-6 h-6 -ml-3 -mt-3 border-2 border-blue-500 rounded-full z-30 animate-ping"
                style={{ top: `${clickCoords.y * 100}%`, left: `${clickCoords.x * 100}%` }}
             />
        )}

        <div className="absolute top-2 right-2 flex space-x-2 z-30">
             {/* Drill Down Toggle */}
             <button 
                onClick={(e) => { e.stopPropagation(); setDrillDownMode(!drillDownMode); }}
                className={`p-1.5 rounded-lg text-xs font-bold shadow-lg flex items-center gap-1 backdrop-blur-sm transition-all ${drillDownMode ? 'bg-blue-600 text-white' : 'bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200'}`}
             >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                </svg>
                {drillDownMode ? 'Point Active' : 'Analyze Point'}
             </button>
        </div>

        {/* Hover Zoom Hint */}
        {!drillDownMode && (
             <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all duration-300 flex items-center justify-center opacity-0 group-hover:opacity-100 z-20 pointer-events-none">
                <span className="bg-white/90 dark:bg-slate-900/90 text-slate-800 dark:text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1 backdrop-blur-sm">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
                    </svg>
                    Zoom
                </span>
            </div>
        )}
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md animate-fade-in" onClick={() => setIsOpen(false)}>
          <div className="relative max-w-6xl max-h-[90vh] w-full flex justify-center" onClick={(e) => e.stopPropagation()}>
            <div className="relative group">
                <img 
                    id="large-preview-img"
                    src={src} 
                    alt={alt} 
                    className={`max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl ${drillDownMode ? 'cursor-crosshair' : ''}`} 
                    onClick={(e) => handleLargeImageClick(e, document.getElementById('large-preview-img') as HTMLImageElement)}
                />
                
                {/* Large View Overlays */}
                {showOverlays && (
                    <>
                        {boxes.map((box, i) => (
                        <div 
                            key={`large-box-${i}`}
                            className="absolute border-2 border-red-500 bg-red-500/10 group-hover:bg-red-500/20 transition-colors"
                            style={getBoxStyle(box)}
                        >
                            <span className="absolute -top-6 left-0 bg-red-600 text-white text-xs font-bold px-2 py-1 rounded shadow-sm whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
                            {box.label}
                            </span>
                        </div>
                        ))}
                        {markers.map((marker, i) => (
                            <div 
                                key={`large-marker-${i}`}
                                className="absolute z-20 w-4 h-4 -ml-2 -mt-2 bg-yellow-400 border-2 border-white rounded-full shadow-md hover:scale-150 transition-transform cursor-help"
                                style={getMarkerStyle(marker)}
                            >
                                <span className="absolute -top-8 left-1/2 -translate-x-1/2 bg-yellow-600 text-white text-xs font-bold px-2 py-1 rounded shadow-sm whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                    {marker.label}
                                </span>
                            </div>
                        ))}
                    </>
                )}

                {/* Loading Indicator for Region Analysis */}
                {isAnalyzingRegion && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/20 backdrop-blur-sm rounded-lg">
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-2xl flex items-center space-x-3">
                             <svg className="animate-spin h-6 w-6 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                             </svg>
                             <span className="font-bold text-slate-800 dark:text-white">Analyzing Point...</span>
                        </div>
                    </div>
                )}
            </div>

            <div className="absolute top-4 right-4 flex space-x-2">
                <button 
                  className={`p-2 rounded-full transition-colors ${drillDownMode ? 'bg-blue-600 text-white shadow-lg ring-2 ring-white' : 'bg-white/20 text-white hover:bg-white/30'}`}
                  onClick={() => setDrillDownMode(!drillDownMode)}
                  title="Spatial Analysis Tool"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                    </svg>
                </button>
                <button
                    className={`p-2 rounded-full transition-colors ${showOverlays ? 'bg-red-600 text-white' : 'bg-white/20 text-white hover:bg-white/30'}`}
                    onClick={() => setShowOverlays(!showOverlays)}
                    title="Toggle AI Overlays"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                </button>
                <button 
                  className="text-white hover:text-gray-300 transition-colors p-2 bg-white/10 rounded-full hover:bg-white/20"
                  onClick={() => setIsOpen(false)}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};