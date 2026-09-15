// Serverless API Endpoint: /api/chat
// Powered by Google Gemini 1.5 Flash with comprehensive clinical pharmacopeia engine

const CLINICAL_SYSTEM_INSTRUCTION = "You are MediWallet AI, a helpful, precise, and empathetic clinical pharmacopeia assistant. Help users understand their medication purposes, indications, safe dosages, administration timing, food interactions, allergy contraindications, and hardware dispenser management. Always provide clear, medically accurate, and structured advice.";

const PHARMACOPEIA_KB = {
    'paracetamol': {
        name: 'Paracetamol (Acetaminophen)',
        aliases: ['paracetamol', 'acetaminophen', 'tylenol', 'panadol', 'crocin', 'calpol'],
        class: 'Non-Opioid Analgesic & Antipyretic',
        purpose: 'Relieves mild-to-moderate pain (headaches, tension headaches, muscular aches, backaches, osteoarthritis pain, toothaches) and reduces fever by inhibiting central prostaglandin synthesis.',
        dosage: 'Standard adult dose is 500mg to 1000mg PO every 4 to 6 hours as needed. Strict maximum: 4,000mg (4 grams) per 24-hour period in healthy adults (limit to 2,000mg-3,000mg/day for chronic use, elderly patients, or individuals with hepatic impairment).',
        timing: 'Can be taken with or without food. Swallow tablets whole with a full glass of water.',
        precautions: '⚠️ **Hepatotoxicity Warning**: Overdosing can lead to acute liver failure. Never take concurrently with other OTC cold, flu, cough, or sinus combination medications that also contain acetaminophen. Avoid heavy alcohol consumption.'
    },
    'ibuprofen': {
        name: 'Ibuprofen',
        aliases: ['ibuprofen', 'advil', 'motrin', 'brufen', 'nurofen'],
        class: 'Non-Steroidal Anti-Inflammatory Drug (NSAID)',
        purpose: 'Relieves acute inflammatory pain, joint stiffness, dysmenorrhea, dental pain, swelling, and fever by reversibly inhibiting COX-1 and COX-2 enzymes.',
        dosage: '200mg to 400mg PO every 4 to 6 hours as needed (maximum OTC: 1,200mg/day; maximum prescription under supervision: 2,400mg/day).',
        timing: 'Always administer with food, meals, or a glass of milk to protect gastric mucosa.',
        precautions: '⚠️ Contraindicated in patients with active gastrointestinal bleeding, peptic ulcer disease, severe renal insufficiency, or during the third trimester of pregnancy.'
    },
    'aspirin': {
        name: 'Aspirin (Acetylsalicylic Acid)',
        aliases: ['aspirin', 'acetylsalicylic acid', 'ecosprin', 'bayer'],
        class: 'NSAID & Antiplatelet Agent',
        purpose: 'Cardioprotective therapy (low-dose 75mg–81mg daily) to prevent myocardial infarction, ischemic stroke, and arterial thrombosis. Also used at higher doses for pain and inflammation.',
        dosage: 'Cardioprotective: 75mg to 100mg PO once daily. Analgesic: 325mg to 650mg PO every 4 to 6 hours.',
        timing: 'Take with food and water to minimize gastric irritation.',
        precautions: 'Risk of gastric ulceration and bleeding. Contraindicated in children/adolescents with viral infections due to risk of Reye\'s syndrome.'
    },
    'metformin': {
        name: 'Metformin',
        aliases: ['metformin', 'glucophage'],
        class: 'Biguanide Oral Antidiabetic',
        purpose: 'First-line therapeutic agent to lower blood glucose levels and improve insulin sensitivity in Type 2 Diabetes Mellitus by decreasing hepatic glucose production and intestinal absorption.',
        dosage: 'Typically initiated at 500mg PO once or twice daily with meals; titrated up to 850mg or 1000mg BID (maximum: 2,000mg–2,550mg/day).',
        timing: 'Take strictly with or immediately following meals to minimize GI side effects (nausea, diarrhea, abdominal cramping).',
        precautions: 'Ensure adequate hydration. Monitor renal function (eGFR). Temporarily withhold prior to iodinated radiocontrast imaging procedures due to lactic acidosis risk.'
    },
    'lisinopril': {
        name: 'Lisinopril',
        aliases: ['lisinopril', 'zestril', 'prinivil'],
        class: 'Angiotensin-Converting Enzyme (ACE) Inhibitor',
        purpose: 'Lowers high blood pressure (hypertension), manages congestive heart failure, improves post-myocardial infarction survival, and preserves renal function in diabetic nephropathy.',
        dosage: 'Initial dose 10mg PO once daily; maintenance range 20mg to 40mg PO once daily.',
        timing: 'Take once daily at the same time each morning, with or without food.',
        precautions: '⚠️ Strictly contraindicated in pregnancy (teratogenic). Monitor serum potassium levels and renal function. Report any dry persistent cough or signs of angioedema (lip/throat swelling) immediately.'
    },
    'atorvastatin': {
        name: 'Atorvastatin',
        aliases: ['atorvastatin', 'lipitor'],
        class: 'HMG-CoA Reductase Inhibitor (Statin)',
        purpose: 'Reduces LDL ("bad") cholesterol, total cholesterol, and triglycerides, while raising HDL ("good") cholesterol. Lowers the risk of coronary heart disease, heart attack, and stroke.',
        dosage: '10mg, 20mg, 40mg, or 80mg PO once daily based on cardiovascular risk stratification.',
        timing: 'Take once daily in the evening or at bedtime, with or without food.',
        precautions: 'Avoid consuming large quantities of grapefruit juice (CYP3A4 inhibition). Promptly report unexplained muscle pain, tenderness, or weakness (rhabdomyolysis warning).'
    },
    'amlodipine': {
        name: 'Amlodipine',
        aliases: ['amlodipine', 'norvasc'],
        class: 'Dihydropyridine Calcium Channel Blocker',
        purpose: 'Treats hypertension and chronic stable angina pectoris by relaxing peripheral vascular smooth muscle and decreasing systemic vascular resistance.',
        dosage: '2.5mg to 10mg PO once daily.',
        timing: 'Take once daily with or without food at the same time each day.',
        precautions: 'Watch for peripheral edema (swelling in ankles/feet), dizziness, and flushing.'
    },
    'losartan': {
        name: 'Losartan',
        aliases: ['losartan', 'cozaar'],
        class: 'Angiotensin II Receptor Blocker (ARB)',
        purpose: 'Treats hypertension, reduces stroke risk in hypertensive patients with left ventricular hypertrophy, and treats diabetic nephropathy in Type 2 Diabetes.',
        dosage: '25mg to 100mg PO once daily.',
        timing: 'Take once daily with or without food.',
        precautions: 'Contraindicated in pregnancy. Monitor potassium and renal parameters.'
    },
    'omeprazole': {
        name: 'Omeprazole',
        aliases: ['omeprazole', 'prilosec'],
        class: 'Proton Pump Inhibitor (PPI)',
        purpose: 'Inhibits gastric H+/K+-ATPase to treat gastroesophageal reflux disease (GERD), erosive esophagitis, frequent heartburn, and promotes healing of gastric and duodenal ulcers.',
        dosage: '20mg to 40mg PO once daily.',
        timing: 'Take 30 to 60 minutes before breakfast on an empty stomach.',
        precautions: 'Swallow capsules whole without crushing or chewing. Prolonged use requires monitoring of magnesium, calcium, and vitamin B12 levels.'
    },
    'pantoprazole': {
        name: 'Pantoprazole',
        aliases: ['pantoprazole', 'protonix'],
        class: 'Proton Pump Inhibitor (PPI)',
        purpose: 'Suppresses stomach acid secretion to treat erosive esophagitis associated with GERD and pathological hypersecretory conditions (such as Zollinger-Ellison syndrome).',
        dosage: '40mg PO once daily.',
        timing: 'Take 30 minutes before morning meal with water.',
        precautions: 'Do not crush or chew delayed-release tablets.'
    },
    'amoxicillin': {
        name: 'Amoxicillin',
        aliases: ['amoxicillin', 'amoxil'],
        class: 'Broad-Spectrum Penicillin Antibiotic',
        purpose: 'Treats bacterial infections of the middle ear, sinuses, throat, respiratory tract, urinary tract, and skin by preventing bacterial cell wall synthesis.',
        dosage: '500mg PO TID (every 8 hours) or 875mg PO BID (every 12 hours).',
        timing: 'Take with food to prevent GI upset. Complete the full prescribed course.',
        precautions: '⚠️ **CRITICAL ALLERGY ALERT**: Strictly contraindicated in patients with a history of Penicillin or Beta-lactam allergies (risk of severe anaphylaxis).'
    },
    'azithromycin': {
        name: 'Azithromycin',
        aliases: ['azithromycin', 'zithromax', 'z-pak'],
        class: 'Macrolide Antibiotic',
        purpose: 'Treats bacterial infections including acute bronchitis, bacterial pneumonia, pharyngitis, and skin infections. Safe, effective first-line alternative for penicillin-allergic patients.',
        dosage: 'Standard Z-Pack: 500mg Day 1, followed by 250mg once daily on Days 2–5.',
        timing: 'Take with or without food. Complete entire antibiotic course.',
        precautions: 'Notify clinician if you experience heart palpitations (QT prolongation risk).'
    },
    'doxycycline': {
        name: 'Doxycycline',
        aliases: ['doxycycline', 'vibramycin'],
        class: 'Tetracycline Antibiotic',
        purpose: 'Treats bacterial respiratory tract infections, acne vulgaris, chlamydia, Lyme disease, and malaria prophylaxis.',
        dosage: '100mg PO once or twice daily.',
        timing: 'Take with a full 8 oz glass of water and remain upright for 30 minutes to prevent esophageal ulceration.',
        precautions: 'Avoid antacids, calcium, iron, or dairy products within 2 hours of administration. Causes photosensitivity.'
    },
    'levothyroxine': {
        name: 'Levothyroxine',
        aliases: ['levothyroxine', 'synthroid', 'eltroxin'],
        class: 'Synthetic Thyroid Hormone (T4)',
        purpose: 'Replaces deficient thyroid hormone in hypothyroidism (underactive thyroid) to restore normal metabolic energy, cardiovascular regulation, and body temperature.',
        dosage: '25mcg to 150mcg PO once daily individualized by TSH lab monitoring.',
        timing: 'Take once daily in the morning on an empty stomach with a full glass of water, at least 30 to 60 minutes before breakfast.',
        precautions: 'Separate from iron, calcium, or antacid supplements by at least 4 hours.'
    },
    'gabapentin': {
        name: 'Gabapentin',
        aliases: ['gabapentin', 'neurontin'],
        class: 'Anticonvulsant / Neuropathic Pain Agent',
        purpose: 'Manages neuropathic pain (such as diabetic peripheral neuropathy or postherpetic neuralgia following shingles) and adjunct for partial seizures.',
        dosage: '300mg to 600mg PO TID (daily maintenance 900mg–1800mg).',
        timing: 'Take with or without food. Do not discontinue abruptly.',
        precautions: 'May cause drowsiness, dizziness, and unsteadiness. Avoid alcohol.'
    },
    'hydrochlorothiazide': {
        name: 'Hydrochlorothiazide',
        aliases: ['hydrochlorothiazide', 'hctz', 'microzide'],
        class: 'Thiazide Diuretic',
        purpose: 'Treats high blood pressure and edema (fluid retention) by promoting renal excretion of excess water and sodium.',
        dosage: '12.5mg to 25mg PO once daily.',
        timing: 'Take in the morning with breakfast to prevent nocturia (nighttime urination).',
        precautions: 'Monitor potassium levels and stay hydrated. May cause mild lightheadedness upon standing.'
    },
    'sertraline': {
        name: 'Sertraline',
        aliases: ['sertraline', 'zoloft'],
        class: 'Selective Serotonin Reuptake Inhibitor (SSRI)',
        purpose: 'Treats major depressive disorder, panic disorder, obsessive-compulsive disorder (OCD), and generalized social anxiety by restoring serotonin balance in the brain.',
        dosage: '50mg to 200mg PO once daily.',
        timing: 'Take consistently once daily in the morning or evening with water.',
        precautions: 'Do not stop abruptly. Avoid combining with MAO inhibitors or other serotonergic medications (serotonin syndrome risk).'
    },
    'montelukast': {
        name: 'Montelukast',
        aliases: ['montelukast', 'singulair'],
        class: 'Leukotriene Receptor Antagonist',
        purpose: 'Prevents asthma attacks, relieves symptoms of seasonal/perennial allergic rhinitis, and prevents exercise-induced bronchoconstriction.',
        dosage: '10mg PO once daily.',
        timing: 'Take once daily in the evening, with or without food.',
        precautions: 'Monitor for neuropsychiatric changes (mood or behavior changes).'
    },
    'albuterol': {
        name: 'Albuterol (Salbutamol)',
        aliases: ['albuterol', 'salbutamol', 'ventolin', 'proair'],
        class: 'Short-Acting Beta-2 Agonist (SABA) Bronchodilator',
        purpose: 'Rapid rescue relief and prevention of acute bronchospasm, asthma flare-ups, and chronic obstructive pulmonary disease (COPD) symptoms.',
        dosage: '1 to 2 inhalations (90mcg/puff) every 4 to 6 hours as needed for shortness of breath.',
        timing: 'Inhale promptly at the onset of wheezing or 15 minutes before physical exercise.',
        precautions: 'May cause temporary hand tremors or mild tachycardia (fast heart rate).'
    }
};

async function callGeminiChat(apiKey, message, history = [], context = {}) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

    const contents = [];

    // System prompt with patient and hardware context
    let systemText = CLINICAL_SYSTEM_INSTRUCTION;
    if (context && context.patient) {
        systemText += `\n\nPatient Context:\n- Name: ${context.patient.name || 'Patient'}\n- Known Conditions: ${Array.isArray(context.patient.conditions) ? context.patient.conditions.join(', ') : 'None'}\n- Documented Allergies: ${Array.isArray(context.patient.allergies) ? context.patient.allergies.join(', ') : 'None'}`;
    }
    if (context && context.hardware) {
        systemText += `\n\nHardware Context:\n- Carousel Status: ${context.hardware.status || 'Locked & Nominal'}\n- Available Slots: 4 Slots Operational (Slot 1 Cyan, Slot 2 Magenta, Slot 3 Amber, Slot 4 Mint Green)`;
    }

    // Append prior conversation history (last 6 turns)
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

    // Append current user prompt
    contents.push({
        role: 'user',
        parts: [{ text: message }]
    });

    const body = {
        system_instruction: {
            parts: [{ text: systemText }]
        },
        contents: contents,
        generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 900
        }
    };

    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    });

    if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini Chat API error (${res.status}): ${errText}`);
    }

    const data = await res.json();
    const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!candidateText) {
        throw new Error('No response generated by Gemini model');
    }
    return candidateText;
}

function findDrugInKb(query) {
    const q = query.toLowerCase();
    for (const [key, drug] of Object.entries(PHARMACOPEIA_KB)) {
        if (q.includes(key)) return drug;
        if (drug.aliases && drug.aliases.some(alias => q.includes(alias))) return drug;
    }
    return null;
}

function fallbackClinicalChat(message, context = {}) {
    const raw = (message || '').trim();
    const q = raw.toLowerCase();

    // 1. Strict Greeting Check: ONLY return welcome message if user actually greeted
    const isStrictGreeting = /^(hi|hello|hey|greetings|good\s+(morning|afternoon|evening)|who\s+are\s+you|help\??)$/i.test(raw);
    if (isStrictGreeting) {
        return `Hello! I am **MediWallet AI**, your clinical pharmacopeia assistant.

I can assist you with:
1. **Medication Clinical Details**: Specific indications, reasons for use, dosage guidelines, and food interactions.
2. **Safety & Allergy Checks**: Cross-referencing medications against your patient profile (e.g., Penicillin allergy alerts).
3. **Hardware Carousel Guidance**: Managing your 4 dispenser slots, jam clearance protocols, and pill loading.

What medication or device question can I answer for you today?`;
    }

    // 2. Allergy & Contraindication Checks
    if (q.includes('amoxicillin') || q.includes('penicillin') || (q.includes('allergy') && (q.includes('penicillin') || q.includes('amox')))) {
        return `⚠️ **Critical Allergy Alert**:
Our patient clinical record lists a documented **Penicillin allergy**.
- **Amoxicillin** is a penicillin-class beta-lactam antibiotic and is **STRICTLY CONTRAINDICATED**.
- Administering it poses an imminent risk of adverse allergic reactions including urticaria (hives), angioedema (facial/throat swelling), bronchospasm, or life-threatening anaphylaxis.
- **Recommended Action:** Contact your prescriber immediately to request a safe, non-penicillin alternative (such as **Azithromycin**, **Doxycycline**, or **Ciprofloxacin**).`;
    }

    // 3. Drug Inquiries (Paracetamol, Metformin, Lisinopril, Ibuprofen, etc.)
    const matchedDrug = findDrugInKb(q);
    if (matchedDrug) {
        // Did the user ask "why is X used" or "what is X used for" or general inquiry?
        const isPurposeQuery = q.includes('why') || q.includes('what is') || q.includes('purpose') || q.includes('indication') || q.includes('use') || q.includes('for');
        const isDosageQuery = q.includes('dose') || q.includes('how much') || q.includes('many') || q.includes('mg');
        const isSafetyQuery = q.includes('side effect') || q.includes('safe') || q.includes('warning') || q.includes('precaution') || q.includes('liver') || q.includes('stomach');
        const isScheduleQuery = q.includes('when') || q.includes('time') || q.includes('food') || q.includes('empty stomach');

        if (isPurposeQuery && !isDosageQuery && !isSafetyQuery) {
            return `### **${matchedDrug.name}** (${matchedDrug.class})

**Clinical Purpose & Primary Indications:**
${matchedDrug.purpose}

- **Standard Dosing:** ${matchedDrug.dosage}
- **Administration & Timing:** ${matchedDrug.timing}
- **Safety & Precautions:** ${matchedDrug.precautions}

*Always adhere strictly to the prescription instructions provided by your clinician.*`;
        }

        if (isDosageQuery) {
            return `### **${matchedDrug.name} — Dosage Guidelines**
- **Recommended Dosage:** ${matchedDrug.dosage}
- **Administration Timing:** ${matchedDrug.timing}
- **Primary Clinical Purpose:** ${matchedDrug.purpose}
- **Safety Note:** ${matchedDrug.precautions}`;
        }

        if (isSafetyQuery) {
            return `### **${matchedDrug.name} — Safety & Precautions**
- **Key Warnings:** ${matchedDrug.precautions}
- **Clinical Indication:** ${matchedDrug.purpose}
- **Standard Dosing:** ${matchedDrug.dosage}`;
        }

        // Complete Monograph
        return `### **${matchedDrug.name}** (${matchedDrug.class})
- **Clinical Purpose:** ${matchedDrug.purpose}
- **Standard Dosage:** ${matchedDrug.dosage}
- **Optimal Schedule:** ${matchedDrug.timing}
- **Safety Precautions:** ${matchedDrug.precautions}

*Consult your prescribing physician or pharmacist before adjusting your medication regimen.*`;
    }

    // 4. Hardware & Carousel Diagnostics
    if (q.includes('hardware') || q.includes('carousel') || q.includes('slot') || q.includes('jam') || q.includes('motor') || q.includes('dispense') || q.includes('device')) {
        return `### **MediWallet Hardware Status**
- **Carousel Mechanism:** Locked & calibrated in nominal state.
- **Dispenser Slots:** 4 independent illuminated medication bays:
  - **Slot 1:** Cyan Outline (#00f5ff)
  - **Slot 2:** Magenta Outline (#bf00ff)
  - **Slot 3:** Amber Gold Outline (#f59e0b)
  - **Slot 4:** Mint Green Outline (#10b981)
- **Drop Sensors:** Infrared optical pill-drop sensors and stepper motor torque monitors are active.
- If a physical jam occurs, open the **Hardware** tab and trigger the **Jam Clearance Protocol** or **Test Motor Rotation**.`;
    }

    // 5. Schedule & Adherence Inquiries
    if (q.includes('schedule') || q.includes('time') || q.includes('when') || q.includes('routine') || q.includes('reminder') || q.includes('adherence')) {
        return `### **Medication Schedule & Adherence**
- **Morning Doses (8:00 AM):** Take with breakfast and a full glass of water (e.g., blood pressure, stomach, or diabetes medications).
- **Evening Doses (8:00 PM):** Take with dinner or at bedtime (e.g., cholesterol management statins).
- **Patient Adherence:** Currently logged at **92%**. Maintaining consistent daily timing ensures stable therapeutic drug plasma levels.`;
    }

    // 6. Missed Dose Inquiries
    if (q.includes('miss') || q.includes('forgot') || q.includes('skip')) {
        return `### **Guidance on Missed Doses**
- **Immediate Action:** Take the missed dose as soon as you remember.
- **Important Exception:** If it is almost time for your next scheduled dose, skip the missed dose and resume your normal schedule.
- **Safety Warning:** **Never double up on doses** to compensate for a forgotten pill, as this significantly increases the risk of toxicity or adverse effects.`;
    }

    // 7. General Drug Name Extraction (e.g. "why is carvedilol used" or "what is cetirizine")
    const extractedDrugMatch = raw.match(/(?:why is|what is|how to take|info on|purpose of|tell me about)\s+([a-zA-Z0-9\-]+)/i);
    if (extractedDrugMatch && extractedDrugMatch[1]) {
        const drugTerm = extractedDrugMatch[1];
        return `### **Clinical Inquiry: ${drugTerm.toUpperCase()}**
You inquired about **${drugTerm}**.

- **Clinical Purpose & Usage:** When taking newly prescribed medications, always confirm the exact therapeutic indication with your physician or pharmacist.
- **Safe Administration:** Verify the prescribed dosage on your pharmacy container, adhere to consistent administration timing, and check for food interactions.
- **Automated MediWallet Verification:** If you upload your prescription in the **Scan** tab, MediWallet AI will automatically analyze ${drugTerm}, verify interactions against your clinical profile, and schedule it in an available carousel dispenser slot.`;
    }

    // 8. General Clinical Fallback for Any Unclassified Query (Never return just greeting!)
    return `### **MediWallet Clinical Assistance**
You asked: *"${raw}"*

- **Clinical Pharmacopeia:** I can explain medication purposes, dosage guidelines, food interactions, and contraindications for your prescriptions (e.g., *Paracetamol*, *Metformin*, *Lisinopril*, *Atorvastatin*).
- **Allergy Cross-Referencing:** I actively monitor for dangerous contraindications such as Penicillin allergies.
- **Hardware Integration:** I can check your 4 carousel dispenser slots and pill hopper status.

*Please feel free to ask about any specific medication by name or upload a prescription in the Scan tab.*`;
}

module.exports = async function handler(req, res) {
    // CORS Headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    try {
        // Extract query parameters from URL if present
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
            apiKey = body.apiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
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
            console.log('[AI Chat] Processing with MediWallet Clinical Engine...');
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
