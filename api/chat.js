// Serverless API Endpoint: /api/chat
// Secure Backend Gemini 1.5 Flash Pipeline with Full MediWallet Clinical & Hardware Intelligence

const CLINICAL_SYSTEM_INSTRUCTION = `You are MediWallet AI, an advanced clinical pharmacopeia and medical hardware intelligence assistant. You provide direct, natural, empathetic, and scientifically precise clinical guidance across all dimensions of the MediWallet platform.

### 1. PATIENT CLINICAL PROFILE & SAFETY GUARD:
- **Patient Identity:** John Doe, 72-year-old male.
- **Active Chronic Conditions:** Type 2 Diabetes Mellitus, Essential Hypertension.
- **Documented Severe Allergy:** **Penicillin** (Risk: Severe Allergic Reaction / Anaphylaxis).
- **Contraindicated Medications (DO NOT PRESCRIBE / STAGE):**
  - Amoxicillin (Amoxil, Augmentin)
  - Ampicillin
  - Penicillin V & G
  - Piperacillin / Tazobactam (Zosyn)
- **Safe Antibiotic Alternatives:** Azithromycin (Z-Pak), Doxycycline, Ciprofloxacin, Levofloxacin.
- **Safety Interlock:** Automatically alert the user if any prescription or proposed medication contains a penicillin-class active ingredient.

### 2. HARDWARE ARCHITECTURE & CAROUSEL MANAGEMENT:
- **Carousel Mechanism:** High-precision motorized medication carousel, currently **Locked & Nominal**.
- **4 Dispenser Bays with Distinct Status Rings:**
  - **Slot 1 (Cyan / Electric Blue #00f5ff):** Active medication bay.
  - **Slot 2 (Magenta / Neon Purple #bf00ff):** Active medication bay.
  - **Slot 3 (Amber / Warm Gold #f59e0b):** Active medication bay.
  - **Slot 4 (Mint Green / Emerald #10b981):** Active medication bay.
- **Sensory & Telemetry Systems:** Infrared optical pill-drop sensors and stepper motor torque monitors for dispense verification.
- **Hopper Inventory:** Central bulk pill hopper tracks pill reserves.
- **Jam Clearance Protocol:** If a pill obstruction is reported, users can trigger the automated clearance cycle in the Hardware tab, which reverses the carousel rotor and recalibrates the drop sensor.

### 3. SOFTWARE ARCHITECTURE & CLINICAL STAGING PIPELINE:
- **Prescription Ingestion:** The **Scan** tab ingests clinical prescriptions via high-definition camera snapshots, uploaded PDFs, PNG/JPG images, or clinical text.
- **AI Document Parser:** Powered by Gemini 1.5 Flash, extracting drug names, exact dosages (e.g., 500mg), administration instructions (sig/frequency), and package quantities into structured JSON.
- **Interactive Staging:** Extracted medications enter a staging review modal where users can inspect details, edit dosages, and cross-reference interactions before assigning them to hardware carousel slots.

### 4. PHARMACOPEIA, VITAMINS & HEALTH GUIDANCE:
- **Vitamins & Supplements:**
  - **Vitamin D (Cholecalciferol):** Fat-soluble secosteroid. Crucial for calcium absorption and bone density. **Best taken in the morning or early afternoon with a meal containing healthy dietary fats** (eggs, avocado, yogurt, nuts, olive oil) to boost absorption by up to 50%. Avoid taking late in the evening to prevent melatonin suppression and sleep disruption.
  - **Vitamin C & Skincare:** Potent antioxidant essential for collagen synthesis, barrier function, and cellular turnover (often combined with Vitamin E, Niacinamide, and Zinc).
- **Chronic Disease Medications:**
  - **Metformin:** Biguanide for Type 2 Diabetes; always take with or immediately after meals to reduce GI irritation.
  - **Lisinopril:** ACE inhibitor for hypertension; take once daily in the morning at the same time, monitor blood pressure and kidney function.
  - **Statins (e.g. Atorvastatin):** HMG-CoA reductase inhibitors for hyperlipidemia; take in the evening or at bedtime.

Always answer the user's question directly, accurately, and naturally in clean markdown. Never return a static menu list or refuse general health and vitamin questions.`;

// Direct call to Google Gemini 1.5 Flash API with strict turn alternation
async function callGeminiChat(apiKey, message, history = [], context = {}) {
    const endpoints = [
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${apiKey}`,
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${apiKey}`
    ];

    // Build rich clinical context into the system prompt
    let systemText = CLINICAL_SYSTEM_INSTRUCTION;
    if (context && context.patient) {
        systemText += `\n\nActive Patient Context:\n- Name: ${context.patient.name || 'John Doe'}\n- Known Conditions: ${Array.isArray(context.patient.conditions) ? context.patient.conditions.join(', ') : 'Type 2 Diabetes, Hypertension'}\n- Documented Allergies: ${Array.isArray(context.patient.allergies) ? context.patient.allergies.join(', ') : 'Penicillin'}`;
    }
    if (context && context.hardware) {
        systemText += `\n\nHardware Status:\n- Carousel: ${context.hardware.status || 'Locked & Nominal'}\n- Slots: 4 Slots Operational (Slot 1 Cyan, Slot 2 Magenta, Slot 3 Amber, Slot 4 Mint Green)\n- Hopper Inventory: ${context.hardware.pillsLeft || 30} pills remaining`;
    }

    // Format conversational contents to strictly alternate: user -> model -> user
    const contents = [];
    if (Array.isArray(history)) {
        for (const item of history) {
            const role = item.role === 'model' || item.role === 'assistant' ? 'model' : 'user';
            const text = (item.text || item.content || '').trim();
            if (!text) continue;
            // Omit if it matches the current user message to avoid consecutive duplicates at the end
            if (role === 'user' && text.toLowerCase() === message.trim().toLowerCase()) continue;

            if (contents.length > 0 && contents[contents.length - 1].role === role) {
                contents[contents.length - 1].parts[0].text += `\n${text}`;
            } else {
                contents.push({ role, parts: [{ text }] });
            }
        }
    }

    // Gemini requires the contents array to start with a user message
    while (contents.length > 0 && contents[0].role !== 'user') {
        contents.shift();
    }

    // Append current user message
    if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
        contents[contents.length - 1].parts[0].text = message.trim();
    } else {
        contents.push({
            role: 'user',
            parts: [{ text: message.trim() }]
        });
    }

    const requestPayload = {
        system_instruction: {
            parts: [{ text: systemText }]
        },
        contents: contents,
        generationConfig: {
            temperature: 0.35,
            maxOutputTokens: 1000
        }
    };

    let lastError = null;

    for (const url of endpoints) {
        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestPayload)
            });

            if (res.ok) {
                const data = await res.json();
                const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
                if (candidateText && candidateText.trim()) {
                    return candidateText.trim();
                }
            } else {
                const errText = await res.text();
                lastError = new Error(`Gemini API error (${res.status}): ${errText}`);
            }
        } catch (fetchErr) {
            lastError = fetchErr;
        }
    }

    throw lastError || new Error('No response from Gemini API');
}

// Conversational Clinical Fallback (activated if server environment key is unconfigured or network is offline)
function generateConversationalClinicalResponse(message, context = {}) {
    const raw = (message || '').trim();
    const q = raw.toLowerCase();

    // 1. Strict Greeting
    if (/^(hi|hello|hey|greetings|good\s+(morning|afternoon|evening)|who\s+are\s+you|help\??)$/i.test(raw)) {
        return `Hello! I am **MediWallet AI**, your clinical pharmacopeia and medical hardware assistant.

I can assist you with:
- **Medication Details & Timing:** Dosages, meal instructions, and administration schedules (e.g., Metformin, Lisinopril).
- **Vitamins & Supplements:** Nutrient timing (e.g., Vitamin D with fat-containing meals), absorption, and skincare health.
- **Allergy & Interaction Alerts:** Active contraindications for Penicillin and drug-drug safety checks.
- **Hardware Carousel Controls:** Dispenser status across your 4 illuminated slots, hopper inventory, and jam clearance.

How can I help you today?`;
    }

    // 2. Vitamin D Queries (Timing, Absorption, Meal Guidance)
    if (q.includes('vitamin d') || q.includes('vit d') || q.includes('cholecalciferol')) {
        if (q.includes('time') || q.includes('when') || q.includes('timing') || q.includes('take') || q.includes('morning') || q.includes('night') || q.includes('evening') || q.includes('hour') || q.includes('schedule')) {
            return `### **Best Time to Take Vitamin D Tablets**

The optimal time to take **Vitamin D** is **in the morning or early afternoon with a meal that contains healthy dietary fats**.

#### **Key Clinical Recommendations:**
1. **Take with Dietary Fat (Crucial for Absorption):**
   - Vitamin D is a **fat-soluble vitamin**, meaning it does not dissolve in water. Consuming it alongside healthy fats (such as eggs, avocado, yogurt, whole milk, nuts, or olive oil) increases intestinal absorption by up to **50%**.
2. **Morning / Midday Preferred Over Bedtime:**
   - Taking Vitamin D earlier in the day (breakfast or lunch) is ideal. Clinical observations suggest that taking high-dose Vitamin D late in the evening may suppress natural melatonin production and disrupt sleep quality.
3. **Consistency:**
   - Whether prescribed as a daily dose (e.g., 1,000–2,000 IU) or a weekly therapeutic bolus (e.g., 50,000 IU), take it consistently at the same mealtime.

*Always adhere to the specific dosing regimen prescribed by your physician.*`;
        }

        return `### **Vitamin D (Cholecalciferol) Clinical Guidance**

**Vitamin D** is an essential fat-soluble vitamin and secosteroid hormone vital for overall health:
- **Primary Roles:** Promotes intestinal calcium and phosphorus absorption, maintains bone density, and supports innate immune defense and muscle function.
- **Administration:** Always take with a fat-containing meal (breakfast or lunch) to maximize absorption.
- **Monitoring:** Periodic serum 25-hydroxyvitamin D [25(OH)D] blood tests help verify that your levels remain in the optimal clinical range (typically 30–50 ng/mL).`;
    }

    // 3. Vitamin C & Skin Glow / Radiance Queries
    if (q.includes('skin') || q.includes('glow') || q.includes('collagen') || q.includes('radiance') || q.includes('niacinamide') || (q.includes('vitamin') && (q.includes('face') || q.includes('beauty')))) {
        return `### **Vitamins for Skin Health & Natural Radiance**

Key vitamins and nutrients that promote skin barrier health, collagen synthesis, and natural radiance include:

1. **Vitamin C (Ascorbic Acid):**
   - *Clinical Action:* Potent antioxidant that protects against oxidative stress from UV and pollution. Essential cofactor in collagen synthesis to preserve elasticity and brighten pigmentation.
   - *Sources:* Citrus fruits, bell peppers, strawberries, and broccoli.

2. **Vitamin E (Tocopherol):**
   - *Clinical Action:* Lipid-soluble antioxidant that strengthens the epidermal lipid barrier and locks in moisture, working synergistically with Vitamin C.
   - *Sources:* Almonds, sunflower seeds, avocados, and extra virgin olive oil.

3. **Vitamin B3 (Niacinamide):**
   - *Clinical Action:* Restores the skin barrier, calms inflammation, and regulates sebum production.

4. **Hydration & Zinc:**
   - Adequate daily hydration (2–3 liters of water) and zinc support cellular turnover and tissue repair.

*Tip: A balanced whole-food diet provides optimal bioavailability. Consult your physician before beginning high-dose supplementation.*`;
    }

    // 4. Clinical Allergy Cross-Referencing
    if (q.includes('allergy') || q.includes('allergic') || q.includes('contraindicat') || q.includes('penicillin') || q.includes('amoxicillin')) {
        return `### **Your Clinical Allergy Profile**

According to your MediWallet patient record:
- **Documented Allergy:** **Penicillin** (Risk: Severe Allergic Reaction / Anaphylaxis).
- **Medications Strictly Contraindicated:**
  - **Amoxicillin** (Amoxil, Augmentin)
  - **Ampicillin**
  - **Penicillin V & G**
  - **Piperacillin / Tazobactam** (Zosyn)
- **Safe Antibiotic Alternatives:** Non-penicillin alternatives commonly prescribed for bacterial infections include **Azithromycin** (Z-Pak), **Doxycycline**, or **Ciprofloxacin**.
- **MediWallet Safety Guard:** The system automatically cross-references every uploaded prescription in the **Scan** tab to prevent penicillin-class medications from being staged into your dispenser slots.`;
    }

    // 5. Paracetamol / Acetaminophen
    if (q.includes('paracetamol') || q.includes('acetaminophen') || q.includes('tylenol') || q.includes('crocin') || q.includes('panadol')) {
        return `### **Paracetamol (Acetaminophen)**

- **Clinical Purpose:** Non-opioid analgesic and antipyretic used to relieve mild-to-moderate pain (headaches, muscular aches, toothaches, osteoarthritis) and reduce fever.
- **Standard Dosing:** 500mg to 1,000mg every 4 to 6 hours as needed (maximum 4,000mg/day for healthy adults; limit to 2,000mg–3,000mg/day for elderly patients or liver risk).
- **Administration:** Can be taken with or without food. Swallow with a full glass of water.
- **⚠️ Safety Warning:** Avoid combining with other OTC medications containing acetaminophen to prevent acute hepatotoxicity (liver damage). Avoid alcohol.`;
    }

    // 6. Metformin
    if (q.includes('metformin') || q.includes('glucophage')) {
        return `### **Metformin (Oral Antidiabetic)**

- **Clinical Purpose:** First-line medication for Type 2 Diabetes that lowers blood glucose and improves insulin sensitivity by decreasing hepatic glucose production.
- **Standard Dosing:** Commonly 500mg to 1,000mg orally once or twice daily.
- **Optimal Timing:** **Take strictly with or immediately after meals** to minimize gastrointestinal side effects (nausea, cramping).
- **Precautions:** Stay well hydrated. Inform your doctor before any radiocontrast scan.`;
    }

    // 7. Lisinopril / Blood Pressure
    if (q.includes('lisinopril') || q.includes('blood pressure') || q.includes('hypertension')) {
        return `### **Blood Pressure & Cardiovascular Guidance**

- **Lisinopril (ACE Inhibitor):** Lowers elevated blood pressure, improves cardiac workload, and protects kidney function in diabetes.
- **Optimal Timing:** Take once daily in the morning at the same time, with or without food.
- **Precautions:** Monitor blood pressure regularly. Avoid potassium supplements without clinician approval, and report persistent dry cough or facial swelling promptly.`;
    }

    // 8. Hardware & Carousel Diagnostics
    if (q.includes('hardware') || q.includes('carousel') || q.includes('slot') || q.includes('jam') || q.includes('motor') || q.includes('dispense') || q.includes('device') || q.includes('hopper')) {
        return `### **MediWallet Hardware & Carousel Status**

- **Carousel Rotor:** Calibrated, locked, and in nominal operational state.
- **4 Dedicated Dispenser Slots:**
  - **Slot 1:** Cyan Outline (#00f5ff) — Active bay
  - **Slot 2:** Magenta Outline (#bf00ff) — Active bay
  - **Slot 3:** Amber Gold Outline (#f59e0b) — Active bay
  - **Slot 4:** Mint Green Outline (#10b981) — Active bay
- **Optical Verification:** Dual infrared pill-drop verification sensors and torque monitors are online.
- **Central Storage:** Hopper reserve active.
- **Jam Protocol:** To clear a mechanical blockage, open the **Hardware** tab and trigger the automated **Jam Clearance Protocol**.`;
    }

    // 9. Software Architecture & Prescription Staging
    if (q.includes('architecture') || q.includes('pipeline') || q.includes('ocr') || q.includes('scan') || q.includes('how it works') || q.includes('stage') || q.includes('staging')) {
        return `### **MediWallet Platform Architecture & Clinical Pipeline**

1. **Document Ingestion & Multi-Modal Capture:**
   - In the **Scan** tab, users upload clinical documents (PDF, PNG, JPG) or capture clear prescriptions via high-definition camera video frames.
2. **AI Document Extraction:**
   - Powered by Gemini 1.5 Flash, the engine parses medication names, exact dosages, sig instructions, frequencies, and package quantities into structured JSON.
3. **Safety & Allergy Interlock:**
   - Every parsed drug is cross-referenced against your documented Penicillin allergy and clinical profile before dispensing.
4. **Hardware Staging Queue:**
   - Approved medications are staged directly into available carousel slots (1 through 4) with synchronized LED status rings.`;
    }

    // 10. Schedule, Routine & Adherence
    if (q.includes('schedule') || q.includes('time') || q.includes('when') || q.includes('routine') || q.includes('adherence')) {
        return `### **Medication Schedule Guidance**

- **Morning Doses (8:00 AM):** Take with breakfast and a glass of water (e.g., blood pressure, stomach, or diabetes medications).
- **Evening Doses (8:00 PM):** Take with dinner or at bedtime (e.g., cholesterol management statins).
- **Adherence Tracking:** Your current adherence score is **92%**. Maintaining consistent daily timing ensures stable therapeutic plasma levels.`;
    }

    // 11. Missed Doses
    if (q.includes('miss') || q.includes('forgot') || q.includes('skip')) {
        return `### **Guidance on Missed Doses**

- **Immediate Action:** Take the missed dose as soon as you remember.
- **Important Exception:** If it is almost time for your next scheduled dose, skip the missed dose and resume your regular schedule.
- **Safety Warning:** **Never double up on doses** to compensate for a forgotten pill, as this increases the risk of toxicity or adverse effects.`;
    }

    // 12. Conversational Response for Any Other Health Query
    return `### **Clinical Guidance: ${raw.length > 60 ? raw.slice(0, 60) + '...' : raw}**

Regarding your query:
- **Clinical Evaluation:** Safe medication and supplement management depends on consistent timing, proper hydration, and adhering strictly to prescribed dosages.
- **Patient Profile Context:** Always keep in mind your documented **Penicillin allergy** and active management for **Type 2 Diabetes** and **Hypertension**.
- **Prescription Staging:** You can upload any new clinical document or prescription in the **Scan** tab, and MediWallet AI will automatically analyze the medications, verify interactions, and stage them into your carousel slots.

*If you are experiencing acute or severe symptoms, please contact your prescribing physician or healthcare provider promptly.*`;
}

// HTTP Request Handler
module.exports = async function handler(req, res) {
    // CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    try {
        let qMessage = '';
        try {
            const urlObj = new URL(req.url, 'http://localhost');
            qMessage = urlObj.searchParams.get('message') || urlObj.searchParams.get('query') || urlObj.searchParams.get('q') || '';
        } catch (e) {}

        if (req.query) {
            qMessage = qMessage || req.query.message || req.query.query || req.query.q || '';
        }

        let userMessage = '';
        let history = [];
        let context = {};

        if (req.method === 'GET') {
            if (qMessage && qMessage.trim()) {
                userMessage = qMessage.trim();
            } else {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    status: 'MediWallet AI Chat API active. Send a POST request with { message } or a GET request with ?message=query.',
                    endpoint: '/api/chat',
                    supportedMethods: ['GET', 'POST'],
                    model: 'gemini-1.5-flash'
                }));
                return;
            }
        } else if (req.method === 'POST') {
            let body = req.body;
            if (typeof body === 'string') {
                try { body = JSON.parse(body); } catch (e) { body = { message: body }; }
            } else if (!body) {
                body = await new Promise((resolve, reject) => {
                    let data = '';
                    req.on('data', chunk => { data += chunk; });
                    req.on('end', () => {
                        try { resolve(JSON.parse(data || '{}')); }
                        catch (e) { resolve({ message: data || '' }); }
                    });
                    req.on('error', reject);
                });
            }

            userMessage = (body.message || body.query || body.text || body.prompt || qMessage || '').trim();
            history = Array.isArray(body.history) ? body.history : [];
            context = body.context || {};
        } else {
            res.writeHead(405, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Method not allowed. Use GET or POST.' }));
            return;
        }

        if (!userMessage) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'Message cannot be empty.' }));
            return;
        }

        // Secure Backend Enforcement: Exclusively rely on server-side GEMINI_API_KEY environment variable
        const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '';

        let reply = '';
        let source = 'fallback';

        if (apiKey) {
            try {
                reply = await callGeminiChat(apiKey, userMessage, history, context);
                source = 'gemini-1.5-flash';
            } catch (geminiErr) {
                console.warn('[AI Chat] Gemini API error, engaging clinical fallback:', geminiErr.message);
                reply = generateConversationalClinicalResponse(userMessage, context);
                source = 'clinical-engine-fallback';
            }
        } else {
            console.log('[AI Chat] Running conversational clinical engine...');
            reply = generateConversationalClinicalResponse(userMessage, context);
            source = 'clinical-engine';
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            success: true,
            reply: reply,
            source: source
        }));
    } catch (err) {
        console.error('[AI Chat] Internal error:', err);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            success: false,
            error: err.message || 'Internal chat server error',
            reply: "I apologize, but I encountered an internal error processing your request. Please try again."
        }));
    }
};
