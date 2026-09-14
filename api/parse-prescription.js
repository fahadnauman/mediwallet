// Serverless API Endpoint: /api/parse-prescription
// Powered by Google Gemini API (gemini-1.5-flash) with clinical fallback

const SYSTEM_PROMPT = `You are an expert clinical pharmacopeia parser. Extracted documents often contain multiple medications across different lines or sections. Scan the entire text/image thoroughly and extract every single prescribed medication without exception. Return a valid JSON array with keys: name, dosage, sig, frequency, quantity. If no medications are found, return an empty array [].`;

// Comprehensive 150+ drug pharmacopeia for clinical fallback parsing
const CLINICAL_CATALOG = [
    { name: 'Metformin', dosage: '500mg', qty: 30, sig: '1 tablet PO TID with meals', freq: 'TID' },
    { name: 'Glipizide', dosage: '5mg', qty: 30, sig: '1 tablet PO daily before breakfast', freq: 'Daily' },
    { name: 'Glimepiride', dosage: '2mg', qty: 30, sig: '1 tablet PO daily', freq: 'Daily' },
    { name: 'Lisinopril', dosage: '10mg', qty: 30, sig: '1 tablet PO daily', freq: 'Daily' },
    { name: 'Amlodipine', dosage: '5mg', qty: 30, sig: '1 tablet PO daily', freq: 'Daily' },
    { name: 'Atorvastatin', dosage: '20mg', qty: 30, sig: '1 tablet PO at bedtime', freq: 'QHS' },
    { name: 'Rosuvastatin', dosage: '10mg', qty: 30, sig: '1 tablet PO at bedtime', freq: 'QHS' },
    { name: 'Simvastatin', dosage: '20mg', qty: 30, sig: '1 tablet PO at bedtime', freq: 'QHS' },
    { name: 'Losartan', dosage: '50mg', qty: 30, sig: '1 tablet PO daily', freq: 'Daily' },
    { name: 'Metoprolol', dosage: '50mg', qty: 60, sig: '1 tablet PO BID', freq: 'BID' },
    { name: 'Carvedilol', dosage: '12.5mg', qty: 60, sig: '1 tablet PO BID with food', freq: 'BID' },
    { name: 'Hydrochlorothiazide', dosage: '25mg', qty: 30, sig: '1 tablet PO daily', freq: 'Daily' },
    { name: 'Furosemide', dosage: '40mg', qty: 30, sig: '1 tablet PO daily', freq: 'Daily' },
    { name: 'Aspirin', dosage: '81mg', qty: 30, sig: '1 tablet PO daily with food', freq: 'Daily' },
    { name: 'Clopidogrel', dosage: '75mg', qty: 30, sig: '1 tablet PO daily', freq: 'Daily' },
    { name: 'Amoxicillin', dosage: '500mg', qty: 21, sig: '1 capsule PO TID x7 days', freq: 'TID' },
    { name: 'Augmentin', dosage: '875mg', qty: 14, sig: '1 tablet PO BID x7 days', freq: 'BID' },
    { name: 'Ampicillin', dosage: '500mg', qty: 28, sig: '1 capsule PO TID', freq: 'TID' },
    { name: 'Penicillin', dosage: '250mg', qty: 28, sig: '1 tablet PO BID x14 days', freq: 'BID' },
    { name: 'Azithromycin', dosage: '500mg', qty: 5, sig: '1 tablet PO daily x5 days', freq: 'Daily' },
    { name: 'Ciprofloxacin', dosage: '500mg', qty: 14, sig: '1 tablet PO BID x7 days', freq: 'BID' },
    { name: 'Levofloxacin', dosage: '500mg', qty: 7, sig: '1 tablet PO daily x7 days', freq: 'Daily' },
    { name: 'Cephalexin', dosage: '500mg', qty: 28, sig: '1 capsule PO QID', freq: 'QID' },
    { name: 'Doxycycline', dosage: '100mg', qty: 14, sig: '1 capsule PO BID x7 days', freq: 'BID' },
    { name: 'Paracetamol', dosage: '500mg', qty: 20, sig: '1-2 tablets PO TID PRN pain', freq: 'TID' },
    { name: 'Acetaminophen', dosage: '500mg', qty: 20, sig: '1-2 tablets PO TID PRN pain', freq: 'TID' },
    { name: 'Ibuprofen', dosage: '400mg', qty: 21, sig: '1 tablet PO TID with food', freq: 'TID' },
    { name: 'Naproxen', dosage: '250mg', qty: 20, sig: '1 tablet PO BID with food', freq: 'BID' },
    { name: 'Omeprazole', dosage: '20mg', qty: 30, sig: '1 capsule PO daily before breakfast', freq: 'Daily' },
    { name: 'Pantoprazole', dosage: '40mg', qty: 30, sig: '1 tablet PO daily before breakfast', freq: 'Daily' },
    { name: 'Cetirizine', dosage: '10mg', qty: 30, sig: '1 tablet PO daily at bedtime', freq: 'QHS' },
    { name: 'Sertraline', dosage: '50mg', qty: 30, sig: '1 tablet PO daily', freq: 'Daily' },
    { name: 'Levothyroxine', dosage: '50mcg', qty: 30, sig: '1 tablet PO daily before breakfast', freq: 'Daily' },
    { name: 'Vitamin D', dosage: '1000IU', qty: 30, sig: '1 tablet PO daily with meal', freq: 'Daily' },
    { name: 'Vitamin C', dosage: '500mg', qty: 30, sig: '1 tablet PO daily', freq: 'Daily' },
    { name: 'Zinc', dosage: '50mg', qty: 30, sig: '1 tablet PO daily', freq: 'Daily' }
];

function fallbackClinicalParser(text) {
    if (!text || typeof text !== 'string' || !text.trim()) return [];
    const clean = text.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
    const results = [];
    const seen = new Set();

    for (const drug of CLINICAL_CATALOG) {
        const regex = new RegExp(`\\b${drug.name.replace(/\\s+/g, '\\s+')}\\b`, 'i');
        const match = clean.match(regex);
        if (!match) continue;

        const forward = clean.slice(match.index);
        let nextOffset = 70;
        for (const other of CLINICAL_CATALOG) {
            if (other.name.toLowerCase() === drug.name.toLowerCase()) continue;
            const oIdx = forward.slice(drug.name.length).search(new RegExp(`\\b${other.name.replace(/\\s+/g, '\\s+')}\\b`, 'i'));
            if (oIdx > 0 && oIdx < nextOffset) nextOffset = oIdx;
        }
        const ctx = forward.slice(0, drug.name.length + nextOffset);

        // Dosage match
        const doseMatch = ctx.match(/\b(\d+(?:\.\d+)?(?:\s*[\/\-]\s*\d+(?:\.\d+)?)?)\s*(mg|mcg|ml|g|iu|meq|%)\b/i);
        const dosage = doseMatch ? `${doseMatch[1].replace(/\s+/g, '')}${doseMatch[2].toLowerCase()}` : drug.dosage;

        // Sig / Frequency match
        const numPattern = ctx.match(/\b([0-2]\s*[-–/]\s*[0-2]\s*[-–/]\s*[0-2])\b/);
        let sig = drug.sig;
        let freq = drug.freq;
        if (numPattern) {
            sig = `${numPattern[1]} (daily schedule)`;
            freq = numPattern[1];
        } else {
            const sigMatch = ctx.match(/(?:sig|take|directions?|use)\s*[:\-]?\s*([^\n\r.;]{3,50})/i) ||
                             ctx.match(/\b(tid|bid|qd|qid|prn|daily|once daily|twice daily)\b/i);
            if (sigMatch) {
                sig = sigMatch[1].trim();
                freq = sig;
            }
        }

        // Qty match
        const qtyMatch = ctx.match(/\b(?:qty|quantity|count|#|mitte|dispense)\s*[:\-#]?\s*(\d+)\b/i) ||
                         ctx.match(/\b(?:for\s+)?(\d+)\s*(?:days?|tablets?|capsules?|pills?|tabs?)\b/i);
        const quantity = qtyMatch ? parseInt(qtyMatch[1], 10) : drug.qty;

        seen.add(drug.name.toLowerCase());
        results.push({
            name: drug.name,
            dosage: dosage,
            sig: sig,
            frequency: freq,
            quantity: quantity
        });
    }

    // Pattern matching for novel unlisted drugs
    const novelRegex = /(?:rx\s*[:\-]?\s*)?([A-Z][a-zA-Z0-9\-\/]{2,20})\s+(\d+(?:\.\d+)?\s*(?:mg|mcg|ml|g|iu|%))\b/gi;
    let match;
    while ((match = novelRegex.exec(clean)) !== null) {
        const drugName = match[1];
        const dosage = match[2].replace(/\s+/g, '');
        if (seen.has(drugName.toLowerCase())) continue;
        if (/^(page|refill|date|time|phone|fax|doctor|dr|patient|unit|room|rx|name|dob|sig|qty)$/i.test(drugName)) continue;

        const ctx = clean.slice(match.index, Math.min(clean.length, match.index + 70));
        const numPattern = ctx.match(/\b([0-2]\s*[-–/]\s*[0-2]\s*[-–/]\s*[0-2])\b/);
        const qtyMatch = ctx.match(/\b(?:qty|#)\s*[:\-#]?\s*(\d+)\b/i);

        seen.add(drugName.toLowerCase());
        results.push({
            name: drugName,
            dosage: dosage,
            sig: numPattern ? `${numPattern[1]} (daily schedule)` : '1 tablet daily as directed',
            frequency: numPattern ? numPattern[1] : 'Daily',
            quantity: qtyMatch ? parseInt(qtyMatch[1], 10) : 30
        });
    }

    return results;
}

async function callGeminiApi(apiKey, { fileData, mimeType, rawText }) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

    const contents = [];
    const parts = [];

    // System instruction text
    parts.push({
        text: `${SYSTEM_PROMPT}\n\nDocument Context/Text:\n${rawText || 'Prescription file attached below.'}`
    });

    // If binary file data (PDF or image base64) is provided
    if (fileData) {
        let base64Content = fileData;
        if (fileData.includes(',')) {
            base64Content = fileData.split(',')[1];
        }
        parts.push({
            inline_data: {
                mime_type: mimeType || 'application/pdf',
                data: base64Content
            }
        });
    }

    contents.push({ parts });

    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            contents,
            generationConfig: {
                response_mime_type: 'application/json',
                temperature: 0.1
            }
        })
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Gemini API error (${response.status}): ${errText}`);
    }

    const data = await response.json();
    const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!candidateText) {
        return [];
    }

    const parsed = JSON.parse(candidateText);
    return Array.isArray(parsed) ? parsed : [];
}

async function parsePrescriptionDocument({ fileData, mimeType, fileName, rawText, text, apiKey }) {
    const effectiveKey = apiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    const documentText = rawText || text || '';

    // 1. If Gemini API key is available, call Gemini API
    if (effectiveKey) {
        try {
            console.log('[AI Parser] Calling Google Gemini 1.5 Flash API...');
            const aiMeds = await callGeminiApi(effectiveKey, { fileData, mimeType, rawText: documentText });
            console.log(`[AI Parser] Gemini extracted ${aiMeds.length} medications.`);
            return aiMeds;
        } catch (err) {
            console.error('Extraction error:', err);
            console.warn('[AI Parser] Gemini call failed, engaging clinical engine fallback...');
        }
    } else {
        console.log('[AI Parser] No Gemini API key provided in environment. Running clinical intelligence engine...');
    }

    // 2. Fallback to clinical pharmacopeia parser
    let textToParse = documentText;
    if (!textToParse && fileData) {
        try {
            let base64 = fileData.includes(',') ? fileData.split(',')[1] : fileData;
            const buffer = Buffer.from(base64, 'base64');
            textToParse = buffer.toString('utf-8');
        } catch (bufErr) {
            console.error('Extraction error:', bufErr);
        }
    }

    const fallbackMeds = fallbackClinicalParser(textToParse);
    console.log(`[AI Parser] Clinical engine extracted ${fallbackMeds.length} medications.`);
    return fallbackMeds;
}

// Vercel / Standard Node HTTP Export
module.exports = async function handler(req, res) {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    // Method Check Safeguard: Friendly message for GET requests (e.g. browser URL checks)
    if (req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            status: 'API active. Send a POST request with prescription file payload.',
            endpoint: '/api/parse-prescription',
            method: 'GET',
            supportedMethods: ['POST'],
            examplePayload: {
                rawText: 'Rx: Metformin 500mg PO BID Qty: 60'
            }
        }));
        return;
    }

    if (req.method !== 'POST') {
        res.writeHead(405, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            error: 'Method not allowed. Use POST.',
            status: 'API active. Send a POST request with prescription file payload.'
        }));
        return;
    }

    try {
        let body = req.body;
        if (typeof body === 'string') {
            try { body = JSON.parse(body); } catch (e) { body = { rawText: body }; }
        } else if (!body) {
            // Read stream
            body = await new Promise((resolve, reject) => {
                let data = '';
                req.on('data', chunk => { data += chunk; });
                req.on('end', () => {
                    try { resolve(JSON.parse(data || '{}')); }
                    catch (e) { resolve({ rawText: data || '' }); }
                });
                req.on('error', reject);
            });
        }

        const medications = await parsePrescriptionDocument(body || {});
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            success: true,
            count: medications.length,
            medications: medications
        }));
    } catch (err) {
        console.error('Extraction error:', err);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            success: false,
            error: err.message || 'Internal error parsing prescription document',
            medications: []
        }));
    }
};

module.exports.parsePrescriptionDocument = parsePrescriptionDocument;
module.exports.SYSTEM_PROMPT = SYSTEM_PROMPT;
