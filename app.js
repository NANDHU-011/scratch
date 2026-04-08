// ══════════════════════════════════════════════════════════════════════════════
// PrivacySync — Application Logic
// Gemini API-powered Privacy Policy & Terms of Service Generator
// ══════════════════════════════════════════════════════════════════════════════

'use strict';

// ─── State ───────────────────────────────────────────────────────────────────
let apiKey = '';
let currentStep = 1;
let generationStepTimer = null;

// ─── DOM References ───────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);

// ─── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    // marked config: sanitize output
    if (typeof marked !== 'undefined') marked.setOptions({ breaks: true });

    $('startBtn').addEventListener('click', handleStart);
    $('generateBtn').addEventListener('click', handleGenerate);
    $('copyBtn').addEventListener('click', handleCopy);
    $('downloadBtn').addEventListener('click', handleDownload);
    $('restartBtn').addEventListener('click', handleRestart);
    $('toggleKey').addEventListener('click', toggleKeyVisibility);

    // Enter key on API key input
    $('apiKey').addEventListener('keydown', e => { if (e.key === 'Enter') handleStart(); });
});

// ─── API Key Setup ────────────────────────────────────────────────────────────
function handleStart() {
    const key = $('apiKey').value.trim();
    if (!key) { showToast('Please enter your Gemini API key.', 'error'); return; }
    apiKey = key;
    $('setupSection').classList.add('hidden');
    $('wizardSection').classList.remove('hidden');
}

function toggleKeyVisibility() {
    const input = $('apiKey');
    const btn   = $('toggleKey');
    if (input.type === 'password') { input.type = 'text';     btn.textContent = '🙈'; }
    else                           { input.type = 'password'; btn.textContent = '👁'; }
}

// ─── Wizard Navigation ────────────────────────────────────────────────────────
function nextStep(step) {
    // Validation for step 1
    if (currentStep === 1 && !$('companyName').value.trim()) {
        shakeInput($('companyName'));
        showToast('Please enter your company name.', 'error');
        return;
    }

    const prevNum = currentStep;
    currentStep = step;

    // Hide old, show new
    $(`step${prevNum}`).classList.add('hidden');
    $(`step${currentStep}`).classList.remove('hidden');

    // Update step indicators
    updateStepIndicators(prevNum, step);

    // Update progress bar
    const progressMap = { 1: '33.3%', 2: '66.6%', 3: '100%' };
    $('progressBar').style.width = progressMap[step];
}

function prevStep(step) {
    const prevNum = currentStep;
    currentStep = step;
    $(`step${prevNum}`).classList.add('hidden');
    $(`step${currentStep}`).classList.remove('hidden');
    updateStepIndicators(prevNum, step, true);
    const progressMap = { 1: '33.3%', 2: '66.6%', 3: '100%' };
    $('progressBar').style.width = progressMap[step];
}

function updateStepIndicators(prevNum, nextNum, goingBack = false) {
    const prev = $(`step${prevNum}-indicator`);
    const next = $(`step${nextNum}-indicator`);

    prev.classList.remove('active');
    if (!goingBack) prev.classList.add('done');
    else            prev.classList.remove('done');

    next.classList.remove('done');
    next.classList.add('active');
}

// ─── Generate Handler ─────────────────────────────────────────────────────────
async function handleGenerate() {
    const companyName   = $('companyName').value.trim();
    const industry      = $('industry').value;
    const website       = $('companyWebsite').value.trim();
    const extraContext  = $('extraContext').value.trim();
    const docType       = $('docType').value;
    const dataTypes     = getCheckedValues(['dataPersonal','dataFinancial','dataUsage','dataHealth','dataLocation','dataBiometric']);
    const jurisdictions = getCheckedValues(['jurGDPR','jurCCPA','jurGlobal']);

    if (jurisdictions.length === 0) {
        showToast('Select at least one jurisdiction.', 'error');
        return;
    }

    // Transition to result view
    $('wizardSection').classList.add('hidden');
    $('resultSection').classList.remove('hidden');
    $('loadingIndicator').classList.remove('hidden');
    $('documentContent').innerHTML = '';

    // Set document title & meta
    $('docTitleDisplay').textContent = getDocLabel(docType);
    $('resultMeta').textContent = `${companyName} · ${jurisdictions.join(', ')} · Generated ${formatDate(new Date())}`;

    // Animate generation progress steps
    startGenerationSteps();

    try {
        const prompt  = buildPrompt({ companyName, industry, website, extraContext, dataTypes, jurisdictions, docType });
        const content = await callGeminiAPI(prompt);
        stopGenerationSteps();
        renderDocument(content);
    } catch (err) {
        stopGenerationSteps();
        $('loadingIndicator').classList.add('hidden');
        $('documentContent').innerHTML = `<div class="error-banner"><strong>❌ Generation Failed:</strong> ${sanitizeHTML(err.message)}</div>`;
        showToast('Generation failed. Check your API key.', 'error');
    }
}

// ─── Generation Step Animator ─────────────────────────────────────────────────
function startGenerationSteps() {
    const steps = ['gs1','gs2','gs3'];
    let i = 0;

    // Reset all
    steps.forEach(id => { $(id).className = 'gen-step'; });
    $(steps[0]).classList.add('active');

    generationStepTimer = setInterval(() => {
        $(steps[i]).classList.remove('active');
        $(steps[i]).classList.add('done');
        i++;
        if (i < steps.length) $(steps[i]).classList.add('active');
        else clearInterval(generationStepTimer);
    }, 2200);
}

function stopGenerationSteps() {
    clearInterval(generationStepTimer);
    ['gs1','gs2','gs3'].forEach(id => {
        $(id).classList.remove('active');
        $(id).classList.add('done');
    });
}

// ─── Prompt Builder ───────────────────────────────────────────────────────────
function buildPrompt({ companyName, industry, website, extraContext, dataTypes, jurisdictions, docType }) {
    const dataList = dataTypes.length > 0 ? dataTypes.join('; ') : 'general user account data';
    const jurList  = jurisdictions.join(', ');
    const siteText = website ? `Website: ${website}` : '';
    const ctxText  = extraContext ? `\nAdditional Context: ${extraContext}` : '';
    const today    = formatDate(new Date());

    const systemContext = `
You are a senior data privacy attorney and legal document specialist with deep expertise in global data protection law.
Generate a professional, legally comprehensive, and jurisdiction-specific compliance document for the following business.

BUSINESS PROFILE:
- Company Name: ${companyName}
- Industry: ${industry}
${siteText}
- Personal Data Collected: ${dataList}
- Applicable Regulations: ${jurList}
- Document Date: ${today}
${ctxText}

MANDATORY REQUIREMENTS — apply all that are relevant to the selected jurisdictions:

[GDPR — if selected]
• Lawful bases for processing (Art. 6 & 9) for each data category
• Data Subject Rights: access, rectification, erasure ("right to be forgotten"), restriction, portability, objection, rights related to automated decisions
• Data Controller & Data Protection Officer (DPO) details
• International data transfer safeguards (Standard Contractual Clauses / adequacy decisions)
• Data retention periods
• 72-hour breach notification obligation (Art. 33/34)
• Cookie consent and consent withdrawal mechanism

[CCPA/CPRA — if selected]
• Categories of personal information collected in the past 12 months
• Right to Know, Right to Delete, Right to Opt-Out of Sale/Sharing, Right to Correct, Right to Limit Use of Sensitive PI
• "Do Not Sell or Share My Personal Information" link instruction
• Non-discrimination clause
• Authorized agent requests
• Annual data disclosure requirements

[Global Standards — if selected]
• PIPEDA (Canada): accountability, consent, limiting collection
• LGPD (Brazil): legal bases, data subject rights, DPO requirement
• PDPA (Thailand/Singapore): consent, purpose limitation, data breach notification

GENERAL RULES:
• Use [COMPANY_WEBSITE], [DPO_EMAIL], [CONTACT_EMAIL], [COMPANY_ADDRESS], [EFFECTIVE_DATE] as bracketed placeholders for details.
• Write in clear, professional, legally precise language appropriate for a public-facing document.
• Structure with an H1 title, H2 for main sections (numbered), H3 for subsections.
• End with a "Regulatory Review" footer noting annual review schedules and a last-updated date of [LAST_REVIEWED_DATE].
`.trim();

    const docInstructions = {
        privacy: `
Generate a complete **Privacy Policy** for ${companyName}.

Required sections (include all that apply to the selected jurisdictions):
1. Introduction & Scope
2. Data Controller / Company Identity
3. Categories of Personal Data We Collect
4. How We Collect Your Data
5. Purposes and Legal Bases for Processing
6. Data Retention
7. Your Rights as a Data Subject
8. Cookies & Tracking Technologies
9. Third-Party Sharing & Disclosure
10. International Data Transfers
11. Security Measures
12. Children's Privacy
13. Changes to This Policy
14. Contact Information & DPO Details
15. Regulatory Review Footer
`,
        terms: `
Generate a complete **Terms of Service** for ${companyName}.

Required sections:
1. Acceptance of Terms
2. Description of Service
3. User Accounts & Registration
4. User Responsibilities & Acceptable Use
5. Prohibited Activities
6. Intellectual Property Rights
7. Disclaimers & Warranties
8. Limitation of Liability
9. Indemnification
10. Third-Party Links & Services
11. Termination
12. Governing Law & Jurisdiction
13. Dispute Resolution & Arbitration
14. Changes to Terms
15. Contact Information
`,
        both: `
Generate TWO complete documents back-to-back, each fully self-contained.

First, write the complete **Privacy Policy** for ${companyName} with sections:
1. Introduction & Scope
2. Data Controller / Company Identity
3. Categories of Personal Data We Collect
4. How We Collect Your Data
5. Purposes and Legal Bases for Processing
6. Data Retention
7. Your Rights as a Data Subject
8. Cookies & Tracking Technologies
9. Third-Party Sharing & Disclosure
10. International Data Transfers
11. Security Measures
12. Children's Privacy
13. Changes to This Policy
14. Contact Information & DPO Details
15. Regulatory Review Footer

Then output a horizontal divider (---), followed by the complete **Terms of Service** for ${companyName} with sections:
1. Acceptance of Terms
2. Description of Service
3. User Accounts & Registration
4. User Responsibilities & Acceptable Use
5. Prohibited Activities
6. Intellectual Property Rights
7. Disclaimers & Warranties
8. Limitation of Liability
9. Indemnification
10. Third-Party Links & Services
11. Termination
12. Governing Law & Jurisdiction
13. Dispute Resolution & Arbitration
14. Changes to Terms
15. Contact Information
`
    };

    return `${systemContext}\n\n${docInstructions[docType]}\n\nFormat ONLY in Markdown. Use ## for section headings and ### for subsections. Write complete, substantive content — do not summarize or abbreviate.`;
}

// ─── Gemini API ───────────────────────────────────────────────────────────────
async function callGeminiAPI(prompt) {
    const models = ['gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-pro'];
    let lastError;

    for (const model of models) {
        try {
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: {
                        temperature: 0.35,
                        maxOutputTokens: 8192,
                        topK: 40,
                        topP: 0.95
                    },
                    safetySettings: [
                        { category: 'HARM_CATEGORY_HARASSMENT',        threshold: 'BLOCK_NONE' },
                        { category: 'HARM_CATEGORY_HATE_SPEECH',        threshold: 'BLOCK_NONE' },
                        { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',  threshold: 'BLOCK_NONE' },
                        { category: 'HARM_CATEGORY_DANGEROUS_CONTENT',  threshold: 'BLOCK_NONE' }
                    ]
                })
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                lastError = new Error(errData?.error?.message || `HTTP ${res.status} from ${model}`);

                // If it's an auth/quota error, don't try other models
                if (res.status === 400 || res.status === 403) throw lastError;
                continue; // try next model
            }

            const data = await res.json();
            const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!text) throw new Error('Empty response from API.');
            return text;
        } catch (e) {
            lastError = e;
            if (e.message.includes('API key') || e.message.includes('quota') || e.message.includes('403')) throw e;
        }
    }
    throw lastError || new Error('All models unavailable. Check your API key and try again.');
}

// ─── Render Output ────────────────────────────────────────────────────────────
function renderDocument(markdown) {
    $('loadingIndicator').classList.add('hidden');
    const html = typeof marked !== 'undefined' ? marked.parse(markdown) : `<pre>${sanitizeHTML(markdown)}</pre>`;
    const el = $('documentContent');
    el.innerHTML = html;
    el.classList.add('fade-in');
    // Store raw markdown for export
    el.dataset.raw = markdown;
    showToast('✅ Document generated successfully!', 'success');
}

// ─── Actions ──────────────────────────────────────────────────────────────────
function handleCopy() {
    const el = $('documentContent');
    const raw = el.dataset.raw || el.innerText;
    navigator.clipboard.writeText(raw)
        .then(() => showToast('📋 Copied to clipboard!', 'success'))
        .catch(() => showToast('Copy failed — try selecting text manually.', 'error'));
}

function handleDownload() {
    const el       = $('documentContent');
    const raw      = el.dataset.raw || el.innerText;
    const title    = $('docTitleDisplay').textContent.replace(/\s+/g, '-').toLowerCase();
    const filename = `${title}-${Date.now()}.md`;
    const blob     = new Blob([raw], { type: 'text/markdown' });
    const url      = URL.createObjectURL(blob);
    const a        = Object.assign(document.createElement('a'), { href: url, download: filename });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('⬇️ Downloaded as .md file!', 'success');
}

function handleRestart() {
    // Clear output
    $('documentContent').innerHTML = '';
    $('documentContent').dataset.raw = '';

    // Switch views
    $('resultSection').classList.add('hidden');
    $('wizardSection').classList.remove('hidden');

    // Reset to step 1
    currentStep = 1;
    ['step2','step3'].forEach(id => $(`${id}`).classList.add('hidden'));
    $('step1').classList.remove('hidden');

    // Reset indicators
    ['step1-indicator','step2-indicator','step3-indicator'].forEach(id => {
        $(id).className = 'step';
    });
    $('step1-indicator').classList.add('active');
    $('progressBar').style.width = '33.3%';
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getCheckedValues(ids) {
    return ids
        .map(id => $(id))
        .filter(el => el?.checked)
        .map(el => el.value);
}

function getDocLabel(type) {
    return { privacy: 'Privacy Policy', terms: 'Terms of Service', both: 'Privacy Policy & Terms of Service' }[type] || 'Document';
}

function formatDate(date) {
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function sanitizeHTML(str) {
    return String(str).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}

function shakeInput(el) {
    el.style.animation = 'none';
    el.offsetHeight; // reflow
    el.style.animation = 'shake 0.4s ease';
    setTimeout(() => el.style.animation = '', 400);
}

// ─── Toast Notifications ──────────────────────────────────────────────────────
function showToast(message, type = 'info') {
    let container = $('toast-container');
    if (!container) {
        container = Object.assign(document.createElement('div'), { id: 'toast-container' });
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add('show')));

    setTimeout(() => {
        toast.classList.remove('show');
        toast.addEventListener('transitionend', () => toast.remove(), { once: true });
    }, 3500);
}
