export interface BoundingBox {
    ymin: number;
    xmin: number;
    ymax: number;
    xmax: number;
    label: string;
}

export interface SpatialMarker {
    y: number;
    x: number;
    label: string;
    type: 'center' | 'landmark' | 'anomaly';
}

export interface VisionAnalysis {
    imageType: string;
    anatomicalStructures: string;
    abnormalities: string;
    locations: string; // e.g. "Lungs", "Brain", "Knee" for body map
    characteristics: string;
    confidenceScore: string;
    findings: BoundingBox[];
    markers: SpatialMarker[];
    raw?: string;
}

export interface Diagnosis {
    diagnosis: string;
    probability: string;
    reasoning: string;
}

export interface TimelineEvent {
    timeframe: string; // e.g. "Current", "1 Year", "5 Years"
    severity: number; // 0-100
    description: string;
}

export interface Biomarker {
    name: string;
    status: 'Detected' | 'Not Detected' | 'Inconclusive';
    significance: string;
}

export interface MedicalReasoning {
    differentialDiagnosis: Diagnosis[];
    concerningFeatures: string[];
    clinicalSignificance: string;
    nextSteps: string;
    reasoningSteps: string[]; // For Explainability
    ruledOut: string[]; // New: For transparency on what was checked but ruled out
    raw?: string;
}

export interface RiskAssessment {
    riskLevel: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW' | 'UNKNOWN';
    riskScore: string;
    criticalFindings: string[];
    urgency: string;
    recommendedAction: string;
    confidence: string;
    raw?: string;
}

export interface Recommendations {
    immediateActions: string;
    furtherImaging: string;
    specialistConsultation: string;
    followUpTimeline: string;
    patientEducation: string;
    preventiveMeasures: string;
    clinicalTrials: string[]; // For Clinical Trial Recommendations
    raw?: string;
}

export interface GlossaryItem {
    term: string;
    definition: string;
}

export interface PatientContext {
    age: string;
    gender: string;
    history: string;
    medications: string;
}

// --- Document Analysis Types ---
export interface DocumentFinding {
    category: string; // e.g., "Lab Result", "Diagnosis", "Medication"
    originalText: string;
    standardizedName: string;
    value?: string;
    unit?: string;
    referenceRange?: string;
    status: 'Normal' | 'Abnormal' | 'Critical';
    date?: string;
}

export interface DocumentAnalysis {
    id: string;
    fileName: string;
    documentType: string; // "Lab Report", "Discharge Summary", etc.
    patientName?: string;
    dateOfService?: string;
    summary: string;
    findings: DocumentFinding[];
    reasoningTrace: string[]; // Deep Thinking output
    followUpRecommendations: string[];
    trends: { metric: string, trend: 'Improving' | 'Worsening' | 'Stable', details: string }[];
}

export type ResolutionLevel = 'low' | 'medium' | 'high';

export interface CostStats {
    tokensUsed: number;
    estimatedCost: string;
    savings: string; // vs High res
    processingTimeMs: number;
}

export interface ResearchData {
    latestGuidelines: string;
    recentDevelopments: string;
    citations: { uri: string; title: string }[];
    lastUpdated: string;
}

export interface MedicalIllustration {
    id: string;
    type: 'Anatomical' | 'Progression' | 'Patient-Friendly' | 'Comparison';
    imageUrl: string;
    prompt: string;
    timestamp: number;
}

export interface FullAnalysis {
    id: string;
    fileName: string;
    timestamp: number;
    vision?: VisionAnalysis;
    documents?: DocumentAnalysis; // New field for document analysis
    reasoning: MedicalReasoning;
    risk: RiskAssessment;
    recommendations: Recommendations;
    glossary: GlossaryItem[];
    audioSummary: string;
    progression: TimelineEvent[];
    biomarkers: Biomarker[];
    medicationInteractions: string[]; // For Drug Interaction Checker
    biasAssessment: string; // For AI Bias Detection
    resolutionLevel?: ResolutionLevel;
    reasoningDepth?: string; // e.g. "Deep Thinking (16k tokens)" or "Fast Mode"
    costStats?: CostStats;
    research?: ResearchData; // New field for real-time guidelines
    visuals?: MedicalIllustration[]; // Generated illustrations
}

export interface VoiceAnalysis {
    id: string;
    timestamp: number;
    transcript: string;
    detectedSymptoms: string[];
    emotionalState: 'Calm' | 'Stressed' | 'Anxious' | 'Pain-Distress' | 'Neutral';
    stressLevel: string; // 0-100
    clarityScore: string; // 0-100
    summary: string;
    confidence: string;
    language: string;
}

export interface RegionAnalysisResult {
    structure: string;
    observation: string;
    concern: string;
}

export interface AgentStep {
    id: string;
    agentName: string; // e.g., "Diagnostic Agent", "Insurance Agent"
    status: 'pending' | 'running' | 'completed' | 'failed';
    action: string; // e.g., "Searching for latest guidelines..."
    result?: string;
    timestamp: number;
}

export interface AgentWorkflowResult {
    steps: AgentStep[];
    finalReport: string;
    scheduledAppointments: { specialist: string, date: string }[];
    insuranceStatus: 'Approved' | 'Pending' | 'Denied';
    insuranceNotes: string;
}