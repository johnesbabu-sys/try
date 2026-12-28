// VoxLedger Application Logic

// Initial demo data if localStorage is empty
const INITIAL_DATA = [
    {
        id: "VL-8492",
        timestamp: new Date(Date.now() - 3600000 * 3).toISOString(),
        type: "Sale",
        client: "Brian",
        item: "5 bags of cement",
        total: 4250,
        paid: 3000,
        balance: 1250
    },
    {
        id: "VL-8491",
        timestamp: new Date(Date.now() - 3600000 * 24).toISOString(),
        type: "Delivery",
        client: "Mama Njeri shop",
        item: "12 crates of soda",
        total: 6000,
        paid: 6000,
        balance: 0
    },
    {
        id: "VL-8490",
        timestamp: new Date(Date.now() - 3600000 * 48).toISOString(),
        type: "Expense",
        client: "Delivery Van",
        item: "20 liters of diesel fuel",
        total: 3600,
        paid: 3600,
        balance: 0
    }
];

// App State
let entries = JSON.parse(localStorage.getItem('voxledger_entries')) || INITIAL_DATA;
let currentFilter = 'all';
let currentSearch = '';
let extractedData = null;

// DOM Elements
const micBtn = document.getElementById('micBtn');
const micStatusBadge = document.getElementById('micStatusBadge');
const instructionText = document.getElementById('instructionText');
const waveform = document.getElementById('waveform');
const transcriptOutput = document.getElementById('transcriptOutput');
const previewCard = document.getElementById('previewCard');
const previewForm = document.getElementById('previewForm');
const cancelPreviewBtn = document.getElementById('cancelPreviewBtn');
const resetDemoBtn = document.getElementById('resetDemoBtn');

// Form inputs
const editType = document.getElementById('editType');
const editClient = document.getElementById('editClient');
const editItem = document.getElementById('editItem');
const editTotal = document.getElementById('editTotal');
const editPaid = document.getElementById('editPaid');
const editBalance = document.getElementById('editBalance');

// KPI elements
const kpiRevenue = document.getElementById('kpiRevenue');
const kpiExpenses = document.getElementById('kpiExpenses');
const kpiDebts = document.getElementById('kpiDebts');
const kpiCount = document.getElementById('kpiCount');

// Ledger Table & Filters
const ledgerTableBody = document.getElementById('ledgerTableBody');
const emptyState = document.getElementById('emptyState');
const searchInput = document.getElementById('searchInput');
const filterBtns = document.querySelectorAll('.filter-btn');

// Modal Elements
const receiptModal = document.getElementById('receiptModal');
const closeModalBtn = document.getElementById('closeModalBtn');
const closeModalActionBtn = document.getElementById('closeModalActionBtn');
const printReceiptBtn = document.getElementById('printReceiptBtn');
const receiptBody = document.getElementById('receiptBody');

// Initialize App
function initApp() {
    saveAndRefresh();
    setupSpeechRecognition();
    setupEventListeners();
}

function saveAndRefresh() {
    localStorage.setItem('voxledger_entries', JSON.stringify(entries));
    renderKPIs();
    renderTable();
}

// Speech Recognition Setup
let recognition = null;
function setupSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        instructionText.textContent = "Speech API not supported in this browser. Please use Demo Presets below.";
        return;
    }

    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
        micBtn.classList.add('listening');
        micStatusBadge.textContent = "Listening...";
        micStatusBadge.classList.add('listening');
        waveform.classList.add('active');
        instructionText.textContent = "Listening to your voice command...";
    };

    recognition.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
                finalTranscript += event.results[i][0].transcript;
            } else {
                interimTranscript += event.results[i][0].transcript;
            }
        }

        const spokenText = finalTranscript || interimTranscript;
        transcriptOutput.textContent = spokenText;

        if (finalTranscript) {
            processVoiceText(finalTranscript);
        }
    };

    recognition.onerror = (event) => {
        console.error("Speech recognition error", event.error);
        stopListeningState();
    };

    recognition.onend = () => {
        stopListeningState();
    };
}

function stopListeningState() {
    micBtn.classList.remove('listening');
    micStatusBadge.textContent = "Ready";
    micStatusBadge.classList.remove('listening');
    waveform.classList.remove('active');
    instructionText.textContent = "Click microphone to start speaking, or try a simulation below.";
}

// Event Listeners
function setupEventListeners() {
    micBtn.addEventListener('click', () => {
        if (!recognition) {
            alert("Speech recognition is not supported in your browser. Please use the 'Try Live Demo' buttons below.");
            return;
        }
        try {
            recognition.start();
        } catch (e) {
            recognition.stop();
        }
    });

    // Preset buttons
    document.querySelectorAll('.btn-preset').forEach(btn => {
        btn.addEventListener('click', () => {
            const text = btn.getAttribute('data-text');
            transcriptOutput.textContent = text;
            processVoiceText(text);
        });
    });

    // Reset Demo Data
    resetDemoBtn.addEventListener('click', () => {
        if (confirm("Reset demo data to initial state?")) {
            entries = [...INITIAL_DATA];
            saveAndRefresh();
        }
    });

    // Cancel preview
    cancelPreviewBtn.addEventListener('click', () => {
        previewCard.style.display = 'none';
        extractedData = null;
    });

    // Live balance calculation on edit form
    editTotal.addEventListener('input', calculateBalance);
    editPaid.addEventListener('input', calculateBalance);

    // Confirm & Log Form Submission
    previewForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const newEntry = {
            id: 'VL-' + Math.floor(1000 + Math.random() * 9000),
            timestamp: new Date().toISOString(),
            type: editType.value,
            client: editClient.value,
            item: editItem.value,
            total: parseFloat(editTotal.value) || 0,
            paid: parseFloat(editPaid.value) || 0,
            balance: parseFloat(editBalance.value) || 0
        };

        entries.unshift(newEntry);
        saveAndRefresh();
        previewCard.style.display = 'none';
        transcriptOutput.textContent = "Entry logged successfully!";
    });

    // Search and filter
    searchInput.addEventListener('input', (e) => {
        currentSearch = e.target.value.toLowerCase();
        renderTable();
    });

    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.getAttribute('data-filter');
            renderTable();
        });
    });

    // Modal close
    closeModalBtn.addEventListener('click', closeModal);
    closeModalActionBtn.addEventListener('click', closeModal);
    receiptModal.addEventListener('click', (e) => {
        if (e.target === receiptModal) closeModal();
    });
}

function calculateBalance() {
    const total = parseFloat(editTotal.value) || 0;
    const paid = parseFloat(editPaid.value) || 0;
    const balance = Math.max(0, total - paid);
    editBalance.value = balance.toFixed(2);
}

// Smart Voice-to-Data Rule/Regex Parser Engine
function processVoiceText(text) {
    const lower = text.toLowerCase();
    
    // Determine Type
    let type = "Sale";
    if (lower.includes("bought") || lower.includes("expense") || lower.includes("fuel") || lower.includes("paid for")) {
        type = "Expense";
    } else if (lower.includes("delivered") || lower.includes("delivery")) {
        type = "Delivery";
    }

    // Extract numbers
    // Find all numbers with optional commas
    const numberMatches = text.match(/\b[\d,]+\b/g);
    let numbers = numberMatches ? numberMatches.map(n => parseFloat(n.replace(/,/g, ''))) : [];

    let total = numbers.length > 0 ? numbers[0] : 0;
    let paid = total;

    // Check if partial payment mentioned
    if (lower.includes("he paid") || lower.includes("paid") || lower.includes("with")) {
        if (numbers.length >= 2) {
            // Usually first number is total or quantity, let's refine based on context
            // e.g. "Sold 5 bags... for 4,250, he paid 3,000" -> numbers are [5, 4250, 3000]
            if (numbers.length >= 3) {
                total = numbers[1];
                paid = numbers[2];
            } else if (numbers.length === 2) {
                // Could be qty & total, or total & paid
                total = numbers[1];
                paid = numbers[1];
            }
        }
    }

    // If text has 'for [amount]' and 'paid [amount]'
    const forMatch = text.match(/for\s+([\d,]+)/i);
    const paidMatch = text.match(/paid\s+([\d,]+)/i);
    
    if (forMatch) {
        total = parseFloat(forMatch[1].replace(/,/g, ''));
        paid = total; // default paid equals total
    }
    if (paidMatch) {
        paid = parseFloat(paidMatch[1].replace(/,/g, ''));
    }

    // Extract Client / Vendor name
    let client = "General Client";
    if (lower.includes(" to ")) {
        const parts = text.split(/ to /i);
        if (parts.length > 1) {
            client = parts[1].split(/ for |, /i)[0].trim();
        }
    } else if (lower.includes(" from ")) {
        const parts = text.split(/ from /i);
        if (parts.length > 1) {
            client = parts[1].split(/ for |, /i)[0].trim();
        }
    } else if (lower.includes(" brian ")) {
        client = "Brian";
    } else if (lower.includes(" mama njeri ")) {
        client = "Mama Njeri shop";
    }

    // Extract Item & Quantity
    let item = "General Merchandise";
    if (lower.includes("sold ")) {
        const parts = text.split(/sold /i)[1];
        item = parts.split(/ to /i)[0].trim();
    } else if (lower.includes("delivered ")) {
        const parts = text.split(/delivered /i)[1];
        item = parts.split(/ to /i)[0].trim();
    } else if (lower.includes("bought ")) {
        const parts = text.split(/bought /i)[1];
        item = parts.split(/ for /i)[0].trim();
    }

    // Populate Preview Form
    editType.value = type;
    editClient.value = capitalizeWords(client);
    editItem.value = capitalizeWords(item);
    editTotal.value = total;
    editPaid.value = paid;
    calculateBalance();

    previewCard.style.display = 'block';
    previewCard.scrollIntoView({ behavior: 'smooth' });
}

function capitalizeWords(str) {
    return str.replace(/\b\w/g, l => l.toUpperCase());
}

// Render Dashboard KPIs
function renderKPIs() {
    let rev = 0;
    let exp = 0;
    let debts = 0;

    entries.forEach(e => {
        if (e.type === 'Sale' || e.type === 'Delivery') {
            rev += e.total;
        } else if (e.type === 'Expense') {
            exp += e.total;
        }
        debts += e.balance;
    });

    kpiRevenue.textContent = rev.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    kpiExpenses.textContent = exp.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    kpiDebts.textContent = debts.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    kpiCount.textContent = entries.length;
}

// Render Ledger Table
function renderTable() {
    ledgerTableBody.innerHTML = '';

    const filtered = entries.filter(e => {
        // Search filter
        const matchesSearch = e.client.toLowerCase().includes(currentSearch) || 
                              e.item.toLowerCase().includes(currentSearch) || 
                              e.id.toLowerCase().includes(currentSearch);
        if (!matchesSearch) return false;

        // Tab filter
        if (currentFilter === 'paid') return e.balance === 0;
        if (currentFilter === 'balance') return e.balance > 0;
        return true;
    });

    if (filtered.length === 0) {
        emptyState.style.display = 'flex';
        return;
    } else {
        emptyState.style.display = 'none';
    }

    filtered.forEach(e => {
        const tr = document.createElement('tr');
        
        let badgeClass = 'badge-sale';
        if (e.type === 'Expense') badgeClass = 'badge-expense';
        if (e.type === 'Delivery') badgeClass = 'badge-delivery';

        const dateStr = new Date(e.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

        tr.innerHTML = `
            <td>
                <span class="font-mono" style="font-size: 12px; color: var(--text-muted);">${e.id}</span><br>
                <span style="font-size: 11px; color: var(--text-muted);">${dateStr}</span>
            </td>
            <td><span class="badge ${badgeClass}">${e.type}</span></td>
            <td><strong>${e.client}</strong></td>
            <td>${e.item}</td>
            <td class="font-mono">${e.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            <td class="font-mono emerald">${e.paid.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            <td class="font-mono ${e.balance > 0 ? 'amber' : ''}">${e.balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
            <td>
                <div style="display: flex; gap: 6px;">
                    ${e.balance > 0 ? `<button class="btn btn-secondary" style="padding: 4px 8px; font-size: 11px;" onclick="markPaid('${e.id}')">Mark Paid</button>` : ''}
                    <button class="btn btn-secondary" style="padding: 4px 8px; font-size: 11px;" onclick="viewReceipt('${e.id}')">Receipt</button>
                </div>
            </td>
        `;
        ledgerTableBody.appendChild(tr);
    });
}

// Quick Action: Mark Paid
window.markPaid = function(id) {
    entries = entries.map(e => {
        if (e.id === id) {
            return {
                ...e,
                paid: e.total,
                balance: 0
            };
        }
        return e;
    });
    saveAndRefresh();
};

// View Receipt Modal
window.viewReceipt = function(id) {
    const entry = entries.find(e => e.id === id);
    if (!entry) return;

    receiptBody.innerHTML = `
        <div class="receipt-row"><span>Transaction ID:</span><strong class="font-mono">${entry.id}</strong></div>
        <div class="receipt-row"><span>Timestamp:</span><span>${new Date(entry.timestamp).toLocaleString()}</span></div>
        <div class="receipt-row"><span>Type:</span><strong>${entry.type}</strong></div>
        <div class="receipt-row"><span>Client / Vendor:</span><strong>${entry.client}</strong></div>
        <div class="receipt-row"><span>Item & Quantity:</span><span>${entry.item}</span></div>
        <hr style="border: 0; border-top: 1px solid var(--card-border); margin: 6px 0;">
        <div class="receipt-row"><span>Total Amount:</span><strong class="font-mono">Ksh ${entry.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></div>
        <div class="receipt-row"><span>Paid Amount:</span><strong class="font-mono emerald">Ksh ${entry.paid.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></div>
        <div class="receipt-row"><span>Balance Due:</span><strong class="font-mono ${entry.balance > 0 ? 'amber' : ''}">Ksh ${entry.balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></div>
    `;

    receiptModal.style.display = 'flex';
};

function closeModal() {
    receiptModal.style.display = 'none';
}

printReceiptBtn.addEventListener('click', () => {
    window.print();
});

// Run app on load
window.addEventListener('DOMContentLoaded', initApp);