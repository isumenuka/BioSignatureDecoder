import { GoogleGenAI, FunctionDeclaration, Type, Tool } from "@google/genai";
import { FullAnalysis, PatientContext, AgentWorkflowResult, AgentStep } from "../types";

/**
 * Agent Service
 * Defines autonomous agents for medical workflow orchestration.
 * Uses a hybrid model approach: 
 * - Gemini 3 Pro for Research (Grounding)
 * - Gemini 2.5 Flash for Orchestration (Function Calling)
 */

// --- Tool Definitions ---

// 1. Calculator Tool (Code Execution Simulation)
const calculateRiskScoreTool: FunctionDeclaration = {
    name: 'calculateRiskScore',
    description: 'Calculates a standardized medical risk score based on age, symptoms, and severity.',
    parameters: {
        type: Type.OBJECT,
        properties: {
            age: { type: Type.NUMBER, description: "Patient age" },
            severity: { type: Type.NUMBER, description: "Condition severity 0-100" },
            hasComorbidities: { type: Type.BOOLEAN, description: "True if patient has history" }
        },
        required: ['age', 'severity']
    }
};

// 2. Scheduling Tool (API Integration Simulation)
const scheduleAppointmentTool: FunctionDeclaration = {
    name: 'scheduleAppointment',
    description: 'Schedules an appointment with a specialist.',
    parameters: {
        type: Type.OBJECT,
        properties: {
            specialistType: { type: Type.STRING, description: "e.g. Cardiologist, Oncologist" },
            urgency: { type: Type.STRING, description: "High, Medium, Low" },
            preferredDate: { type: Type.STRING, description: "YYYY-MM-DD" }
        },
        required: ['specialistType', 'urgency']
    }
};

// 3. Insurance Tool (API Integration Simulation)
const verifyInsuranceTool: FunctionDeclaration = {
    name: 'verifyInsurance',
    description: 'Checks insurance pre-authorization for a procedure.',
    parameters: {
        type: Type.OBJECT,
        properties: {
            procedureCode: { type: Type.STRING, description: "CPT code e.g. 71020" },
            diagnosisCode: { type: Type.STRING, description: "ICD-10 code" }
        },
        required: ['procedureCode']
    }
};

// Separate tools configuration to avoid conflicts
const orchestratorTools: Tool[] = [
    { functionDeclarations: [calculateRiskScoreTool, scheduleAppointmentTool, verifyInsuranceTool] }
];

// --- Helper to execute simulated tools ---
const executeFunctionCall = async (name: string, args: any): Promise<any> => {
    console.log(`[Agent Tool Execution] ${name}`, args);
    await new Promise(r => setTimeout(r, 800)); // Simulate network latency

    if (name === 'calculateRiskScore') {
        const baseScore = args.severity || 50;
        const ageFactor = (args.age || 40) > 60 ? 1.2 : 1.0;
        const comorbidityFactor = args.hasComorbidities ? 1.3 : 1.0;
        const score = Math.min(100, Math.round(baseScore * ageFactor * comorbidityFactor));
        return { score: score, level: score > 80 ? 'Critical' : score > 50 ? 'High' : 'Moderate' };
    }

    if (name === 'scheduleAppointment') {
        // Return a date 2 days from now for High urgency, 7 days for Low
        const daysToAdd = args.urgency === 'High' ? 2 : 7;
        const date = new Date();
        date.setDate(date.getDate() + daysToAdd);
        return { 
            status: 'Confirmed', 
            appointmentId: `APT-${Math.floor(Math.random() * 10000)}`,
            date: date.toLocaleDateString(), 
            specialist: args.specialistType 
        };
    }

    if (name === 'verifyInsurance') {
        // Randomly approve most, simulate denial for specific edge cases if needed
        return { 
            status: 'Approved', 
            authCode: `AUTH-${Math.floor(Math.random() * 100000)}`,
            copay: '$50.00'
        };
    }

    return { error: 'Unknown function' };
};


export const runAgentWorkflow = async (
    analysis: FullAnalysis,
    patient: PatientContext,
    apiKey: string,
    onStepUpdate: (step: AgentStep) => void
): Promise<AgentWorkflowResult> => {
    
    if (!apiKey) throw new Error("API Key required for agents");

    const ai = new GoogleGenAI({ apiKey });
    
    // Model selection strategy:
    // - gemini-3-pro-preview: Best for Research/Reasoning (Grounding)
    // - gemini-2.5-flash: Best for Tool Use/Function Calling (Orchestration) to avoid "unsupported" errors
    const researchModel = 'gemini-3-pro-preview';
    const orchestratorModel = 'gemini-2.5-flash';

    // Initial state
    const workflowSteps: AgentStep[] = [];
    const appointments: { specialist: string, date: string }[] = [];
    let insuranceStatus: 'Approved' | 'Pending' | 'Denied' = 'Pending';
    let insuranceNotes = '';

    const addStep = (agentName: string, action: string, status: 'running' | 'completed' | 'failed' = 'running', result?: string) => {
        const id = crypto.randomUUID();
        const step: AgentStep = {
            id,
            agentName,
            action,
            status,
            result,
            timestamp: Date.now()
        };
        workflowSteps.push(step);
        onStepUpdate(step);
        return step;
    };

    try {
        // --- Agent 1: Clinical Researcher (Guideline Search) ---
        addStep("Clinical Researcher Agent", "Searching for latest 2024/2025 clinical guidelines...", "running");
        
        // We do a simple generation call with search tool enabled
        const researchPrompt = `
        Search for the latest 2024/2025 clinical guidelines for treating: ${analysis.reasoning.differentialDiagnosis[0]?.diagnosis || "Unknown Condition"}.
        Summarize the key treatment protocol in 2 sentences.
        `;

        const researchResp = await ai.models.generateContent({
            model: researchModel,
            contents: { parts: [{ text: researchPrompt }] },
            config: { tools: [{ googleSearch: {} }] } // Only search tool
        });
        
        const guidelineSummary = researchResp.text || "Guidelines retrieved.";
        addStep("Clinical Researcher Agent", "Guidelines retrieved", "completed", guidelineSummary);


        // --- Agent 2: Diagnostic Orchestrator (Tool User) ---
        addStep("Orchestrator Agent", "Calculating risk and scheduling resources...", "running");

        // Construct the prompt for the tool-using agent
        const orchestratorPrompt = `
        You are an autonomous medical workflow orchestrator.
        
        Patient Info: Age ${patient.age}, History: ${patient.history}
        Diagnosis: ${analysis.reasoning.differentialDiagnosis[0]?.diagnosis}
        Visual Severity: ${analysis.risk.riskScore}
        
        Task:
        1. Calculate the refined risk score using the 'calculateRiskScore' tool.
        2. Based on the risk, schedule an appointment with the appropriate specialist using 'scheduleAppointment'.
           - If Risk > 80: Schedule 'Urgent Care' or specific specialist immediately (High urgency).
           - If Risk > 50: Schedule specialist (Medium urgency).
        3. Verify insurance for a consultation (CPT 99203) using 'verifyInsurance'.

        Execute the tools sequentially.
        `;

        // Start chat session for multi-turn tool use using Flash model
        const chat = ai.chats.create({
            model: orchestratorModel,
            config: { tools: orchestratorTools } // Only function tools
        });

        let result = await chat.sendMessage({ message: orchestratorPrompt });
        
        // Loop to handle tool calls
        let loopCount = 0;
        while (result.functionCalls && result.functionCalls.length > 0 && loopCount < 5) {
            loopCount++;
            const functionResponseParts: any[] = [];

            for (const call of result.functionCalls) {
                addStep("Orchestrator Agent", `Executing ${call.name}...`, "running");
                
                const funcResult = await executeFunctionCall(call.name, call.args);
                
                // Update local state based on tool results for final report
                if (call.name === 'scheduleAppointment') {
                    appointments.push({ specialist: funcResult.specialist, date: funcResult.date });
                }
                if (call.name === 'verifyInsurance') {
                    insuranceStatus = funcResult.status === 'Approved' ? 'Approved' : 'Denied';
                    insuranceNotes = `Auth Code: ${funcResult.authCode || 'N/A'}, Co-pay: ${funcResult.copay || 'N/A'}`;
                }

                // Correctly structure the Part for function response
                functionResponseParts.push({
                    functionResponse: {
                        name: call.name,
                        response: { result: funcResult }
                    }
                });

                addStep("Orchestrator Agent", `Finished ${call.name}`, "completed", JSON.stringify(funcResult));
            }

            // Send tool outputs back to model
            // IMPORTANT: Wrap in object with 'message' property to satisfy SDK signature
            result = await chat.sendMessage({ message: functionResponseParts });
        }

        // Final text response from model
        const finalReport = result.text || "Workflow completed.";
        addStep("Orchestrator Agent", "Workflow finalized", "completed");

        return {
            steps: workflowSteps,
            finalReport,
            scheduledAppointments: appointments,
            insuranceStatus,
            insuranceNotes
        };

    } catch (error: any) {
        console.error("Agent Workflow Error", error);
        addStep("System", "Workflow failed", "failed", error.message);
        return {
            steps: workflowSteps,
            finalReport: "Workflow failed due to error.",
            scheduledAppointments: [],
            insuranceStatus: 'Pending',
            insuranceNotes: 'Error processing'
        };
    }
};