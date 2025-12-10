import { GoogleGenAI, Chat } from "@google/genai";
import { VisionAnalysis, MedicalReasoning, RiskAssessment, Recommendations, FullAnalysis, GlossaryItem, BoundingBox, TimelineEvent, Biomarker, VoiceAnalysis, PatientContext, RegionAnalysisResult, SpatialMarker, DocumentAnalysis, ResolutionLevel, CostStats, ResearchData, MedicalIllustration } from "../types";

// Simple in-memory cache
const analysisCache = new Map<string, FullAnalysis>();

const getFileKey = (file: File, resolution: ResolutionLevel = 'high'): string => {
    return `${file.name}-${file.size}-${file.lastModified}-${resolution}`;
};

const fileToBase64 = (file: File | Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const result = reader.result as string;
            // Support both Data URL format (has comma) and raw (though FileReader usually returns Data URL)
            const base64 = result.includes(',') ? result.split(',')[1] : result;
            resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};

// Client-side resizing for adaptive resolution
const resizeImage = (file: File, resolution: ResolutionLevel): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                let maxWidth;
                switch(resolution) {
                    case 'low': maxWidth = 512; break;     // Triage: Low token usage
                    case 'medium': maxWidth = 1024; break; // Standard
                    case 'high': maxWidth = 2048; break;   // Precision
                    default: maxWidth = 2048;
                }

                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;

                // Scale down if larger than max dimension
                if (width > maxWidth || height > maxWidth) {
                    const ratio = Math.min(maxWidth / width, maxWidth / height);
                    width *= ratio;
                    height *= ratio;
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    reject(new Error("Could not get canvas context"));
                    return;
                }
                ctx.drawImage(img, 0, 0, width, height);
                // Return just the base64 data part
                resolve(canvas.toDataURL(file.type).split(',')[1]);
            };
            img.onerror = reject;
            img.src = e.target?.result as string;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};

// Determine thinking budget based on complexity level
const getThinkingConfig = (resolution: ResolutionLevel) => {
    switch (resolution) {
        case 'low': 
            // Fast Mode: Minimal thinking for speed and routine cases
            return { budget: 1024, desc: 'Fast Mode (1k)' }; 
        case 'medium': 
            // Standard Mode
            return { budget: 4096, desc: 'Standard (4k)' }; 
        case 'high': 
            // Deep Thinking Mode for Critical Cases
            return { budget: 16384, desc: 'Deep Thinking (16k)' }; 
        default: 
            return { budget: 4096, desc: 'Standard' };
    }
};

const calculateCostStats = (resolution: ResolutionLevel, startTime: number): CostStats => {
    const processingTimeMs = Date.now() - startTime;
    // Estimated token logic for Gemini Vision (258 tokens per 512x512 tile + 85 overhead)
    // Adding rough thinking tokens estimate to cost
    let tokens = 0;
    let savings = '0%';
    let cost = '$0.00';
    let thinkingTokens = 0;
    
    // Rough estimation based on typical tile counts for these resolutions + thinking
    if (resolution === 'low') {
        tokens = 258 + 85; // ~1 tile
        thinkingTokens = 1000;
        savings = '60%';
        cost = '$0.0001';
    } else if (resolution === 'medium') {
        tokens = (258 * 4) + 85; // ~4 tiles
        thinkingTokens = 4000;
        savings = '30%';
        cost = '$0.0004';
    } else {
        tokens = (258 * 16) + 85; // ~16 tiles (worst case high res)
        thinkingTokens = 12000;
        savings = '0%';
        cost = '$0.0016';
    }

    return {
        tokensUsed: tokens + thinkingTokens,
        estimatedCost: cost,
        savings: savings,
        processingTimeMs
    };
};

/**
 * Attempts to repair a truncated JSON string to make it parseable.
 * This enables partial updates from a streamed response.
 */
function fixJson(jsonStr: string): string {
    // Remove markdown code blocks if present
    let clean = jsonStr.replace(/```json/g, "").replace(/```/g, "").trim();
    
    // Simple stack approach to close braces
    const stack = [];
    let inString = false;
    let escape = false;
    
    for (const char of clean) {
      if (escape) { escape = false; continue; }
      if (char === '\\') { escape = true; continue; }
      if (char === '"') { inString = !inString; continue; }
      if (!inString) {
        if (char === '{') stack.push('}');
        else if (char === '[') stack.push(']');
        else if (char === '}' || char === ']') {
          if (stack.length > 0 && stack[stack.length - 1] === char) {
            stack.pop();
          }
        }
      }
    }
    
    // Append missing closers
    return clean + stack.reverse().join('');
}

// Helper to provide default empty structure for partial updates
const createEmptyAnalysis = (fileName: string, timestamp: number, resolution: ResolutionLevel, costStats: CostStats, depth: string): FullAnalysis => ({
    id: crypto.randomUUID(),
    fileName,
    timestamp,
    reasoning: { differentialDiagnosis: [], concerningFeatures: [], clinicalSignificance: "Analyzing...", nextSteps: "", reasoningSteps: [], ruledOut: [] },
    risk: { riskLevel: "UNKNOWN", riskScore: "0", criticalFindings: [], urgency: "Analyzing...", recommendedAction: "", confidence: "0" },
    recommendations: { immediateActions: "", furtherImaging: "", specialistConsultation: "", followUpTimeline: "", patientEducation: "", preventiveMeasures: "", clinicalTrials: [] },
    glossary: [],
    audioSummary: "Analysis in progress...",
    progression: [],
    biomarkers: [],
    medicationInteractions: [],
    biasAssessment: "Pending...",
    resolutionLevel: resolution,
    reasoningDepth: depth,
    costStats
});

/**
 * Performs a secondary search pass to get real-time guidelines and citations.
 */
const performMedicalResearch = async (
    diagnosis: string,
    apiKey: string
): Promise<ResearchData> => {
    const ai = new GoogleGenAI({ apiKey });
    const model = 'gemini-3-pro-preview';

    const prompt = `
    Act as a medical researcher. 
    Find the latest 2024-2025 clinical guidelines, treatment protocols, and recent research developments for: "${diagnosis}".
    
    Provide a concise summary for a physician covering:
    1. Latest Standard of Care (2024/2025).
    2. Key Drug Interactions or Contraindications to watch.
    3. Any new notable research or clinical trials.
    
    Do NOT output JSON. Output clear, professional Markdown.
    `;

    try {
        const response = await ai.models.generateContent({
            model,
            contents: { parts: [{ text: prompt }] },
            config: {
                tools: [{ googleSearch: {} }] // Enable Grounding
            }
        });

        // Extract citations from grounding metadata
        const citations: { uri: string; title: string }[] = [];
        const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
        
        if (chunks) {
            chunks.forEach((chunk: any) => {
                if (chunk.web?.uri && chunk.web?.title) {
                    citations.push({
                        uri: chunk.web.uri,
                        title: chunk.web.title
                    });
                }
            });
        }

        // Deduplicate citations
        const uniqueCitations = citations.filter((v, i, a) => a.findIndex(t => t.uri === v.uri) === i);

        return {
            latestGuidelines: response.text || "No specific guidelines found.",
            recentDevelopments: "See guidelines section.",
            citations: uniqueCitations,
            lastUpdated: new Date().toLocaleDateString()
        };

    } catch (e) {
        console.error("Research failed", e);
        return {
            latestGuidelines: "Could not retrieve real-time guidelines.",
            recentDevelopments: "",
            citations: [],
            lastUpdated: new Date().toLocaleDateString()
        };
    }
};

/**
 * Generates a high-quality medical illustration based on findings.
 * Implements fallback to Imagen if Gemini 3 Pro (preview) access is restricted.
 */
export const generateMedicalIllustration = async (
    condition: string,
    type: 'Anatomical' | 'Progression' | 'Patient-Friendly' | 'Comparison',
    apiKey: string
): Promise<MedicalIllustration> => {
    const ai = new GoogleGenAI({ apiKey });
    
    let promptDetail = "";
    if (type === 'Anatomical') {
        promptDetail = "Create a highly detailed, professional medical diagram of the anatomy relevant to " + condition + ". Use a clean, clinical style with white background. Include clear text labels pointing to key structures and pathology.";
    } else if (type === 'Progression') {
        promptDetail = "Create a multi-panel medical illustration showing the stages of disease progression for " + condition + ". Label stages 1 to 3 clearly. Use a clean schematic style.";
    } else if (type === 'Patient-Friendly') {
        promptDetail = "Create a simplified, friendly medical illustration explaining " + condition + " to a patient. Use soft colors, clear outlines, and minimal text. Focus on explaining the mechanism.";
    } else if (type === 'Comparison') {
        promptDetail = "Create a side-by-side comparison illustration. Left side: Healthy anatomy. Right side: Anatomy with " + condition + ". clearly label the differences.";
    }

    let imageUrl = "";

    try {
        // Attempt 1: Gemini 3 Pro for high-fidelity grounded visuals
        // This requires specific billing/allowlisting and may error with 403
        const response = await ai.models.generateContent({
            model: 'gemini-3-pro-image-preview',
            contents: { parts: [{ text: promptDetail }] },
            config: {
                imageConfig: {
                    imageSize: "2K", 
                    aspectRatio: "16:9"
                },
                tools: [{ googleSearch: {} }] // Use search to ensure anatomical accuracy
            }
        });

        for (const part of response.candidates?.[0]?.content?.parts || []) {
            if (part.inlineData) {
                imageUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
                break;
            }
        }
    } catch (e: any) {
        console.warn("Primary image generation failed (Gemini 3 Pro), attempting fallback...", e);

        // Fallback: Imagen 3 (Generally available)
        try {
             const response = await ai.models.generateImages({
                model: 'imagen-3.0-generate-001',
                prompt: promptDetail,
                config: {
                    numberOfImages: 1,
                    aspectRatio: '16:9',
                    outputMimeType: 'image/jpeg'
                }
            });
            
            const b64 = response.generatedImages?.[0]?.image?.imageBytes;
            if (b64) {
                imageUrl = `data:image/jpeg;base64,${b64}`;
            }
        } catch (fallbackError) {
             console.error("Fallback image generation failed", fallbackError);
             throw e; // Throw original error if fallback also fails
        }
    }

    if (!imageUrl) {
        throw new Error("No image generated.");
    }

    return {
        id: crypto.randomUUID(),
        type,
        imageUrl,
        prompt: promptDetail,
        timestamp: Date.now()
    };
};


export const analyzeMedicalDocument = async (
    file: File,
    apiKey: string,
    context: PatientContext,
    onProgress: (step: string) => void,
    onPartialUpdate?: (data: FullAnalysis) => void
): Promise<FullAnalysis> => {
    if (!apiKey) throw new Error("API Key is required");

    const cacheKey = getFileKey(file) + "DOC" + JSON.stringify(context);
    if (analysisCache.has(cacheKey)) {
        onProgress("Retrieving from cache...");
        return analysisCache.get(cacheKey)!;
    }

    const startTime = Date.now();
    const ai = new GoogleGenAI({ apiKey });
    const modelId = 'gemini-3-pro-preview';
    const base64Data = await fileToBase64(file);
    const mimeType = file.type;

    onProgress("Deep reading document & analyzing trends...");

    const contextStr = `
    Patient Context:
    - Age: ${context.age || "Unknown"}
    - Gender: ${context.gender || "Unknown"}
    - History: ${context.history || "None provided"}
    - Medications: ${context.medications || "None provided"}
    `;

    const prompt = `
    You are an advanced expert medical AI with deep reasoning capabilities.
    Analyze the provided medical document (PDF or Image). 
    This could be a lab report, discharge summary, radiology report, or prescription.
    
    ${contextStr}

    Task:
    1. Extract structured findings (metrics, diagnoses, medications).
    2. Understand clinical abbreviations and jargon.
    3. Link findings to the patient context.
    4. Detect trends if historical data is implied or present in the document.
    5. PROVIDE A REASONING TRACE: Explicitly explain your thought process for critical conclusions in the 'reasoningTrace' field.
       Explain WHY you extracted specific values or conclusions, especially for ambiguous text.

    Return a JSON object matching this structure:
    {
      "documents": {
          "id": "uuid",
          "fileName": "${file.name}",
          "documentType": "string",
          "patientName": "string",
          "dateOfService": "string",
          "summary": "string",
          "findings": [
             { "category": "string", "originalText": "string", "standardizedName": "string", "value": "string", "unit": "string", "referenceRange": "string", "status": "Normal/Abnormal/Critical", "date": "string" }
          ],
          "reasoningTrace": ["step 1", "step 2", "conclusion"],
          "followUpRecommendations": ["string"],
          "trends": [{ "metric": "string", "trend": "Improving/Worsening/Stable", "details": "string" }]
      },
      "medicalReasoning": { "differentialDiagnosis": [], "concerningFeatures": [], "clinicalSignificance": "", "nextSteps": "", "reasoningSteps": [], "ruledOut": [] },
      "risk": { "riskLevel": "LOW/MODERATE/HIGH/CRITICAL", "riskScore": "0-100", "criticalFindings": [], "urgency": "string", "recommendedAction": "string", "confidence": "string" },
      "recommendations": { "immediateActions": "", "furtherImaging": "", "specialistConsultation": "", "followUpTimeline": "", "patientEducation": "", "preventiveMeasures": "", "clinicalTrials": [] },
      "glossary": [],
      "audioSummary": "string",
      "progression": [],
      "biomarkers": [],
      "medicationInteractions": [],
      "biasAssessment": "string"
    }
    `;

    const thinkingSettings = { budget: 16384, desc: 'Deep Thinking (16k)' }; 

    // Initialize empty analysis for partial updates
    let fullAnalysis: FullAnalysis = createEmptyAnalysis(file.name, startTime, 'high', calculateCostStats('high', startTime), thinkingSettings.desc);
    
    // STREAMING RESPONSE
    const resultStream = await ai.models.generateContentStream({
        model: modelId,
        contents: {
            parts: [
                { text: prompt },
                { inlineData: { mimeType: mimeType, data: base64Data } }
            ]
        },
        config: {
            responseMimeType: "application/json",
            thinkingConfig: { thinkingBudget: thinkingSettings.budget },
            temperature: 0.2
        }
    });

    let accumulatedText = "";
    
    for await (const chunk of resultStream) {
        // Fix: Use chunk.text property, not method
        accumulatedText += (chunk.text || "");
        
        // Attempt partial parse every chunk
        try {
            const fixedJson = fixJson(accumulatedText);
            const partialData = JSON.parse(fixedJson);
            
            // Merge partial data
            fullAnalysis = {
                ...fullAnalysis,
                documents: partialData.documents,
                reasoning: partialData.medicalReasoning || fullAnalysis.reasoning,
                risk: partialData.risk || fullAnalysis.risk,
                recommendations: partialData.recommendations || fullAnalysis.recommendations,
                glossary: partialData.glossary || fullAnalysis.glossary,
                audioSummary: partialData.audioSummary || fullAnalysis.audioSummary,
                progression: partialData.progression || fullAnalysis.progression,
                biomarkers: partialData.biomarkers || fullAnalysis.biomarkers,
                medicationInteractions: partialData.medicationInteractions || fullAnalysis.medicationInteractions,
                biasAssessment: partialData.biasAssessment || fullAnalysis.biasAssessment
            };

            if (onPartialUpdate) onPartialUpdate(fullAnalysis);
        } catch (e) {
            // Ignore parse errors during stream
        }
    }

    // Final Parse
    try {
         const finalData = JSON.parse(accumulatedText);
         // Apply final structure logic
         fullAnalysis.documents = finalData.documents;
         fullAnalysis.reasoning = finalData.medicalReasoning;
         fullAnalysis.risk = finalData.risk;
         fullAnalysis.recommendations = finalData.recommendations;
         fullAnalysis.glossary = finalData.glossary;
         fullAnalysis.audioSummary = finalData.audioSummary;
         fullAnalysis.progression = finalData.progression;
         fullAnalysis.biomarkers = finalData.biomarkers;
         fullAnalysis.medicationInteractions = finalData.medicationInteractions;
         fullAnalysis.biasAssessment = finalData.biasAssessment;
    } catch (e) {
        console.error("Final JSON parse failed", e);
    }

    // Real-time Research Step
    let researchData: ResearchData | undefined;
    const primaryDiagnosis = fullAnalysis.reasoning?.differentialDiagnosis?.[0]?.diagnosis || fullAnalysis.documents?.findings?.[0]?.standardizedName;
    
    if (primaryDiagnosis) {
        onProgress(`Fetching live 2024 guidelines for ${primaryDiagnosis}...`);
        researchData = await performMedicalResearch(primaryDiagnosis, apiKey);
        fullAnalysis.research = researchData;
        if (onPartialUpdate) onPartialUpdate(fullAnalysis);
    }
    
    fullAnalysis.costStats = calculateCostStats('high', startTime);
    analysisCache.set(cacheKey, fullAnalysis);
    return fullAnalysis;
};

export const analyzeMedicalImage = async (
    file: File, 
    apiKey: string, 
    context: PatientContext,
    resolution: ResolutionLevel,
    onProgress: (step: string) => void,
    onPartialUpdate?: (data: FullAnalysis) => void
): Promise<FullAnalysis> => {
    
    if (!apiKey) throw new Error("API Key is required");

    // Check cache
    const cacheKey = getFileKey(file, resolution) + JSON.stringify(context);
    if (analysisCache.has(cacheKey)) {
        onProgress("Retrieving from cache...");
        return analysisCache.get(cacheKey)!;
    }

    const startTime = Date.now();
    const ai = new GoogleGenAI({ apiKey });
    const modelId = 'gemini-3-pro-preview'; 
    const thinkingSettings = getThinkingConfig(resolution);

    // Initialize partial result structure
    let currentResult: FullAnalysis = createEmptyAnalysis(
        file.name, 
        startTime, 
        resolution, 
        calculateCostStats(resolution, startTime),
        thinkingSettings.desc
    );

    // Resize based on resolution setting to optimize tokens
    onProgress(`Preprocessing image for ${thinkingSettings.desc} mode...`);
    const base64Image = await resizeImage(file, resolution);

    // --- Step 1: Vision Analysis with Spatial Pointing ---
    onProgress("Analyzing image structures and spatial anomalies...");
    
    const visionPrompt = `You are an expert radiologist AI assistant using Gemini 3 Pro capabilities. Analyze this medical image.
    Mode: ${thinkingSettings.desc}. 
    ${resolution === 'low' ? 'Perform a fast triage assessment.' : 'Perform a detailed, deep-dive analysis.'}
    
    Return a JSON object with:
    - imageType: string
    - anatomicalStructures: string
    - abnormalities: string
    - locations: string (e.g. "Chest", "Brain", "Abdomen", "Spine", "Limbs")
    - characteristics: string
    - confidenceScore: string (0-100%)
    - findings: Array of objects { "label": string, "ymin": number, "xmin": number, "ymax": number, "xmax": number } for any localized abnormalities. Coordinates 0-1.
    - markers: Array of objects { "y": number, "x": number, "label": string, "type": "center" | "landmark" | "anomaly" } for precise center points of key findings or anatomical landmarks. Coordinates 0-1.
    `;

    const visionResp = await ai.models.generateContent({
        model: modelId,
        contents: {
            parts: [
                { text: visionPrompt },
                {
                    inlineData: {
                        mimeType: file.type, // We send original mime but resized data
                        data: base64Image
                    }
                }
            ]
        },
        config: {
            responseMimeType: "application/json",
            temperature: 0.1, 
        }
    });

    const visionText = visionResp.text || "{}";
    let visionAnalysis: VisionAnalysis;
    try {
        visionAnalysis = JSON.parse(visionText);
        if (!visionAnalysis.findings) visionAnalysis.findings = [];
        if (!visionAnalysis.markers) visionAnalysis.markers = [];
    } catch (e) {
        console.warn("Failed to parse vision JSON", e);
        visionAnalysis = { 
            imageType: "Unknown", 
            anatomicalStructures: "Error", 
            abnormalities: "Error", 
            locations: "Unknown", 
            characteristics: "Error", 
            confidenceScore: "0",
            findings: [],
            markers: [],
            raw: visionText 
        };
    }

    // ** IMMEDIATE UPDATE **
    // As soon as vision step completes, update UI to show heatmap/boxes while reasoning computes
    currentResult.vision = visionAnalysis;
    if (onPartialUpdate) {
        onPartialUpdate(currentResult);
    }

    // --- Step 2: Medical Reasoning & Visualizations Data (STREAMED) ---
    onProgress(`Synthesizing with ${thinkingSettings.desc} reasoning...`);

    const contextStr = `
    Patient Context:
    - Age: ${context.age || "Unknown"}
    - Gender: ${context.gender || "Unknown"}
    - History: ${context.history || "None provided"}
    - Current Medications: ${context.medications || "None provided"}
    `;

    const combinedPrompt = `Based on the visual analysis: ${JSON.stringify(visionAnalysis)}.
    AND the following patient context: ${contextStr}
    
    Provide a comprehensive medical report in JSON format.
    
    CRITICAL: You are in ${thinkingSettings.desc} mode.
    ${resolution === 'high' ? 
        'Use DEEP THINKING. Deliberate extensively on differential diagnoses. explicitly explain why you rule out certain possibilities. Be transparent about uncertainty.' : 
        'Use FAST THINKING. Provide quick, high-confidence findings only. Focus on triage.'
    }

    Return JSON matching:
    1. medicalReasoning: {
         differentialDiagnosis: [{diagnosis: string, probability: string (0-100%), reasoning: string}],
         concerningFeatures: [string],
         clinicalSignificance: string,
         nextSteps: string,
         reasoningSteps: [string], // Step-by-step logic explaining how the diagnosis was reached
         ruledOut: [string] // List diagnoses you considered but ruled out, and why (Transparency)
       }
    2. risk: {
         riskLevel: CRITICAL/HIGH/MODERATE/LOW,
         riskScore: 0-100 (string),
         criticalFindings: [string],
         urgency: string,
         recommendedAction: string,
         confidence: string
       }
    3. recommendations: {
         immediateActions: string,
         furtherImaging: string,
         specialistConsultation: string,
         followUpTimeline: string,
         patientEducation: string,
         preventiveMeasures: string,
         clinicalTrials: [string] (Suggest relevant types of clinical trials)
       }
    4. glossary: [{term: string, definition: string}] (Max 5 terms)
    5. audioSummary: A simplified natural language summary (max 3 sentences).
    6. progression: An array of 5 points representing disease progression over 5 years if untreated.
       [{ timeframe: "Year 1", severity: number (0-100), description: string }, ... "Year 5"]
    7. biomarkers: An array of relevant imaging biomarkers or signs checked.
       [{ name: string, status: "Detected" | "Not Detected" | "Inconclusive", significance: "High" | "Medium" | "Low" }]
    8. medicationInteractions: [string] (List potential interactions. If none/unknown, state that.)
    9. biasAssessment: string (Evaluate potential demographic bias.)
    `;

    // Use generateContentStream for Step 2
    const combinedRespStream = await ai.models.generateContentStream({
        model: modelId,
        contents: { parts: [{ text: combinedPrompt }] },
        config: { 
            responseMimeType: "application/json", 
            temperature: 0.2,
            thinkingConfig: { thinkingBudget: thinkingSettings.budget }
        }
    });

    let accumulatedText = "";

    for await (const chunk of combinedRespStream) {
        // Fix: Use chunk.text property, not method
        accumulatedText += (chunk.text || "");
        
        // Try to parse partial JSON
        try {
            const fixedJson = fixJson(accumulatedText);
            const partialData = JSON.parse(fixedJson);
            
            // Update current result with whatever fields are available
            currentResult = {
                ...currentResult,
                reasoning: partialData.medicalReasoning || currentResult.reasoning,
                risk: partialData.risk || currentResult.risk,
                recommendations: partialData.recommendations || currentResult.recommendations,
                glossary: partialData.glossary || currentResult.glossary,
                audioSummary: partialData.audioSummary || currentResult.audioSummary,
                progression: partialData.progression || currentResult.progression,
                biomarkers: partialData.biomarkers || currentResult.biomarkers,
                medicationInteractions: partialData.medicationInteractions || currentResult.medicationInteractions,
                biasAssessment: partialData.biasAssessment || currentResult.biasAssessment
            };

            if (onPartialUpdate) {
                onPartialUpdate(currentResult);
            }
        } catch (e) {
            // Ignore stream parse errors
        }
    }

    // --- NEW: Real-time Research Step ---
    let researchData: ResearchData | undefined;
    const primaryDiagnosis = currentResult.reasoning?.differentialDiagnosis?.[0]?.diagnosis;
    
    if (primaryDiagnosis && primaryDiagnosis !== "Unknown") {
        onProgress(`Fetching live guidelines for ${primaryDiagnosis}...`);
        researchData = await performMedicalResearch(primaryDiagnosis, apiKey);
        currentResult.research = researchData;
        if (onPartialUpdate) onPartialUpdate(currentResult);
    }

    currentResult.costStats = calculateCostStats(resolution, startTime);

    // Cache the result
    analysisCache.set(cacheKey, currentResult);

    return currentResult;
};

export const analyzeRegion = async (
    file: File | string, // File object, base64 Data URL, or Blob URL
    apiKey: string,
    x: number, // 0-1
    y: number  // 0-1
): Promise<RegionAnalysisResult> => {
    if (!apiKey) throw new Error("API Key is required");

    const ai = new GoogleGenAI({ apiKey });
    const modelId = 'gemini-3-pro-preview';
    
    let base64Image = '';
    let mimeType = '';

    if (file instanceof File) {
        base64Image = await fileToBase64(file);
        mimeType = file.type;
    } else if (typeof file === 'string') {
        if (file.startsWith('blob:')) {
            // Fetch the blob from the URL
            try {
                const response = await fetch(file);
                const blob = await response.blob();
                base64Image = await fileToBase64(blob);
                mimeType = blob.type;
            } catch (e) {
                console.error("Failed to fetch blob from URL", e);
                return { structure: "Error", observation: "Could not load image resource.", concern: "Fetch Error" };
            }
        } else if (file.includes(',')) {
             // Assume Data URL
             try {
                base64Image = file.split(',')[1];
                mimeType = file.split(';')[0].split(':')[1];
             } catch (e) {
                 console.error("Invalid data URL format", e);
                 return { structure: "Error", observation: "Invalid image data format.", concern: "Data Error" };
             }
        } else {
             // Fallback: Try treating as raw base64 if possible, but we need mimetype. 
             // Without mimetype we can't send inlineData reliably.
             console.error("Unsupported string format for analyzeRegion");
             return { structure: "Error", observation: "Unsupported image format.", concern: "Format Error" };
        }
    }

    // Convert normalized coords to approximate pixel location description for context
    const xPct = Math.round(x * 100);
    const yPct = Math.round(y * 100);

    const prompt = `
    Analyze the specific region of this medical image at coordinates (X: ${xPct}%, Y: ${yPct}%).
    Focus specifically on the tissue/structure at this precise location.
    
    Return JSON:
    {
        "structure": "Name of the anatomical structure at this point",
        "observation": "Detailed visual observation of this specific spot",
        "concern": "Is this area normal or abnormal? Why?"
    }
    `;

    const result = await ai.models.generateContent({
        model: modelId,
        contents: {
            parts: [
                { text: prompt },
                {
                    inlineData: {
                        mimeType: mimeType,
                        data: base64Image
                    }
                }
            ]
        },
        config: {
            responseMimeType: "application/json",
            temperature: 0.1,
        }
    });

    try {
        return JSON.parse(result.text || "{}");
    } catch (e) {
        return { structure: "Unknown", observation: "Could not analyze specific region.", concern: "Analysis Error" };
    }
};

export const analyzeVoice = async (
    audioBlob: Blob,
    apiKey: string,
    providedTranscript: string
): Promise<VoiceAnalysis> => {
    if (!apiKey) throw new Error("API Key is required");

    const ai = new GoogleGenAI({ apiKey });
    const modelId = 'gemini-3-pro-preview'; // Updated to 3 Pro as requested

    const base64Audio = await fileToBase64(audioBlob);

    const prompt = `
    You are an AI medical assistant specializing in voice analysis.
    Analyze the attached audio recording of a patient.
    
    Transcript provided by client: "${providedTranscript}"

    Return a JSON object with:
    - transcript: Corrected transcript based on audio.
    - detectedSymptoms: Array of symptoms mentioned or inferred.
    - emotionalState: One of 'Calm', 'Stressed', 'Anxious', 'Pain-Distress', 'Neutral'.
    - stressLevel: 0-100 score.
    - clarityScore: 0-100 score.
    - summary: Brief medical summary.
    - confidence: High/Medium/Low.
    - language: Detected language.
    `;

    const result = await ai.models.generateContent({
        model: modelId,
        contents: {
            parts: [
                { text: prompt },
                {
                    inlineData: {
                        mimeType: audioBlob.type || 'audio/webm',
                        data: base64Audio
                    }
                }
            ]
        },
        config: {
            responseMimeType: "application/json",
            temperature: 0.2,
        }
    });

    const text = result.text || "{}";
    let data: any = {};
    try {
        data = JSON.parse(text);
    } catch (e) {
        data = {
            transcript: providedTranscript,
            detectedSymptoms: [],
            emotionalState: "Neutral",
            stressLevel: "0",
            clarityScore: "0",
            summary: "Analysis failed.",
            confidence: "Low",
            language: "Unknown"
        };
    }

    return {
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        transcript: data.transcript || providedTranscript,
        detectedSymptoms: data.detectedSymptoms || [],
        emotionalState: data.emotionalState || "Neutral",
        stressLevel: data.stressLevel || "0",
        clarityScore: data.clarityScore || "0",
        summary: data.summary || "No summary available.",
        confidence: data.confidence || "Low",
        language: data.language || "English"
    };
};

export const createChatSession = (
    apiKey: string,
    analysis: FullAnalysis,
    patientContext?: PatientContext
): Chat => {
    const ai = new GoogleGenAI({ apiKey });
    
    // Construct a rich context system instruction
    const diagnosis = analysis.reasoning.differentialDiagnosis[0]?.diagnosis || "Undetermined";
    const findings = analysis.vision?.abnormalities || analysis.documents?.summary || "No specific findings.";
    const risk = analysis.risk.riskLevel;
    
    const contextStr = `
    You are an advanced AI Medical Assistant (BioSignature Decoder).
    You are chatting with a physician or patient about a specific case.
    
    CURRENT CASE CONTEXT:
    - Diagnosis: ${diagnosis}
    - Risk Level: ${risk}
    - Key Findings: ${findings}
    - Patient Info: ${patientContext?.age || 'N/A'} ${patientContext?.gender || ''}
    - Clinical Significance: ${analysis.reasoning.clinicalSignificance}
    
    Your Goal: Answer questions about this specific case, explain the diagnosis, suggest treatments based on the findings, or clarify medical terms.
    Be professional, empathetic, and clear. Always remind the user you are an AI assistant if they ask for definitive medical advice.
    `;

    return ai.chats.create({
        model: 'gemini-3-pro-preview',
        config: {
            systemInstruction: contextStr,
            temperature: 0.4, // Balanced for conversation
        }
    });
};