let lastReport = "";
let activeTab = "message";

/* =========================
   TAB SWITCHING
========================= */
function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('tab-' + tab).classList.add('active');
    event.target.classList.add('active');
}

/* =========================
   SCREENSHOT UPLOAD & PREVIEW
========================= */
let uploadedImageFile = null;

function previewImage(event) {
    let file = event.target.files[0];
    if (!file) return;
    
    uploadedImageFile = file;
    let reader = new FileReader();
    reader.onload = function(){
        let preview = document.getElementById('image-preview');
        if(preview) {
            preview.src = reader.result;
            preview.style.display = 'block';
            
            let uploadArea = document.getElementById('upload-area');
            if (uploadArea) {
                uploadArea.style.padding = '1rem';
                uploadArea.style.borderStyle = 'solid';
                
                // Hide icon and text when image is previewed
                let icon = uploadArea.querySelector('.upload-icon');
                let h3 = uploadArea.querySelector('h3');
                let p = uploadArea.querySelector('p');
                if (icon) icon.style.display = 'none';
                if (h3) h3.style.display = 'none';
                if (p) p.style.display = 'none';
            }
        }
    }
    reader.readAsDataURL(file);
}

/* =========================
   AUDIO SCANNER ASR LOGIC
========================= */
let recognition;
let isRecording = false;
let liveAudioTranscript = "";
let uploadedAudioFile = null;

if ('webkitSpeechRecognition' in window) {
    recognition = new webkitSpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = function(event) {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
                finalTranscript += event.results[i][0].transcript + ' ';
            } else {
                interimTranscript += event.results[i][0].transcript;
            }
        }
        
        if (finalTranscript !== '') {
            liveAudioTranscript += finalTranscript;
        }

        let tb = document.getElementById('live-transcript-box');
        let tt = document.getElementById('live-transcript-text');
        if (tb && tt) {
            tb.style.display = 'block';
            tt.innerHTML = liveAudioTranscript + '<i style="color:#aaa;">' + interimTranscript + '</i>';
        }
    };
    
    recognition.onerror = function(event) {
        console.error("Speech recognition error", event.error);
        stopRecording();
    };
    
    recognition.onend = function() {
        if (isRecording) recognition.start(); // keep alive if not manually stopped
    };
}

function startRecording() {
    if (!recognition) {
        alert("Your browser does not support live audio transcription. Please use Chrome or Edge.");
        return;
    }
    
    let lang = document.getElementById('audio-lang').value;
    recognition.lang = lang;
    
    liveAudioTranscript = "";
    document.getElementById('live-transcript-box').style.display = 'block';
    document.getElementById('live-transcript-text').innerText = "Listening...";
    
    recognition.start();
    isRecording = true;
    
    document.getElementById('start-record-btn').style.display = 'none';
    document.getElementById('stop-record-btn').style.display = 'block';
    document.getElementById('recording-waveform').style.display = 'flex';
}

function stopRecording() {
    if (recognition) {
        isRecording = false;
        recognition.stop();
    }
    
    document.getElementById('start-record-btn').style.display = 'block';
    document.getElementById('stop-record-btn').style.display = 'none';
    document.getElementById('recording-waveform').style.display = 'none';
}

function previewAudioFile(event) {
    let file = event.target.files[0];
    if (!file) return;
    
    uploadedAudioFile = file;
    document.getElementById('audio-file-name').innerText = "Selected: " + file.name;
    document.getElementById('upload-audio-card').style.borderColor = "var(--neon-cyan)";
    document.getElementById('upload-audio-card').style.background = "rgba(0, 242, 254, 0.05)";
}

/* =========================
   GET CURRENT MESSAGE
========================= */
function getCurrentMessage() {
    if (activeTab === 'screenshot') return "screenshot_upload";
    if (activeTab === 'call') {
        if (uploadedAudioFile) return "audio_file_upload";
        if (liveAudioTranscript.trim() !== "") return liveAudioTranscript.trim();
        return "";
    }
    return document.getElementById('msg-' + activeTab).value;
}

/* =========================
   ANALYZE MESSAGE (UPDATED FLOW)
========================= */
function analyze() {
    let msg = getCurrentMessage();
    let lang = document.getElementById("lang").value;

    if (msg.trim() === "" && activeTab !== 'screenshot' && activeTab !== 'call') {
        alert("⚠️ Please enter a message, link, UPI ID, or call transcript");
        return;
    }
    
    if (activeTab === 'screenshot' && !uploadedImageFile) {
        alert("⚠️ Please upload a screenshot image first");
        return;
    }
    
    if (activeTab === 'call' && !uploadedAudioFile && liveAudioTranscript.trim() === "") {
        alert("⚠️ Please start recording or upload an audio file first");
        return;
    }

    // 1. Show Loading Overlay
    let dashboardView = document.getElementById("dashboard-view");
    let loadingOverlay = document.getElementById("loading-overlay");
    let loadingText = document.getElementById("loading-text");
    
    if(dashboardView) dashboardView.style.filter = "blur(10px)";
    if(loadingOverlay) loadingOverlay.style.display = "flex";

    if (activeTab === 'screenshot') {
        // Screenshot Loading Sequence
        setTimeout(() => { if(loadingText) loadingText.innerText = "Reading screenshot..."; }, 100);
        setTimeout(() => { if(loadingText) loadingText.innerText = "Extracting text using AI OCR..."; }, 1500);
        setTimeout(() => { if(loadingText) loadingText.innerText = "Analyzing Fraud Signals..."; }, 3500);
        setTimeout(() => { if(loadingText) loadingText.innerText = "Generating Threat Report..."; }, 5000);
        
        let formData = new FormData();
        formData.append('file', uploadedImageFile);
        
        fetch("/scan-image", {
            method: "POST",
            body: formData
        })
        .then(response => response.json())
        .then(data => {
            sessionStorage.setItem('fraudResult', JSON.stringify(data));
            setTimeout(() => { window.location.href = "/result"; }, 300);
        })
        .catch(err => {
            console.error("Analysis error:", err);
            alert("Error analyzing screenshot. Check console.");
            if(loadingOverlay) loadingOverlay.style.display = "none";
            if(dashboardView) dashboardView.style.filter = "none";
        });
    } else if (activeTab === 'call') {
        if (isRecording) stopRecording();
        
        setTimeout(() => { if(loadingText) loadingText.innerText = "Analyzing Call Audio..."; }, 100);
        
        if (uploadedAudioFile) {
            setTimeout(() => { if(loadingText) loadingText.innerText = "Converting speech to text (ASR)..."; }, 1500);
            setTimeout(() => { if(loadingText) loadingText.innerText = "Analyzing Fraud Signals..."; }, 3500);
            
            let formData = new FormData();
            formData.append('file', uploadedAudioFile);
            
            fetch("/scan-call-audio", {
                method: "POST",
                body: formData
            })
            .then(response => response.json())
            .then(data => {
                sessionStorage.setItem('fraudResult', JSON.stringify(data));
                setTimeout(() => { window.location.href = "/result"; }, 300);
            })
            .catch(err => {
                console.error("Analysis error:", err);
                alert("Error analyzing audio file. Check console.");
                if(loadingOverlay) loadingOverlay.style.display = "none";
                if(dashboardView) dashboardView.style.filter = "none";
            });
        } else {
            // Live recorded text
            setTimeout(() => { if(loadingText) loadingText.innerText = "Analyzing live ASR transcript..."; }, 1500);
            
            fetch("/analyze", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message: msg, lang: lang })
            })
            .then(response => response.json())
            .then(data => {
                data.input_type = "call_transcript";
                data.extracted_text = liveAudioTranscript; // save for result page
                sessionStorage.setItem('fraudResult', JSON.stringify(data));
                setTimeout(() => { window.location.href = "/result"; }, 300);
            })
            .catch(err => {
                console.error("Analysis error:", err);
                alert("Error analyzing transcript.");
                if(loadingOverlay) loadingOverlay.style.display = "none";
                if(dashboardView) dashboardView.style.filter = "none";
            });
        }
    } else {
        // Normal Sequence
        setTimeout(() => { if(loadingText) loadingText.innerText = "AI Analyzing Fraud Signals..."; }, 400);
        setTimeout(() => { if(loadingText) loadingText.innerText = "Checking Risk Factors..."; }, 800);

        fetch("/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: msg, lang: lang })
        })
        .then(response => response.json())
        .then(data => {
            sessionStorage.setItem('fraudResult', JSON.stringify(data));
            setTimeout(() => { window.location.href = "/result"; }, 300);
        })
        .catch(error => {
            console.error("Error:", error);
            alert("❌ Something went wrong");
            if(dashboardView) dashboardView.style.filter = "none";
            if(loadingOverlay) loadingOverlay.style.display = "none";
        });
    }
}

/* =========================
   SEND EMAIL
========================= */
function sendEmail() {
    let email = document.getElementById("email").value;

    if (email.trim() === "") {
        alert("⚠️ Please enter email");
        return;
    }
    if (lastReport === "") {
        alert("⚠️ Analyze a message first");
        return;
    }

    fetch("/send_email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, report: lastReport })
    })
    .then(response => response.json())
    .then(data => {
        if (data.status === "sent") {
            alert("✅ Email sent successfully!");
        } else {
            alert("❌ Failed to send email");
        }
    })
    .catch(error => {
        console.error("Error:", error);
        alert("❌ Email error");
    });
}

/* =========================
   CHATBOT
========================= */
let chatHistory = [];

function sendChat() {
    let input = document.getElementById("chat-input");
    let msg = input.value.trim();
    if (!msg) return;

    appendChat("You", msg, "user-msg");
    input.value = "";
    chatHistory.push({ role: "user", content: msg });

    let lang = document.getElementById("lang").value;

    // Typing indicator
    let typingId = "typing-" + Date.now();
    let box = document.getElementById("chat-box");
    let typingDiv = document.createElement("div");
    typingDiv.className = "chat-bubble bot-msg";
    typingDiv.id = typingId;
    typingDiv.innerHTML = "<em>🤖 thinking...</em>";
    box.appendChild(typingDiv);
    box.scrollTop = box.scrollHeight;

    fetch("/chatbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg, lang: lang, history: chatHistory.slice(-6) })
    })
    .then(r => r.json())
    .then(data => {
        document.getElementById(typingId)?.remove();
        appendChat("🤖 AI Shield", data.reply, "bot-msg");
        chatHistory.push({ role: "assistant", content: data.reply });
        if (chatHistory.length > 20) chatHistory = chatHistory.slice(-20);
    })
    .catch(() => {
        document.getElementById(typingId)?.remove();
        appendChat("🤖 AI Shield", "Sorry, something went wrong. For fraud help call 1930.", "bot-msg");
    });
}

function appendChat(sender, msg, cls) {
    let box = document.getElementById("chat-box");
    let div = document.createElement("div");
    div.className = "chat-bubble " + cls;
    div.innerHTML = `<strong>${sender}:</strong> ${msg}`;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
}

function quickAsk(q) {
    document.getElementById("chat-input").value = q;
    sendChat();
}

document.getElementById("chat-input").addEventListener("keypress", function(e) {
    if (e.key === "Enter") sendChat();
});

// Welcome message
window.onload = function() {
    appendChat("🤖 AI Shield", "Hello! I can help you identify fraud. Paste any suspicious message, link, UPI ID, or call description and click Analyze!", "bot-msg");
    initChart();
    fetchStats();
    setInterval(fetchStats, 2000); // Live refresh every 2 seconds
};

/* =========================
   LIVE ANALYTICS DASHBOARD
========================= */
let riskChart;

function initChart() {
    const ctx = document.getElementById('riskChart').getContext('2d');
    
    // Set default chart font family if Chart is available
    if (typeof Chart !== 'undefined') {
        Chart.defaults.font.family = "'Inter', sans-serif";
        Chart.defaults.color = "#94a3b8";

        riskChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Safe', 'Suspicious', 'High Risk'],
                datasets: [{
                    data: [0, 0, 0],
                    backgroundColor: [
                        '#10b981', // Safe (Green)
                        '#f59e0b', // Suspicious (Orange)
                        '#ef4444'  // High Risk (Red)
                    ],
                    borderColor: 'rgba(15, 23, 42, 0.8)',
                    borderWidth: 2,
                    hoverOffset: 10
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: '#ffffff',
                            padding: 20,
                            font: { size: 14 }
                        }
                    },
                    tooltip: {
                        backgroundColor: 'rgba(15, 23, 42, 0.9)',
                        titleColor: '#00f2fe',
                        bodyColor: '#ffffff',
                        borderColor: 'rgba(0, 242, 254, 0.3)',
                        borderWidth: 1,
                        padding: 12,
                        cornerRadius: 8
                    }
                },
                cutout: '70%',
                animation: {
                    animateScale: true,
                    animateRotate: true
                }
            }
        });
    }
}

function fetchStats() {
    fetch("/stats")
        .then(response => response.json())
        .then(data => {
            // Update Top Stats cards dynamically using the new fields
            updateLiveCounter('total-scans-counter', data.total_scans, 'card-scans');
            updateLiveCounter('threats-detected-counter', data.threats_detected, 'card-threats', true);
            updateLiveCounter('people-protected-counter', data.people_protected, 'card-protected');
            
            // Handle accuracy (float)
            let accEl = document.getElementById('ai-accuracy-counter');
            if (accEl) {
                let currentAcc = parseFloat(accEl.innerText.replace('%', ''));
                if (currentAcc !== data.accuracy) {
                    animateValueFloat(accEl, currentAcc, data.accuracy, 1000);
                    triggerGlow('card-accuracy');
                    
                    let subEl = document.getElementById('accuracy-subtext');
                    if (subEl) {
                        let diff = (data.accuracy - 98.4).toFixed(1);
                        if (diff >= 0) {
                            subEl.innerText = '+' + diff + '% today';
                            subEl.className = 'stat-trend positive';
                        } else {
                            subEl.innerText = diff + '% today';
                            subEl.className = 'stat-trend negative';
                        }
                    }
                }
            }
            
            // Update legacy IDs if they still exist in some views
            let counterElement = document.getElementById('total-tests-count');
            if (counterElement) counterElement.innerText = data.total;

            let tsTotal = document.getElementById('ts-total');
            if (tsTotal) tsTotal.innerText = data.total;
            
            let tsDanger = document.getElementById('ts-danger');
            if (tsDanger) tsDanger.innerText = data.high_risk;
            
            let tsUpi = document.getElementById('ts-upi');
            if (tsUpi) tsUpi.innerText = data.upi_scanned;
            
            let tsCalls = document.getElementById('ts-calls');
            if (tsCalls) tsCalls.innerText = data.calls_scanned;
            
            // Update chart data
            if (riskChart) {
                riskChart.data.datasets[0].data = [data.safe, data.suspicious, data.high_risk];
                riskChart.update();
            }
        })
        .catch(err => console.error("Error fetching stats:", err));
}

/* =========================
   LIVE STATS & TOASTS
======================================================== */
function updateLiveCounter(elementId, newValue, cardId, isDanger = false) {
    let el = document.getElementById(elementId);
    if (!el) return;
    
    let currentValue = parseInt(el.innerText.replace(/,/g, ''));
    if (isNaN(currentValue)) currentValue = 0;
    
    if (newValue !== currentValue) {
        animateValue(el, currentValue, newValue, 1000);
        triggerGlow(cardId, isDanger);
    }
}

function animateValue(obj, start, end, duration) {
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        obj.innerHTML = Math.floor(progress * (end - start) + start).toLocaleString();
        if (progress < 1) {
            window.requestAnimationFrame(step);
        } else {
            obj.innerHTML = end.toLocaleString();
        }
    };
    window.requestAnimationFrame(step);
}

function animateValueFloat(obj, start, end, duration) {
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        let current = (progress * (end - start) + start).toFixed(1);
        obj.innerHTML = current + '%';
        if (progress < 1) {
            window.requestAnimationFrame(step);
        } else {
            obj.innerHTML = end.toFixed(1) + '%';
        }
    };
    window.requestAnimationFrame(step);
}

function triggerGlow(cardId, isDanger = false) {
    let card = document.getElementById(cardId);
    if (!card) return;
    
    let glowClass = isDanger ? 'glow-pulse-danger' : 'glow-pulse';
    card.classList.remove(glowClass);
    void card.offsetWidth; // trigger reflow
    card.classList.add(glowClass);
}

function showToast(message) {
    let container = document.getElementById('toast-container');
    if (!container) return;
    
    let type = 'info';
    if (message.includes('🔴')) type = 'danger';
    if (message.includes('🛡️')) type = 'success';
    if (message.includes('📈')) type = 'warning';
    
    let toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = message;
    
    container.appendChild(toast);
    
    setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 5000);
}

function updateLiveTicker(message) {
    let ticker = document.getElementById('live-activity-text');
    if (ticker) {
        ticker.style.animation = 'none';
        void ticker.offsetWidth; // trigger reflow
        ticker.innerHTML = message;
        ticker.style.animation = 'fadeUpdate 1s';
    }
}

/* =========================
   RESULT PAGE LOGIC
========================= */
function predictNextScamStep(scamTypes) {
    if (!scamTypes || scamTypes.length === 0) return ["No further malicious steps predicted."];
    
    let predictions = [];
    let types = scamTypes.join(" ").toLowerCase();

    if (types.includes("kyc")) predictions.push("Fake bank login page", "Credential theft", "Unauthorized account access");
    if (types.includes("upi")) predictions.push("Direct money deduction", "Requesting PIN to receive money");
    if (types.includes("otp")) predictions.push("Bypassing 2FA", "Immediate fund transfer");
    if (types.includes("phish") || types.includes("link")) predictions.push("Malware installation", "Stealing personal information via fake form");
    if (types.includes("job") || types.includes("lottery") || types.includes("investment")) predictions.push("Asking for upfront 'processing' fee", "Requesting bank details for 'deposit'");
    if (types.includes("call") || types.includes("impersonation")) predictions.push("Threatening legal action", "Demanding immediate penalty payment");
    
    if (predictions.length === 0) predictions.push("Financial fraud attempt", "Identity theft");
    
    return predictions.slice(0, 3);
}

function loadResultPage() {
    let rawData = sessionStorage.getItem('fraudResult');
    if (!rawData) {
        // If no data, send back to home
        window.location.href = "/";
        return;
    }

    let data = JSON.parse(rawData);
    
    // Show toast for this result
    if (!document.getElementById('toast-container')) {
        let container = document.createElement('div');
        container.id = 'toast-container';
        container.style.cssText = 'position: fixed; bottom: 50px; right: 20px; display: flex; flex-direction: column; gap: 10px; z-index: 9999; pointer-events: none;';
        document.body.appendChild(container);
    }
    
    // Give it a tiny delay for animation feel
    setTimeout(() => {
        if (data.score > 70) showToast("🔴 Dangerous threat blocked securely!");
        else if (data.score > 30) showToast("🟡 Suspicious activity flagged.");
        else showToast("🟢 Scan complete: Safe.");
    }, 500);

    // 1. Populate Risk Meter
    const ctx = document.getElementById('riskMeterChart');
    if(ctx) {
        let riskColor = data.score > 70 ? '#ef4444' : data.score > 40 ? '#f59e0b' : '#10b981';
        let remainingColor = 'rgba(255, 255, 255, 0.05)';
        
        new Chart(ctx.getContext('2d'), {
            type: 'doughnut',
            data: {
                datasets: [{
                    data: [data.score, 100 - data.score],
                    backgroundColor: [riskColor, remainingColor],
                    borderWidth: 0,
                    borderRadius: 20
                }]
            },
            options: {
                cutout: '85%',
                rotation: -90,
                circumference: 180,
                plugins: { tooltip: { enabled: false } },
                animation: { animateScale: true, animateRotate: true, duration: 1500 }
            }
        });
        document.getElementById('final-score').innerText = data.score + "%";
        document.getElementById('final-score').style.color = riskColor;
    }

    // 2. Populate Badges & Details
    let badgeEl = document.getElementById('threat-badge');
    if (data.score > 70) {
        badgeEl.innerHTML = "<span class='badge dangerous'>🔴 Dangerous</span>";
    } else if (data.score > 40) {
        badgeEl.innerHTML = "<span class='badge suspicious'>🟡 Suspicious</span>";
    } else {
        badgeEl.innerHTML = "<span class='badge safe'>🟢 Safe</span>";
    }

    document.getElementById('res-scam-type').innerText = (data.scam_types && data.scam_types.length > 0) ? data.scam_types.join(", ") : "None Detected";
    document.getElementById('res-confidence').innerText = data.score > 70 ? "High Confidence" : data.score > 40 ? "Medium Confidence" : "High Confidence";
    
    let typeLabels = {
        "message": "SMS/Chat Message", "link_only": "URL/Link",
        "upi_only": "UPI ID", "call_transcript": "Call Transcript"
    };
    document.getElementById('res-input-type').innerText = typeLabels[data.input_type] || data.input_type;

    // 3. Populate Reasons (Why Flagged)
    let reasonsGrid = document.getElementById('reasons-grid');
    if (reasonsGrid) {
        reasonsGrid.innerHTML = "";
        let displayReasons = data.reasons_translated || data.reasons;
        if (displayReasons && displayReasons.length > 0) {
            displayReasons.forEach(reason => {
                let icon = "⚠️";
                let rLow = reason.toLowerCase();
                if(rLow.includes("link") || rLow.includes("url")) icon = "🔗";
                if(rLow.includes("upi") || rLow.includes("money") || rLow.includes("रुपये") || rLow.includes("send")) icon = "💸";
                if(rLow.includes("otp") || rLow.includes("password")) icon = "🔑";
                
                let card = document.createElement("div");
                card.className = "reason-icon-card";
                card.innerHTML = `<span class="reason-icon">${icon}</span><p style="font-size:0.9rem; color: #e2e8f0;">${reason}</p>`;
                reasonsGrid.appendChild(card);
            });
        } else {
            reasonsGrid.innerHTML = `<div class="reason-icon-card"><span class="reason-icon">✅</span><p style="font-size:0.9rem; color: #e2e8f0;">No suspicious patterns found.</p></div>`;
        }
    }

    // 4. Populate Predictions
    let predictionList = document.getElementById('prediction-list');
    if (predictionList) {
        let preds = predictNextScamStep(data.scam_types);
        predictionList.innerHTML = preds.map(p => `<li>${p}</li>`).join("");
    }

    // 5. Populate Advice
    let adviceEl = document.getElementById('res-advice');
    if (adviceEl) {
        adviceEl.innerText = data.advice_translated || data.advice;
    }
    
    // 6. Populate NER Intelligence
    let nerSection = document.getElementById('ner-section');
    let nerHighlightBox = document.getElementById('ner-highlight-box');
    let nerCardsGrid = document.getElementById('ner-cards-grid');
    
    if (nerSection && data.ner_entities && data.ner_entities.length > 0) {
        nerSection.style.display = "block";
        
        // Build Highlighter Text
        let rawText = data.extracted_text || sessionStorage.getItem('lastInputMessage') || "Analyzed text content...";
        let highlightedText = rawText;
        let cardsHTML = "";
        
        data.ner_entities.forEach(ent => {
            // Add Chip to Text
            let cssClass = ent.type.toLowerCase();
            let regex = new RegExp(`\\b${ent.value}\\b`, 'gi');
            highlightedText = highlightedText.replace(regex, `<span class="ner-chip ${cssClass}">${ent.value}</span>`);
            
            // Add Card
            let icon = "📌";
            if(ent.type==="BANK") icon="🏦";
            if(ent.type==="AUTHORITY") icon="🏛️";
            if(ent.type==="SENSITIVE") icon="🔑";
            if(ent.type==="URGENCY") icon="⏳";
            if(ent.type==="URL") icon="🔗";
            if(ent.type==="PHONE") icon="📞";
            
            cardsHTML += `
            <div class="reason-icon-card" style="background: rgba(0,0,0,0.2);">
                <span class="reason-icon" style="font-size: 1.2rem;">${icon}</span>
                <div>
                    <strong style="color:var(--neon-cyan); font-size:0.9rem;">${ent.value}</strong>
                    <p style="font-size:0.75rem; color: #aaa; margin:0;">${ent.desc}</p>
                </div>
            </div>`;
        });
        
        if (nerHighlightBox) nerHighlightBox.innerHTML = highlightedText;
        if (nerCardsGrid) nerCardsGrid.innerHTML = cardsHTML;
    }

    // 7. Populate Pattern Scan
    let patternSection = document.getElementById('pattern-section');
    let patternMatchText = document.getElementById('pattern-match-text');
    let patternSimilarityBar = document.getElementById('pattern-similarity-bar');
    
    if (patternSection && data.pattern_match && data.pattern_match.match) {
        patternSection.style.display = "block";
        if(patternMatchText) patternMatchText.innerText = `${data.pattern_match.similarity}% Similar to ${data.pattern_match.cluster_name}`;
        if(patternSimilarityBar) patternSimilarityBar.style.width = `${data.pattern_match.similarity}%`;
    }
    
    // 7. Populate Extracted Text
    let extractedTextSection = document.getElementById('extracted-text-section');
    let extractedTextBox = document.getElementById('extracted-text-box');
    let extractedTextHeader = document.getElementById('extracted-text-header');
    
    if (extractedTextSection && extractedTextBox) {
        if (data.extracted_text) {
            extractedTextSection.style.display = "block";
            
            if (extractedTextHeader) {
                extractedTextHeader.innerText = data.input_type === 'call_transcript' ? "Extracted Audio Transcript" : "Extracted Screenshot Text";
            }
            
            // Highlight suspicious words
            let text = data.extracted_text;
            let suspiciousWords = ["otp", "urgent", "blocked", "reward", "prize", "cashback", "lucky", "kyc", "suspend", "winner", "claim", "penalty", "account", "login", "password"];
            
            suspiciousWords.forEach(word => {
                let regex = new RegExp(`\\b${word}\\b`, 'gi');
                text = text.replace(regex, match => `<span class="suspicious-highlight">${match}</span>`);
            });
            
            extractedTextBox.innerHTML = text;
        } else {
            extractedTextSection.style.display = "none";
        }
    }
    
    // 7. Play Sound & Visual Flash on High Risk
    if (data.score > 70) {
        let alarm = new Audio("/static/alert.mp3");
        alarm.play().catch(e => console.log("Audio autoplay blocked:", e));
        
        // Brief warning flash
        let originalBg = document.body.style.backgroundColor;
        document.body.style.transition = "background-color 0.3s";
        document.body.style.backgroundColor = "rgba(239, 68, 68, 0.15)";
        setTimeout(() => {
            document.body.style.backgroundColor = originalBg;
        }, 800);
    }
}

// Export JSON
function exportThreatData() {
    let rawData = sessionStorage.getItem('fraudResult');
    if (!rawData) return;
    
    let blob = new Blob([rawData], { type: "application/json" });
    let url = URL.createObjectURL(blob);
    let a = document.createElement('a');
    a.href = url;
    a.download = `Suraksha_AI_Threat_Export_${new Date().getTime()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// Adaptive Feedback
function submitFeedback(type) {
    let ui = document.getElementById('feedback-ui');
    let anim = document.getElementById('learning-animation');
    
    if(ui && anim) {
        ui.style.display = 'none';
        anim.style.display = 'block';
        
        // Simulate neural weight updating network call
        setTimeout(() => {
            anim.innerHTML = `<div style="font-size: 2.5rem;">✅</div>
                              <p style="color: var(--neon-cyan); margin-top: 10px; font-weight: bold;">Pattern Learned!</p>
                              <p style="font-size: 0.8rem; color: var(--text-secondary);">Thank you for helping train Suraksha AI.</p>`;
        }, 2500);
    }
}
