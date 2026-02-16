// CONFIGURATION
// Change this URL to your Render Backend URL when deployed
// Localhost default: https://oshia-backend.onrender.com
const API_URL = "https://oshia-backend.onrender.com"; 
// Example for Production: const API_URL = "https://oshia-backend.onrender.com";

// STATE
let currentThumbnailData = null;
let translatedSrtContent = "";
let improvedSrtContent = "";

// --- UTILITY FUNCTIONS ---

function switchTab(tabId) {
    // Hide all sections
    document.querySelectorAll('.tool-section').forEach(el => el.classList.remove('active-tool'));
    // Deactivate all buttons
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    
    // Show selected
    document.getElementById(`${tabId}-tool`).classList.add('active-tool');
    // Find button that calls this function (rough approximation for simplicity)
    const btns = document.querySelectorAll('.nav-btn');
    if(tabId === 'thumbnail') btns[0].classList.add('active');
    if(tabId === 'text-trans') btns[1].classList.add('active');
    if(tabId === 'srt-trans') btns[2].classList.add('active');
    if(tabId === 'subtitle') btns[3].classList.add('active');
    
    hideStatus();
}

function showLoader() { document.getElementById('loader').classList.remove('hidden'); }
function hideLoader() { document.getElementById('loader').classList.add('hidden'); }

function showStatus(msg, type) {
    const el = document.getElementById('status-msg');
    el.textContent = msg;
    el.className = `status-box status-${type}`; // status-error or status-success
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 5000);
}
function hideStatus() { document.getElementById('status-msg').classList.add('hidden'); }

// --- 1. THUMBNAIL TOOL ---

const canvas = document.getElementById('thumb-canvas');
const ctx = canvas.getContext('2d');
const thumbUpload = document.getElementById('thumb-upload');
const thumbText = document.getElementById('thumb-text');
const thumbRatio = document.getElementById('thumb-ratio');

let uploadedImage = null;

function initCanvas() {
    canvas.width = 1280;
    canvas.height = 720;
    drawThumbnail();
}

thumbUpload.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
            uploadedImage = new Image();
            uploadedImage.onload = drawThumbnail;
            uploadedImage.src = event.target.result;
        };
        reader.readAsDataURL(file);
    }
});

thumbText.addEventListener('input', drawThumbnail);
thumbRatio.addEventListener('change', drawThumbnail);

function drawThumbnail() {
    // Set Dimensions based on ratio
    const ratio = thumbRatio.value;
    let w = 1280, h = 720;
    
    if (ratio === '16:9') { w=1280; h=720; }
    else if (ratio === '9:16') { w=720; h=1280; }
    else if (ratio === '3:4') { w=900; h=1200; }
    else if (ratio === '1:1') { w=1000; h=1000; }

    canvas.width = w;
    canvas.height = h;

    // Fill Background
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, 0, w, h);

    // Draw Image (Cover style centered)
    if (uploadedImage) {
        // Calculate aspect ratios
        const imgRatio = uploadedImage.width / uploadedImage.height;
        const canvasRatio = w / h;
        let renderW, renderH, offsetX, offsetY;

        if (imgRatio > canvasRatio) {
            renderH = h;
            renderW = uploadedImage.width * (h / uploadedImage.height);
            offsetX = (w - renderW) / 2;
            offsetY = 0;
        } else {
            renderW = w;
            renderH = uploadedImage.height * (w / uploadedImage.width);
            offsetX = 0;
            offsetY = (h - renderH) / 2;
        }
        ctx.drawImage(uploadedImage, offsetX, offsetY, renderW, renderH);
    }

    // Draw Overlay Text
    const text = thumbText.value;
    if (text) {
        // Semi-transparent overlay at bottom
        ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
        ctx.fillRect(0, h - (h/3), w, h/3);

        ctx.fillStyle = "white";
        ctx.font = `bold ${w/15}px Inter`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, w/2, h - (h/6));
    }
}

function downloadThumbnail() {
    const link = document.createElement('a');
    link.download = 'oshia-thumbnail.png';
    link.href = canvas.toDataURL();
    link.click();
}

initCanvas();

// --- 2. TEXT TRANSLATOR ---

async function translateText() {
    const text = document.getElementById('source-text').value;
    const lang = document.getElementById('text-lang').value;
    const outputDiv = document.getElementById('text-output');

    if (!text) return showStatus("Please enter text", "error");

    showLoader();
    try {
        const res = await fetch(`${API_URL}/api/translate-text`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, targetLanguage: lang })
        });
        
        const data = await res.json();
        if (data.error) throw new Error(data.error);

        outputDiv.textContent = data.translatedText;
    } catch (err) {
        showStatus(err.message, "error");
    } finally {
        hideLoader();
    }
}

function copyText() {
    const text = document.getElementById('text-output').textContent;
    if(text) {
        navigator.clipboard.writeText(text);
        showStatus("Copied to clipboard!", "success");
    }
}

// --- 3. SRT TRANSLATOR ---

async function translateSrt() {
    const fileInput = document.getElementById('srt-file');
    const lang = document.getElementById('srt-lang').value;
    
    if (!fileInput.files[0]) return showStatus("Please upload an .srt file", "error");

    showLoader();
    
    // Read file text
    const reader = new FileReader();
    reader.onload = async (e) => {
        const content = e.target.result;
        
        try {
            const res = await fetch(`${API_URL}/api/translate-srt`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ srtContent: content, targetLanguage: lang })
            });

            const data = await res.json();
            if (data.error) throw new Error(data.error);

            translatedSrtContent = data.translatedSrt;
            
            // Show preview (first 200 chars)
            const preview = document.getElementById('srt-preview');
            preview.textContent = translatedSrtContent.substring(0, 300) + "...";
            preview.classList.remove('hidden');
            document.getElementById('srt-dl-btn').classList.remove('hidden');
            
            showStatus("Translation Complete!", "success");
        } catch (err) {
            showStatus(err.message, "error");
        } finally {
            hideLoader();
        }
    };
    reader.readAsText(fileInput.files[0]);
}

// --- 4. SUBTITLE TOOL ---

async function processSubtitle() {
    const fileInput = document.getElementById('sub-file');
    const instruction = document.getElementById('sub-action').value;

    if (!fileInput.files[0]) return showStatus("Please upload an .srt file", "error");

    showLoader();

    const reader = new FileReader();
    reader.onload = async (e) => {
        const content = e.target.result;
        
        try {
            const res = await fetch(`${API_URL}/api/subtitle`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ srtContent: content, instruction })
            });

            const data = await res.json();
            if (data.error) throw new Error(data.error);

            improvedSrtContent = data.improvedSrt;

            const preview = document.getElementById('sub-preview');
            preview.textContent = improvedSrtContent.substring(0, 300) + "...";
            preview.classList.remove('hidden');
            document.getElementById('sub-dl-btn').classList.remove('hidden');

            showStatus("Improvement Complete!", "success");
        } catch (err) {
            showStatus(err.message, "error");
        } finally {
            hideLoader();
        }
    };
    reader.readAsText(fileInput.files[0]);
}

// SHARED DOWNLOAD LOGIC FOR SRT
function downloadSrt(type) {
    const content = type === 'translated' ? translatedSrtContent : improvedSrtContent;
    if (!content) return;

    const blob = new Blob([content], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `oshia_${type}.srt`;
    a.click();
    window.URL.revokeObjectURL(url);

}
