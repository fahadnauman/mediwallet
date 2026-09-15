// Serverless API Endpoint: /api/chat
// Direct AI Passthrough via Google Gemini 1.5 Flash with Natural Clinical Intelligence

const CLINICAL_SYSTEM_INSTRUCTION = `You are MediWallet AI, an expert, empathetic, and concise clinical assistant. Provide direct, natural, and helpful clinical responses to all health queries—including vitamins, skincare, wellness, nutrition, drug indications, safe dosages, administration timing, food interactions, and contraindications.
When the user asks about their personal allergies or conditions, reference their clinical profile:
- Patient Name: John Doe (Age: 72)
- Known Conditions: Type 2 Diabetes, Hypertension
- Documented Allergies: Penicillin (contraindicated: Amoxicillin, Ampicillin, Augmentin, Piperacillin)
- Carousel Hardware: Locked & Nominal (4 slots: Slot 1 Cyan, Slot 2 Magenta, Slot 3 Amber, Slot 4 Mint Green).
Always answer the user's question directly, accurately, and naturally in clean markdown. Never return a static menu list or refuse general health and vitamin questions.`;

const PHARMACOPEIA_KB = {
    'paracetamol': {
        name: 'Paracetamol (Acetaminophen)',
        aliases: ['paracetamol', 'acetaminophen', 'tylenol', 'panadol', 'crocin', 'calpol'],
        class: 'Non-Opioid Analgesic & Antipyretic',
        purpose: 'Relieves mild-to-moderate pain (headaches, muscular aches, backaches, osteoarthritis, toothaches) and reduces fever by inhibiting central prostaglandin synthesis.',
        dosage: '500mg to 1000mg PO every 4 to 6 hours as needed (maximum: 4,000mg/day for healthy adults; limit to 2,000mg-3,000mg/day for chronic use, elderly, or liver risk).',
        timing: 'Can be taken with or without food. Swallow with a full glass of water.',
        precautions: '⚠️ **Hepatotoxicity Warning**: Overdosing can cause acute liver failure. Avoid combining with other OTC medications containing acetaminophen. Avoid heavy alcohol intake.'
    },
    'ibuprofen': {
        name: 'Ibuprofen',
        aliases: ['ibuprofen', 'advil', 'motrin', 'brufen', 'nurofen'],
        class: 'Non-Steroidal Anti-Inflammatory Drug (NSAID)',
        purpose: 'Relieves inflammatory pain, joint stiffness, swelling, and reduces fever by reversibly inhibiting COX-1 and COX-2 enzymes.',
        dosage: '200mg to 400mg PO every 4 to 6 hours after meals (OTC max 1,200mg/day; prescription max 2,400mg/day).',
        timing: 'Always administer with food or milk to protect stomach lining.',
        precautions: 'Contraindicated in active peptic ulcer disease, GI bleeding, severe renal impairment, and late pregnancy.'
    },
    'aspirin': {
        name: 'Aspirin (Acetylsalicylic Acid)',
        aliases: ['aspirin', 'acetylsalicylic acid', 'ecosprin', 'bayer'],
        class: 'NSAID & Antiplatelet Agent',
        purpose: 'Cardioprotective therapy (low-dose 75mg–81mg daily) to prevent heart attack, ischemic stroke, and arterial blood clots. Also relieves pain and inflammation at higher doses.',
        dosage: 'Cardioprotective: 75mg to 100mg PO once daily. Analgesic: 325mg to 650mg PO every 4 to 6 hours.',
        timing: 'Take with food and water to minimize gastric irritation.',
        precautions: 'Risk of gastric bleeding. Contraindicated in children/adolescents with viral infections (Reye\'s syndrome risk).'
    },
    'metformin': {
        name: 'Metformin',
        aliases: ['metformin', 'glucophage'],
        class: 'Biguanide Oral Antidiabetic',
        purpose: 'Lowers blood glucose levels and improves insulin sensitivity in Type 2 Diabetes by reducing hepatic glucose production and improving peripheral glucose uptake.',
        dosage: 'Initiated at 500mg PO once or twice daily with meals; titrated up to 850mg or 1000mg BID (maximum 2,000mg–2,550mg/day).',
        timing: 'Take strictly with or immediately after meals to minimize GI side effects.',
        precautions: 'Stay hydrated. Monitor kidney function (eGFR). Withhold prior to iodinated radiocontrast scans due to lactic acidosis risk.'
    },
    'lisinopril': {
        name: 'Lisinopril',
        aliases: ['lisinopril', 'zestril', 'prinivil'],
        class: 'ACE Inhibitor',
        purpose: 'Lowers high blood pressure (hypertension), manages heart failure, and protects kidney function in diabetes.',
        dosage: 'Initial dose 10mg PO once daily; maintenance 20mg to 40mg PO once daily.',
        timing: 'Take once daily in the morning at the same time, with or without food.',
        precautions: '⚠️ Contraindicated in pregnancy. Monitor potassium and kidney function. Report persistent dry cough or facial swelling (angioedema).'
    },
    'atorvastatin': {
        name: 'Atorvastatin',
        aliases: ['atorvastatin', 'lipitor'],
        class: 'HMG-CoA Reductase Inhibitor (Statin)',
        purpose: 'Lowers LDL ("bad") cholesterol and triglycerides while raising HDL ("good") cholesterol, significantly reducing cardiovascular and stroke risk.',
        dosage: '10mg, 20mg, 40mg, or 80mg PO once daily.',
        timing: 'Take once daily in the evening or bedtime, with or without food.',
        precautions: 'Avoid large quantities of grapefruit juice. Report unexplained muscle soreness, tenderness, or weakness promptly.'
    },
    'amlodipine': {
        name: 'Amlodipine',
        aliases: ['amlodipine', 'norvasc'],
        class: 'Calcium Channel Blocker',
        purpose: 'Treats hypertension and chronic stable angina by relaxing peripheral vascular smooth muscle.',
        dosage: '2.5mg to 10mg PO once daily.',
        timing: 'Take once daily with or without food.',
        precautions: 'Monitor for peripheral edema (ankle/foot swelling) and dizziness.'
    },
    'losartan': {
        name: 'Losartan',
        aliases: ['losartan', 'cozaar'],
        class: 'Angiotensin II Receptor Blocker (ARB)',
        purpose: 'Treats hypertension and diabetic kidney disease while reducing stroke risk in hypertensive patients.',
        dosage: '25mg to 100mg PO once daily.',
        timing: 'Take once daily with or without food.',
        precautions: 'Contraindicated in pregnancy. Monitor potassium and renal parameters.'
    },
    'omeprazole': {
        name: 'Omeprazole',
        aliases: ['omeprazole', 'prilosec'],
        class: 'Proton Pump Inhibitor (PPI)',
        purpose: 'Suppresses stomach acid production to treat acid reflux (GERD), heartburn, and stomach ulcers.',
        dosage: '20mg to 40mg PO once daily.',
        timing: 'Take 30 to 60 minutes before breakfast on an empty stomach.',
        precautions: 'Swallow capsules whole without chewing. Long-term use requires monitoring magnesium and B12.'
    },
    'pantoprazole': {
        name: 'Pantoprazole',
        aliases: ['pantoprazole', 'protonix'],
        class: 'Proton Pump Inhibitor (PPI)',
        purpose: 'Treats erosive esophagitis, GERD, and hypersecretory stomach acid conditions.',
        dosage: '40mg PO once daily.',
        timing: 'Take 30 minutes before morning meal with water.',
        precautions: 'Do not crush or chew delayed-release tablets.'
    },
    'amoxicillin': {
        name: 'Amoxicillin',
        aliases: ['amoxicillin', 'amoxil'],
        class: 'Penicillin-Class Antibiotic',
        purpose: 'Broad-spectrum bactericidal antibiotic for ear, nose, throat, respiratory, and skin bacterial infections.',
        dosage: '500mg PO TID or 875mg PO BID.',
        timing: 'Take with food to prevent stomach upset. Finish full course.',
        precautions: '⚠️ **CRITICAL ALLERGY ALERT**: Strictly contraindicated in patients with Penicillin allergies (risk of severe anaphylaxis).'
    },
    'azithromycin': {
        name: 'Azithromycin',
        aliases: ['azithromycin', 'zithromax', 'z-pak'],
        class: 'Macrolide Antibiotic',
        purpose: 'Treats bacterial chest, pneumonia, throat, and skin infections. Safe, effective first-line alternative for penicillin-allergic patients.',
        dosage: 'Standard Z-Pack: 500mg Day 1, followed by 250mg once daily on Days 2–5.',
        timing: 'Take with or without food. Complete entire antibiotic course.',
        precautions: 'Notify clinician if experiencing heart palpitations.'
    },
    'doxycycline': {
        name: 'Doxycycline',
        aliases: ['doxycycline', 'vibramycin'],
        class: 'Tetracycline Antibiotic',
        purpose: 'Treats bacterial respiratory tract infections, acne vulgaris, and tick-borne diseases.',
        dosage: '100mg PO once or twice daily.',
        timing: 'Take with a full 8 oz glass of water and remain upright for 30 minutes to prevent esophageal irritation.',
        precautions: 'Avoid antacids, iron, or dairy within 2 hours. Causes sun sensitivity.'
    },
    'levothyroxine': {
        name: 'Levothyroxine',
        aliases: ['levothyroxine', 'synthroid', 'eltroxin'],
        class: 'Synthetic Thyroid Hormone (T4)',
        purpose: 'Normalizes metabolic rate in hypothyroidism (underactive thyroid).',
        dosage: '25mcg to 150mcg PO once daily individualized by TSH monitoring.',
        timing: 'Take once daily in the morning on an empty stomach with a full glass of water, 30–60 minutes before breakfast.',
        precautions: 'Separate from calcium, iron, or antacid supplements by at least 4 hours.'
    },
    'gabapentin': {
        name: 'Gabapentin',
        aliases: ['gabapentin', 'neurontin'],
        class: 'Neuropathic Pain Agent & Anticonvulsant',
        purpose: 'Relieves neuropathic nerve pain (such as diabetic peripheral neuropathy or shingles neuralgia) and controls partial seizures.',
        dosage: '300mg to 600mg PO TID (maintenance 900mg–1800mg/day).',
        timing: 'Take with or without food. Do not stop abruptly.',
        precautions: 'May cause drowsiness or unsteadiness. Avoid alcohol.'
    },
    'albuterol': {
        name: 'Albuterol (Salbutamol)',
        aliases: ['albuterol', 'salbutamol', 'ventolin', 'proair'],
        class: 'Beta-2 Agonist Bronchodilator',
        purpose: 'Rapid rescue relief and prevention of acute bronchospasm, asthma attacks, and COPD wheezing.',
        dosage: '1 to 2 inhalations (90mcg/puff) every 4 to 6 hours as needed for shortness of breath.',
        timing: 'Inhale promptly at onset of wheezing or 15 minutes before exercise.',
        precautions: 'May cause temporary mild hand tremor or fast heart rate.'
    }
};

async function callGeminiChat(apiKey, message, history = [], context = {}) {
    const endpoints = [
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${apiKey}`,
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${apiKey}`
    ];

    const contents = [];

    // System prompt with rich patient and hardware context
    let systemText = CLINICAL_SYSTEM_INSTRUCTION;
    if (context && context.patient) {
        systemText += `\n\nActive Patient Context:\n- Name: ${context.patient.name || 'John Doe'}\n- Known Conditions: ${Array.isArray(context.patient.conditions) ? context.patient.conditions.join(', ') : 'Type 2 Diabetes, Hypertension'}\n- Documented Allergies: ${Array.isArray(context.patient.allergies) ? context.patient.allergies.join(', ') : 'Penicillin'}`;
    }
    if (context && context.hardware) {
        systemText += `\n\nHardware Status:\n- Carousel: ${context.hardware.status || 'Locked & Nominal'}\n- Slots: 4 Slots Operational (Slot 1 Cyan, Slot 2 Magenta, Slot 3 Amber, Slot 4 Mint Green)\n- Hopper Inventory: ${context.hardware.pillsLeft || 30} pills remaining`;
    }

    // Append conversation history
    if (Array.isArray(history) && history.length > 0) {
        for (const item of history.slice(-6)) {
            if (item.role && item.text) {
                contents.push({
                    role: item.role === 'user' ? 'user' : 'model',
                    parts: [{ text: item.text }]
                });
            }
        }
    }

    // Append user's raw message without modification
    contents.push({
        role: 'user',
        parts: [{ text: message }]
    });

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

    // Try primary and fallback Gemini endpoints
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

function findDrugInKb(query) {
    const q = query.toLowerCase();
    for (const [key, drug] of Object.entries(PHARMACOPEIA_KB)) {
        if (q.includes(key)) return drug;
        if (drug.aliases && drug.aliases.some(alias => q.includes(alias))) return drug;
    }
    return null;
}

// Natural Clinical Fallback used ONLY if Gemini API key is missing or network fails
function fallbackClinicalChat(message, context = {}) {
    const raw = (message || '').trim();
    const q = raw.toLowerCase();

    // 1. Strict Greeting
    const isStrictGreeting = /^(hi|hello|hey|greetings|good\s+(morning|afternoon|evening)|who\s+are\s+you|help\??)$/i.test(raw);
    if (isStrictGreeting) {
        return `Hello! I am **MediWallet AI**, your clinical pharmacopeia assistant.

I can help you understand medication indications, safe dosages, administration schedules, allergy checks, vitamins and wellness, and hardware dispenser status.

What medication or health question can I answer for you today?`;
    }

    // 2. Personal Allergy Questions (e.g., "which medicine do I have allergy", "what allergy do I have", "am I allergic to anything")
    if (q.includes('allergy') || q.includes('allergic') || q.includes('contraindicat') || q.includes('penicillin') || q.includes('amoxicillin')) {
        return `### **Your Clinical Allergy Profile**
According to your MediWallet patient record:
- **Documented Allergy:** **Penicillin** (Risk: Severe Allergic Reaction / Anaphylaxis).
- **Medications to Strictly Avoid:**
  - **Amoxicillin** (Amoxil, Augmentin)
  - **Ampicillin**
  - **Penicillin V & G**
  - **Piperacillin / Tazobactam** (Zosyn)
- **Safe Antibiotic Alternatives:** If you ever develop a bacterial infection, clinicians commonly prescribe non-penicillin alternatives such as **Azithromycin** (Z-Pak), **Doxycycline**, or **Ciprofloxacin**.
- **MediWallet Safety Guard:** The system automatically cross-references every uploaded prescription in the **Scan** tab to prevent penicillin-class medications from being staged into your dispenser slots.`;
    }

    // 3. Vitamins, Skincare & Nutritional Queries (e.g., "which vitamin helps for skin glow", "vitamins for hair", "collagen")
    if (q.includes('vitamin') || q.includes('skin') || q.includes('glow') || q.includes('collagen') || q.includes('supplement') || q.includes('niacinamide') || q.includes('retinol')) {
        return `### **Vitamins for Healthy Skin & Radiance**
Key vitamins and nutrients that promote skin barrier health, collagen synthesis, and natural radiance include:

1. **Vitamin C (Ascorbic Acid)**:
   - *Clinical Action:* Potent antioxidant that protects skin cells against oxidative stress from UV radiation and pollution. Crucial cofactor in collagen synthesis to promote skin elasticity and lighten hyperpigmentation.
   - *Dietary Sources:* Citrus fruits, bell peppers, strawberries, kiwi, and broccoli.

2. **Vitamin E (Tocopherol)**:
   - *Clinical Action:* Lipid-soluble antioxidant that strengthens the skin's lipid barrier, locks in moisture, and works synergistically with Vitamin C.
   - *Dietary Sources:* Almonds, sunflower seeds, avocados, and olive oil.

3. **Vitamin A (Retinoids / Beta-Carotene)**:
   - *Clinical Action:* Accelerates epidermal cellular turnover, smooths texture, and stimulates fibroblasts.
   - *Dietary Sources:* Sweet potatoes, carrots, spinach, and eggs.

4. **Vitamin B3 (Niacinamide)**:
   - *Clinical Action:* Restores the skin barrier, reduces redness/inflammation, and helps regulate sebum production.

5. **Zinc & Hydration**:
   - *Clinical Action:* Essential trace mineral for wound healing, cellular repair, and inflammatory acne management. Adequate hydration (2–3 liters of water daily) is essential for skin plumpness.

*Tip: While supplements can bridge dietary deficiencies, whole foods provide optimal bioavailability. Always check with your doctor before beginning high-dose vitamin regimens.*`;
    }

    // 4. Specific Drug Inquiries from Pharmacopeia
    const matchedDrug = findDrugInKb(q);
    if (matchedDrug) {
        const isPurposeQuery = q.includes('why') || q.includes('what is') || q.includes('purpose') || q.includes('indication') || q.includes('use') || q.includes('for');
        const isDosageQuery = q.includes('dose') || q.includes('how much') || q.includes('many') || q.includes('mg');
        const isSafetyQuery = q.includes('side effect') || q.includes('safe') || q.includes('warning') || q.includes('precaution') || q.includes('liver') || q.includes('stomach');

        if (isPurposeQuery && !isDosageQuery && !isSafetyQuery) {
            return `### **${matchedDrug.name}** (${matchedDrug.class})
**Clinical Purpose & Primary Indications:**
${matchedDrug.purpose}

- **Standard Dosing:** ${matchedDrug.dosage}
- **Administration & Timing:** ${matchedDrug.timing}
- **Safety & Precautions:** ${matchedDrug.precautions}

*Always follow your prescribing clinician's individualized instructions.*`;
        }

        return `### **${matchedDrug.name}** (${matchedDrug.class})
- **Clinical Purpose:** ${matchedDrug.purpose}
- **Standard Dosage:** ${matchedDrug.dosage}
- **Optimal Schedule:** ${matchedDrug.timing}
- **Safety Precautions:** ${matchedDrug.precautions}`;
    }

    // 5. Hardware & Carousel Diagnostics
    if (q.includes('hardware') || q.includes('carousel') || q.includes('slot') || q.includes('jam') || q.includes('motor') || q.includes('dispense') || q.includes('device')) {
        return `### **MediWallet Hardware Status**
- **Carousel State:** Calibrated and nominal.
- **4 Dispenser Slots:**
  - **Slot 1:** Cyan Outline (#00f5ff)
  - **Slot 2:** Magenta Outline (#bf00ff)
  - **Slot 3:** Amber Outline (#f59e0b)
  - **Slot 4:** Mint Green Outline (#10b981)
- **Optical Sensors:** Infrared pill-drop verification is active.
- To test the carousel or clear a blockage, navigate to the **Hardware** tab and trigger the **Jam Clearance Protocol**.`;
    }

    // 6. Schedule, Routine & Adherence
    if (q.includes('schedule') || q.includes('time') || q.includes('when') || q.includes('routine') || q.includes('reminder') || q.includes('adherence')) {
        return `### **Medication Schedule Guidance**
- **Morning Doses (8:00 AM):** Take with breakfast and a full glass of water (e.g., blood pressure, stomach, or diabetes medications).
- **Evening Doses (8:00 PM):** Take with dinner or at bedtime (e.g., cholesterol management statins).
- **Adherence Tracking:** Your current adherence score is **92%**. Maintaining consistent daily timing ensures stable therapeutic plasma levels.`;
    }

    // 7. Missed Doses
    if (q.includes('miss') || q.includes('forgot') || q.includes('skip')) {
        return `### **Guidance on Missed Doses**
- **Immediate Action:** Take the missed dose as soon as you remember.
- **Exception:** If it is almost time for your next scheduled dose, skip the missed dose and resume your regular schedule.
- **Safety Warning:** **Never double up on doses** to compensate for a forgotten pill, as this increases the risk of adverse drug reactions.`;
    }

    // 8. Natural Clinical Advice for Any Other Health Query (Direct, tailored answer—NO canned menu card)
    return `### **Clinical Guidance: ${raw.length > 50 ? raw.slice(0, 50) + '...' : raw}**

Regarding your query:
- **Clinical Evaluation:** For health and medication inquiries, consistent timing, proper hydration, and adhering strictly to prescribed dosages are foundational to safe patient care.
- **Patient Profile Context:** Keep in mind your documented **Penicillin allergy** and active management for **Type 2 Diabetes** and **Hypertension**.
- **Prescription Staging:** You can upload any new clinical document or prescription in the **Scan** tab, and MediWallet AI will automatically analyze the medications, perform safety cross-checks, and stage them into your carousel slots.

*If you are experiencing acute or severe symptoms, please contact your prescribing physician or healthcare provider promptly.*`;
}

// HTTP Request Handler
module.exports = async function handler(req, res) {
    // CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-api-key');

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
        let apiKey = '';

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
            apiKey = body.apiKey || 
                     req.headers['x-api-key'] || 
                     (req.headers['authorization'] ? req.headers['authorization'].replace(/^Bearer\s+/i, '') : '') || 
                     process.env.GEMINI_API_KEY || 
                     process.env.GOOGLE_API_KEY || '';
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

        let reply = '';
        let source = 'fallback';

        // Direct AI Passthrough: Send user raw message directly to Gemini 1.5 Flash without any keyword interceptors
        if (apiKey) {
            try {
                reply = await callGeminiChat(apiKey, userMessage, history, context);
                source = 'gemini-1.5-flash';
            } catch (geminiErr) {
                console.warn('[AI Chat] Gemini API error, engaging clinical fallback:', geminiErr.message);
                reply = fallbackClinicalChat(userMessage, context);
                source = 'clinical-engine-fallback';
            }
        } else {
            console.log('[AI Chat] No Gemini API key provided. Running clinical engine...');
            reply = fallbackClinicalChat(userMessage, context);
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
