/**
 * Deep Test Suite for Jewellery Barcode Tag Printing & Hardware Calibration
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('=== RUNNING JEWELLERY TAG PRINTING & CALIBRATION TEST SUITE ===\n');

const htmlContent = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const jsContent = fs.readFileSync(path.join(__dirname, 'js', 'app.js'), 'utf8');

// Test Suite 1: index.html Structure & UI Controls
console.log('[Suite 1] UI Controls & Preset Structure Verification:');

// Presets
assert(htmlContent.includes('id="tag-preset-50-15"'), 'Missing tag-preset-50-15 (Default 50x15mm preset)');
assert(htmlContent.includes('id="tag-preset-50-10"'), 'Missing tag-preset-50-10');
assert(htmlContent.includes('id="tag-preset-butterfly-84"'), 'Missing tag-preset-butterfly-84');
assert(htmlContent.includes('id="tag-preset-rattail-84"'), 'Missing tag-preset-rattail-84');
assert(htmlContent.includes('id="tag-preset-rattail-75"'), 'Missing tag-preset-rattail-75');
assert(htmlContent.includes('id="tag-preset-butterfly"'), 'Missing tag-preset-butterfly');
assert(htmlContent.includes('id="tag-preset-dumbbell"'), 'Missing tag-preset-dumbbell');
assert(htmlContent.includes('id="tag-preset-custom"'), 'Missing tag-preset-custom');
console.log('  ✓ All Jewellery Tag presets (Default 50x15, 50x10, Butterfly 84x12, Rat-Tail 84x12, 75x12, 50x12, 48x26, Custom) verified.');

// Inputs
assert(htmlContent.includes('id="tag-custom-width" value="50"'), 'Width custom input default not 50mm');
assert(htmlContent.includes('id="tag-custom-height" value="15"'), 'Height custom input default not 15mm');
assert(htmlContent.includes('id="tag-print-width" value="50"'), 'Width default not 50mm');
assert(htmlContent.includes('id="tag-print-height" value="15"'), 'Height default not 15mm');
assert(htmlContent.includes('id="tag-print-unit"'), 'Missing tag-print-unit select');
assert(htmlContent.includes('id="tag-print-layout"'), 'Missing tag-print-layout select');
console.log('  ✓ Dimension inputs (50mm width x 15mm height default) and Layout Zone selector verified.');

// Hardware Calibration
assert(htmlContent.includes('id="tag-cal-top" value="0.5"'), 'Top margin default not 0.5mm');
assert(htmlContent.includes('id="tag-cal-left" value="0.5"'), 'Left margin default not 0.5mm');
assert(htmlContent.includes('id="tag-cal-bottom" value="0.5"'), 'Bottom margin default not 0.5mm');
assert(htmlContent.includes('id="tag-cal-gap" value="0"'), 'Bridge gap default not 0mm');
assert(htmlContent.includes('id="tag-cal-font-scale"'), 'Missing tag-cal-font-scale input');
console.log('  ✓ Thermal printer hardware margin calibration controls (Little Margins 0.5mm, Bridge Gap 0mm, Font Zoom) verified.');

// Action Buttons
assert(htmlContent.includes('id="btn-print-tags"'), 'Missing btn-print-tags');
assert(htmlContent.includes('id="btn-print-tags-bottom"'), 'Missing btn-print-tags-bottom');
assert(htmlContent.includes('id="btn-open-tag-tab"'), 'Missing btn-open-tag-tab');
assert(htmlContent.includes('id="btn-open-tag-tab-bottom"'), 'Missing btn-open-tag-tab-bottom');
assert(htmlContent.includes('id="tag-weight-both"'), 'Missing tag-weight-both radio');
assert(htmlContent.includes('id="tag-weight-gross-only"'), 'Missing tag-weight-gross-only radio');
assert(htmlContent.includes('id="tag-no-with"'), 'Missing tag-no-with radio');
assert(htmlContent.includes('id="tag-no-without"'), 'Missing tag-no-without radio');
assert(htmlContent.includes('id="modal-tag-print-options"'), 'Missing modal-tag-print-options modal');
assert(htmlContent.includes('id="btn-confirm-print-with-tag"'), 'Missing btn-confirm-print-with-tag');
assert(htmlContent.includes('id="btn-confirm-print-without-tag"'), 'Missing btn-confirm-print-without-tag');
assert(htmlContent.includes('id="tag-tspl-dpi"'), 'Missing tag-tspl-dpi');
assert(htmlContent.includes('id="tag-tspl-density"'), 'Missing tag-tspl-density');
assert(htmlContent.includes('id="btn-tspl-print-usb"'), 'Missing btn-tspl-print-usb');
assert(htmlContent.includes('id="btn-tspl-download-prn"'), 'Missing btn-tspl-download-prn');
assert(htmlContent.includes('src="js/qz-tray.js"'), 'Missing js/qz-tray.js script tag');
assert(htmlContent.includes('src="js/jspdf.umd.min.js"'), 'Missing js/jspdf.umd.min.js script tag');
assert(htmlContent.includes('id="btn-export-tag-img-top"'), 'Missing btn-export-tag-img-top');
assert(htmlContent.includes('id="btn-export-tag-pdf-top"'), 'Missing btn-export-tag-pdf-top');
assert(htmlContent.includes('id="btn-export-1200dpi-img"'), 'Missing btn-export-1200dpi-img');
assert(htmlContent.includes('id="btn-export-1200dpi-pdf"'), 'Missing btn-export-1200dpi-pdf');
assert(htmlContent.includes('id="tag-qz-printer-select"'), 'Missing tag-qz-printer-select');
assert(htmlContent.includes('id="modal-qz-printer-select"'), 'Missing modal-qz-printer-select');
assert(htmlContent.includes('id="btn-qz-print-with-tag"'), 'Missing btn-qz-print-with-tag');
assert(htmlContent.includes('id="btn-qz-print-without-tag"'), 'Missing btn-qz-print-without-tag');
console.log('  ✓ Print Tags, Weight Display Mode, Tag No Display Mode, TSC TSPL2 & QZ Tray controls verified.');

// Test Suite 2: Mock DOM Execution of Tag Engine & Real app.js Loading
console.log('\n[Suite 2] JS Tag Engine Execution & Calibration Logic:');

// Create mock browser environment
const mockElements = {
  'tag-print-width': { value: '50' },
  'tag-custom-width': { value: '50' },
  'tag-print-height': { value: '15' },
  'tag-custom-height': { value: '15' },
  'tag-print-unit': { value: 'mm' },
  'tag-print-layout': { value: 'split' },
  'tag-cal-top': { value: '0.5' },
  'tag-cal-left': { value: '0.5' },
  'tag-cal-bottom': { value: '0.5' },
  'tag-cal-gap': { value: '0' },
  'tag-cal-font-scale': { value: '100' },
  'tag-tspl-dpi': { value: '203' },
  'tag-tspl-density': { value: '8' },
  'tag-tspl-speed': { value: '2' },
  'tag-tspl-gap': { value: '2' },
  'tag-tspl-direction': { value: '1' },
  'tag-tspl-shift-x': { value: '-19' },
  'tag-tspl-shift-y': { value: '3.5' },
  'modal-tspl-shift-x': { value: '-19' },
  'modal-tspl-shift-y': { value: '3.5' },
  'tag-tspl-baud': { value: '9600' },
  'tag-qz-status-badge': { textContent: '', className: '' },
  'modal-qz-status-badge': { textContent: '', className: '' },
  'tag-qz-printer-select': { value: '', innerHTML: '' },
  'modal-qz-printer-select': { value: '', innerHTML: '' },
  'modal-tspl-tag-no-mode': { value: 'with' },
  'tag-opt-cust': { checked: true },
  'tag-opt-ornament': { checked: true },
  'tag-opt-huid': { checked: true },
  'tag-opt-qr': { checked: true },
  'tag-weight-both': { checked: true },
  'tag-weight-gross-only': { checked: false },
  'tag-no-with': { checked: true },
  'tag-no-without': { checked: false },
  'btn-print-tags': { disabled: true, classList: { remove() {}, add() {} }, setAttribute() {}, removeAttribute() {} },
  'btn-print-tags-bottom': { disabled: true, classList: { remove() {}, add() {} }, setAttribute() {}, removeAttribute() {} },
  'btn-open-tag-tab': { disabled: true, classList: { remove() {}, add() {} }, setAttribute() {}, removeAttribute() {} },
  'btn-open-tag-tab-bottom': { disabled: true, classList: { remove() {}, add() {} }, setAttribute() {}, removeAttribute() {} },
  'tag-mini-preview': { style: {}, innerHTML: '' },
  'tag-preview-dims-label': { textContent: '' },
  'tag-preset-50-15': { className: '' },
  'tag-preset-50-10': { className: '' },
  'tag-preset-butterfly-84': { className: '' },
  'tag-preset-rattail-84': { className: '' },
  'tag-preset-rattail-75': { className: '' },
  'tag-preset-butterfly': { className: '' },
  'tag-preset-dumbbell': { className: '' },
  'tag-preset-custom': { className: '' }
};

const iframePrintLogs = [];
let createdCanvasCalls = [];

global.document = {
  getElementById(id) {
    return mockElements[id] || null;
  },
  querySelectorAll() {
    return [];
  },
  createElement(tag) {
    if (tag === 'iframe') {
      const entry = { writtenHtml: '', printed: false, focused: false };
      iframePrintLogs.push(entry);
      return {
        id: '',
        name: '',
        style: {},
        setAttribute() {},
        remove() {},
        contentWindow: {
          focus() { entry.focused = true; },
          print() { entry.printed = true; },
          document: {
            open() {},
            write(html) { entry.writtenHtml = html; },
            close() {},
            fonts: { ready: Promise.resolve() }
          }
        }
      };
    }
    if (tag === 'canvas') {
      const ctxOps = { fillRects: [], fonts: [], fillTexts: [], width: 0, height: 0 };
      const canvasMock = {
        width: 0,
        height: 0,
        getContext() {
          return {
            fillStyle: '#000000',
            font: '',
            textAlign: 'left',
            textBaseline: 'top',
            fillRect(x, y, w, h) {
              ctxOps.fillRects.push({ x, y, w, h, fillStyle: this.fillStyle });
            },
            fillText(text, x, y, maxW) {
              ctxOps.fonts.push(this.font);
              ctxOps.fillTexts.push({ text, x, y, maxW, font: this.font });
            },
            save() {},
            translate() {},
            rotate() {},
            restore() {},
            getImageData(x, y, w, h) {
              return { data: new Uint8ClampedArray(w * h * 4) };
            },
            putImageData() {}
          };
        },
        toDataURL() {
          ctxOps.width = this.width;
          ctxOps.height = this.height;
          return 'data:image/png;base64,MOCK1BIT';
        },
        _ops: ctxOps
      };
      createdCanvasCalls.push(canvasMock);
      return canvasMock;
    }
    return { id: '', style: {}, setAttribute() {}, remove() {}, contentWindow: { document: { open() {}, write() {}, close() {} } } };
  },
  body: { appendChild() {}, removeChild() {} }
};

global.window = {
  addEventListener() {},
  open() { return { document: { open() {}, write() {}, close() {} }, focus() {} }; }
};

// Evaluate QRCode library and app.js
const qrcodeCode = fs.readFileSync(path.join(__dirname, 'js', 'qrcode.min.js'), 'utf8');
eval(qrcodeCode);
eval(jsContent);
if (window.state && Array.isArray(window.state.intakeBatches) && window.state.intakeBatches.length === 0) {
  window.state.intakeBatches.push({
    jobDocket: 'JOB-2026-2369',
    receiptNo: 'REC-11981',
    customer: 'ROYCO JEWELLERS (CHINSURAH)',
    bis: '5439472',
    reqNo: '119813505',
    metal: 'Gold',
    articleType: 'Chain',
    pcs: 1,
    purity: '22K 916',
    rate: 75.00,
    netWt: 11.990,
    grossWt: 11.990,
    date: '14-11-2026',
    receiveBatchDone: true,
    workflowStatus: 'BATCH_CREATED',
    status: 'Marked & Ready',
    tagData: [{ pieceIndex: 1, tagCode: 'Q1', huid: '45GNA3', articleType: 'RING', grossWt: 11.990, netWt: 11.990 }]
  });
}

assert(typeof window.onTagPresetChanged === 'function', 'Missing window.onTagPresetChanged');
assert(typeof window.updateTagMiniPreview === 'function', 'Missing window.updateTagMiniPreview');
assert(typeof window.buildTagPrintDocument === 'function', 'Missing window.buildTagPrintDocument');
assert(typeof window.buildCompactTagQrData === 'function', 'Missing window.buildCompactTagQrData');
assert(typeof window.createTagQrMatrix === 'function', 'Missing window.createTagQrMatrix');
assert(typeof window.generateQrCodeSvg === 'function', 'Missing window.generateQrCodeSvg');
assert(typeof window.printCustomTags === 'function', 'Missing window.printCustomTags');
assert(typeof window.confirmTagPrintWithMode === 'function', 'Missing window.confirmTagPrintWithMode');
assert(typeof window.openTagPrintTab === 'function', 'Missing window.openTagPrintTab');
assert(window.tagConfig && window.tagConfig.wMm === 50 && window.tagConfig.hMm === 15, 'tagConfig wMm: 50, hMm: 15 default verified');
console.log('  ✓ Core functions implemented, default tagConfig (wMm: 50, hMm: 15, layout: split) and properly exported to window.');

// Test Suite 2B: Multi-Line Labeled Scan QR Payload + Enlarged HUID / Spacing Verification
console.log('\n[Suite 2B] Multi-Line Scan Format QR Payload & Matrix Verification:');

const payloadWithNw = window.buildCompactTagQrData('45GNA3', 'Q1', true, '14-11-2026', 'Gold', '22K 916', '11.990g', 'ROYCO JEWELLERS (CHINSURAH)', 'RING', '11.990g', true);
assert.strictEqual(payloadWithNw, '45GNA3 / ROYCO JEWELLERS CHINSURAH / GOLD 22K 916 / RING / GW 11.990 NW 11.990', 'QR must hold every detail in the short format');
assert(!payloadWithNw.includes('Q1'), 'QR payload must NOT contain Tag No');
const payloadWithoutNw = window.buildCompactTagQrData('45GNA3', 'Q1', false, '14-11-2026', 'Silver', '22K 925', '1.920g', 'ROYCO JEWELLERS (CHINSURAH)', 'KANBALA', '1.920g', false);
assert.strictEqual(payloadWithoutNw, '45GNA3 / ROYCO JEWELLERS CHINSURAH / SILVER 22K 925 / KANBALA / WT 1.920');

// Phones must be able to read every code: squares of at least 0.33 mm with a white edge on the tag
const jsqrModule = { exports: {} };
new Function('module', 'exports', 'window', 'self', fs.readFileSync(path.join(__dirname, 'js', 'jsQR.js'), 'utf8'))(jsqrModule, jsqrModule.exports, {}, {});
const readQr = jsqrModule.exports.default || jsqrModule.exports;
const longName = 'SHREE GANESH JEWELLERY WORKS AND GOLD ORNAMENTS PRIVATE LIMITED (KOLKATA) & SONS';
for (const [h, dpm] of [[15, 8], [15, 12], [12, 8], [12, 12], [26, 8]]) {
  for (const name of ['ROYCO JEWELLERS (CHINSURAH)', longName, '']) {
    const text = window.buildCompactTagQrData('45GNA3', 'Q1', true, '', 'Gold', '22K 916', '125.990g', name, 'MANGALSUTRA', '125.990g', true, h, dpm);
    const qr = window.createTagQrMatrix(text, h, dpm);
    const moduleMm = qr._cellDots / dpm;
    assert(moduleMm >= 0.33, `QR squares too small to scan on a ${h} mm tag (${moduleMm} mm): ${text}`);
    assert((qr.getModuleCount() + 3) * qr._cellDots <= h * dpm, 'QR must keep a white edge inside the tag');
    ['45GNA3', 'GOLD 22K 916', 'MANGALSUTRA', 'NW 125.990'].forEach(t => assert(text.includes(t), `${t} must never be dropped from the QR`));
  }
}
const qrWithNw = window.createTagQrMatrix(payloadWithNw);
assert(qrWithNw.getModuleCount() <= 33, `QR must stay at 33 squares or fewer, got ${qrWithNw.getModuleCount()}`);

const sampleMods = qrWithNw.getModuleCount();
const snappedMm = Number((Math.floor(12.25 / (sampleMods * 0.125)) * sampleMods * 0.125).toFixed(3));
const sampleSvg = window.generateQrCodeSvg(payloadWithNw, 100, { quietMods: 0, mmSize: snappedMm });
assert(sampleSvg.includes(`viewBox="0 0 ${sampleMods} ${sampleMods}"`) && sampleSvg.includes(`width="${snappedMm}mm" height="${snappedMm}mm"`), 'generateQrCodeSvg must emit exact integer-dot snapped SVG for the payload');
console.log('  ✓ Short QR text with every detail; squares stay big enough for phones on 12, 15 and 26 mm tags.');

// Test Suite 3: Print Document Geometry & Output Verification
console.log('\n[Suite 3] Print Document Geometry & Tag Layout Rendering:');

// Case 0: Default 50x15mm Tag (5cm x 1.5cm) with 0.5mm little margins, 100% full-width customer name, 50/50 bottom split & even spacing
window.onTagPresetChanged('50-15');
assert.strictEqual(mockElements['tag-print-width'].value, 50);
assert.strictEqual(mockElements['tag-custom-width'].value, 50);
assert.strictEqual(mockElements['tag-print-height'].value, 15);
assert.strictEqual(mockElements['tag-custom-height'].value, 15);
assert.strictEqual(mockElements['tag-cal-top'].value, 0.5);
assert.strictEqual(mockElements['tag-cal-left'].value, 0.5);
assert.strictEqual(mockElements['tag-cal-bottom'].value, 0.5);
assert.strictEqual(mockElements['tag-cal-gap'].value, 0);
assert.strictEqual(mockElements['tag-print-layout'].value, 'split');

const defaultDoc = window.buildTagPrintDocument(false);
assert(defaultDoc.includes('size: 50mm 15mm'), 'Missing @page 50mm 15mm');
assert(defaultDoc.includes('padding-top:0.50mm'), 'Missing padding-top:0.50mm');
assert(defaultDoc.includes('padding-left:0.50mm'), 'Missing padding-left:0.50mm');
assert(defaultDoc.includes('padding-bottom:0.50mm'), 'Missing padding-bottom:0.50mm');
assert(defaultDoc.includes('tag-customer-header'), 'Missing left-aligned tag-customer-header');
assert(defaultDoc.includes('width:24.5mm'), 'Missing 50/50 split left half (24.5mm at exact 25mm fold)');
assert(defaultDoc.includes('tag-head'), 'Missing tag-head container');
assert(defaultDoc.includes('tag-tail'), 'Missing tag-tail container');
assert(defaultDoc.includes('tag-qr-quiet-box'), 'Missing tag-qr-quiet-box white quiet zone wrapper around SVG QR');
assert(defaultDoc.includes('ROYCO JEWELLERS'), 'Missing customer name');
assert(defaultDoc.includes('Gold') && defaultDoc.includes('Q1') && defaultDoc.includes('22K 916'), 'Missing Date + Gold + Q1 + 22K 916 on same line');
assert(!defaultDoc.includes('TAG NO :'), 'TAG NO label text must be removed');
assert(defaultDoc.includes('GROSS WEIGHT:'), 'Missing GROSS WEIGHT');
assert(defaultDoc.includes('NET WEIGHT:'), 'Missing NET WEIGHT in Both mode');
assert(!defaultDoc.includes('DATE:'), 'DATE: text label must be removed from left details');
assert(!defaultDoc.includes('ARTICLE:'), 'ARTICLE: text label must be removed from left details');
assert(!defaultDoc.includes('HUID NUMBER:'), 'HUID NUMBER and its number must be removed from left details');
assert(defaultDoc.includes('font-size:8.00pt'), 'WITH Net Weight tag must use 8.00pt font size');
assert(defaultDoc.includes('font-weight:400') && !defaultDoc.includes('font-weight:800') && !defaultDoc.includes('font-weight:900'), 'Tag text must NOT be bold (font-weight:400)');
assert(!/(?<![a-z-])transform\s*:/i.test(defaultDoc), 'Vector HTML print must contain ZERO CSS transform: rules on text');
assert(!defaultDoc.includes('<img src="data:image/png') && !defaultDoc.includes('data:image/png'), 'Vector HTML print must contain ZERO PNG <img> tags');
assert(!defaultDoc.includes('class="print-tag tag-split-mode" style="width:50mm; height:15mm; max-width:50mm; max-height:15mm; margin:0; padding:0;'), 'Left details text must stay pure native vector HTML rather than whole-tag bitmap');
assert(/viewBox="0 0 \d+ \d+"/.test(defaultDoc) && /width="\d+(\.\d+)?mm" height="\d+(\.\d+)?mm"/.test(defaultDoc), 'QR SVG must be integer-dot snapped vector SVG');
assert(defaultDoc.includes('gap:2.2mm'), 'Space between vertical HUID and QR code must be increased to 2.2mm');
assert(defaultDoc.includes('class="tag-huid-vert"') && defaultDoc.includes('font-size:10.56pt'), 'Vertical HUID size ONLY must be increased to 10.56pt while left text remains 8.00pt');
assert(defaultDoc.includes('justify-content:flex-end'), 'QR code container must align to right side with minimal margin');
assert(defaultDoc.includes('writing-mode:vertical-rl'), 'HUID must render vertically before the QR code');
assert(!defaultDoc.includes('SCAN QR'), 'SCAN QR should be removed from right half');

const newTabDoc = window.buildTagPrintDocument(true);
const newTabTagsSection = newTabDoc.slice(newTabDoc.indexOf('<div class="preview-wrapper">'));
assert(/viewBox="0 0 \d+ \d+"/.test(newTabDoc) && newTabDoc.includes('font-size:10.56pt'), 'New tab preview must emit snapped SVG QR and enlarged vertical HUID');
assert(!newTabDoc.includes('<img src="data:image/png') && !/(?<![a-z-])transform\s*:/i.test(newTabDoc) && !/text-transform\s*:/i.test(newTabTagsSection), 'New tab preview must have zero PNG QR images and zero CSS transform: on tag elements');

// Test Gross Weight Only mode
mockElements['tag-weight-both'].checked = false;
mockElements['tag-weight-gross-only'].checked = true;
const grossOnlyDoc = window.buildTagPrintDocument(false);
assert(grossOnlyDoc.includes('GROSS WEIGHT:'), 'Missing GROSS WEIGHT in Gross Only mode');
assert(!grossOnlyDoc.includes('NET WEIGHT:'), 'NET WEIGHT must not appear in Gross Weight Only mode');
assert(grossOnlyDoc.includes('font-size:8.00pt'), 'WITHOUT Net Weight tag must set left text font size to 8.00pt');
assert(grossOnlyDoc.includes('font-weight:400') && !/(?<![a-z-])transform\s*:/i.test(grossOnlyDoc), 'WITHOUT Net Weight must keep font-weight:400 and zero CSS transform:');
assert(grossOnlyDoc.includes('font-size:10.56pt') && grossOnlyDoc.includes('gap:2.2mm'), 'WITHOUT Net Weight must keep enlarged HUID and 2.2mm HUID-QR spacing');
assert(!grossOnlyDoc.includes('<img src="data:image/png'), 'WITHOUT Net Weight must contain zero PNG <img> tags');
mockElements['tag-weight-both'].checked = true;
mockElements['tag-weight-gross-only'].checked = false;
// Test Without Tag No mode
mockElements['tag-no-with'].checked = false;
mockElements['tag-no-without'].checked = true;
const withoutTagDoc = window.buildTagPrintDocument(false);
assert(!withoutTagDoc.includes('TAG NO'), 'TAG NO must not appear in Without Tag No mode');
assert(!withoutTagDoc.includes('ARTICLE:'), 'ARTICLE: label must not appear');
assert(withoutTagDoc.includes('22K 916'), 'Purity 22K 916 must appear cleanly in Without Tag No mode');
assert(withoutTagDoc.includes('font-size:10.56pt') && withoutTagDoc.includes('gap:2.2mm'), 'Without Tag No must keep enlarged HUID and 2.2mm gap');
assert(withoutTagDoc.includes('font-size:8.00pt') && withoutTagDoc.includes('font-weight:400') && !/(?<![a-z-])transform\s*:/i.test(withoutTagDoc) && !withoutTagDoc.includes('<img src="data:image/png'), 'Without Tag No must keep pure 8.00pt non-bold vector HTML');
mockElements['tag-no-with'].checked = true;
mockElements['tag-no-without'].checked = false;

// Test 6-column With Tag Id and 5-column Without Tag Id Excel Paste Parsing
const sheetWithTag = [
  ['S No.', 'Item Category', 'No Of Unit', 'HUID', 'Tag Id', 'Weight of Article(Gms)'],
  ['1', 'RING', '1', '45GNA3', 'Q1', '11.990'],
  ['2', 'CHAIN', '1', '7K2P9X', 'T25', '24.500']
];
const parsedWithTag = window.convertExcelSheetToRows(sheetWithTag);
assert.strictEqual(parsedWithTag.length, 2);
assert.strictEqual(parsedWithTag[0].tagNo, 'Q1');
assert.strictEqual(parsedWithTag[0].huid, '45GNA3');
assert.strictEqual(parsedWithTag[0].grossWt, '11.990');
assert.strictEqual(parsedWithTag[1].tagNo, 'T25');

const sheetWithoutTag = [
  ['S No.', 'Item Category', 'No Of Unit', 'HUID', 'Weight of Article(Gms)'],
  ['1', 'BANGLE', '1', '9M4L2Z', '18.250']
];
const parsedWithoutTag = window.convertExcelSheetToRows(sheetWithoutTag);
assert.strictEqual(parsedWithoutTag.length, 1);
assert.strictEqual(parsedWithoutTag[0].tagNo, '');
assert.strictEqual(parsedWithoutTag[0].huid, '9M4L2Z');
assert.strictEqual(parsedWithoutTag[0].ornamentsType, 'BANGLE');
assert.strictEqual(parsedWithoutTag[0].grossWt, '18.250');

console.log('  ✓ 50×15mm default tag, With/Without Tag No modes, and 5/6-column Excel paste parsing verified.');

// Case 1: Butterfly Dual-Zone (84x12mm with 12mm Bridge Gap)
window.onTagPresetChanged('butterfly-84');
assert.strictEqual(mockElements['tag-print-width'].value, 84);
assert.strictEqual(mockElements['tag-print-height'].value, 12);
assert.strictEqual(mockElements['tag-cal-gap'].value, 12);
assert.strictEqual(mockElements['tag-print-layout'].value, 'split');

const butterflyDoc = window.buildTagPrintDocument(false);
assert(butterflyDoc.includes('size: 84mm 12mm'), 'Missing @page 84mm 12mm');
assert(butterflyDoc.includes('tag-head'), 'Missing tag-head container');
assert(butterflyDoc.includes('tag-bridge'), 'Missing tag-bridge gap container');
assert(butterflyDoc.includes('tag-tail'), 'Missing tag-tail container');
assert(butterflyDoc.includes('ROYCO JEWELLERS'), 'Missing customer name');
assert(butterflyDoc.includes('45GNA3'), 'Missing HUID in tail');
assert(butterflyDoc.includes('.print-tag:last-child'), 'Missing print-tag:last-child page break rule');
assert(butterflyDoc.includes('page-break-after: auto !important'), 'Missing page-break-after auto rule for last child');
console.log('  ✓ 84×12mm Butterfly dual-zone document verified (Head + 12mm Bridge Gap + Tail + Zero trailing blank pages).');

// Case 2: Rat-Tail (84x12mm with gap 0)
window.onTagPresetChanged('rattail-84');
assert.strictEqual(mockElements['tag-cal-gap'].value, 0);
const rattailDoc = window.buildTagPrintDocument(false);
assert(rattailDoc.includes('size: 84mm 12mm'), 'Missing @page 84mm 12mm');
assert(rattailDoc.includes('tag-head'), 'Missing tag-head container');
assert(rattailDoc.includes('tag-tail'), 'Missing tag-tail container');
console.log('  ✓ 84×12mm Rat-tail tag geometry verified.');

// Case 3: Compact Butterfly Tag (50x12mm) + 50x15mm Compact Mode Vector Verification
window.onTagPresetChanged('butterfly');
assert.strictEqual(mockElements['tag-print-width'].value, 50);
assert.strictEqual(mockElements['tag-print-height'].value, 12);
assert.strictEqual(mockElements['tag-print-layout'].value, 'compact');
const compactDoc = window.buildTagPrintDocument(false);
assert(compactDoc.includes('size: 50mm 12mm'), 'Missing @page 50mm 12mm');
assert(compactDoc.includes('tag-compact-mode'), 'Missing tag-compact-mode container');
assert(/viewBox="0 0 \d+ \d+"/.test(compactDoc) && compactDoc.includes('font-size:8.50pt'), '50x12mm compact mode must emit snapped SVG QR and enlarged vertical HUID (8.50pt)');
assert(compactDoc.includes('font-weight:400') && !/transform\s*:/i.test(compactDoc) && !compactDoc.includes('<img src="data:image/png'), '50x12mm compact mode must stay pure vector HTML with zero CSS transform: and zero PNG');

window.onTagPresetChanged('50-15');
mockElements['tag-print-layout'].value = 'compact';
const compact5015Doc = window.buildTagPrintDocument(false);
assert(compact5015Doc.includes('tag-compact-mode') && /viewBox="0 0 \d+ \d+"/.test(compact5015Doc), '50x15mm compact mode must emit vector SVG QR');
assert(compact5015Doc.includes('gap:1.8mm') && compact5015Doc.includes('font-size:10.56pt'), '50x15mm compact mode must increase HUID gap and HUID size');
assert(compact5015Doc.includes('font-size:8.00pt') && compact5015Doc.includes('font-weight:400'), '50x15mm compact mode must use 8.00pt font-weight:400 left text');
assert(!/transform\s*:/i.test(compact5015Doc) && !compact5015Doc.includes('<img src="data:image/png'), '50x15mm compact mode must contain zero CSS transform: and zero PNG <img>');
mockElements['tag-print-layout'].value = 'split';
console.log('  ✓ 50×12mm & 50×15mm Compact tag vector geometry verified.');

// Case 4: Hardware Calibration Offset Adjustments
mockElements['tag-print-layout'].value = 'split';
mockElements['tag-cal-top'].value = 1.2;
mockElements['tag-cal-left'].value = 2.0;
mockElements['tag-cal-bottom'].value = 1.0;
mockElements['tag-cal-gap'].value = 14;
const calDoc = window.buildTagPrintDocument(false);
assert(calDoc.includes('padding-top:1.20mm'), 'Missing padding-top:1.20mm');
assert(calDoc.includes('padding-left:2.00mm'), 'Missing padding-left:2.00mm');
assert(calDoc.includes('padding-bottom:1.00mm'), 'Missing padding-bottom:1.00mm');
assert(calDoc.includes('width:14mm'), 'Missing bridge width:14mm');
console.log('  ✓ Hardware margin offsets (Top 1.2mm, Left 2.0mm, Bottom 1.0mm, Gap 14mm) applied with precision.');

// Case 5: Custom Dimension Input & Bidirectional Synchronization
mockElements['tag-custom-width'].value = '65';
window.onTagDimensionInput({ target: mockElements['tag-custom-width'] });
assert.strictEqual(mockElements['tag-print-width'].value, '65');
assert.strictEqual(window.tagConfig.wMm, 65);
assert.strictEqual(window.tagConfig.preset, 'custom');

mockElements['tag-print-height'].value = '15';
window.onTagDimensionInput({ target: mockElements['tag-print-height'] });
assert.strictEqual(mockElements['tag-custom-height'].value, '15');
assert.strictEqual(window.tagConfig.hMm, 15);

// Reset back to 50x15 default
mockElements['tag-custom-width'].value = '50';
mockElements['tag-custom-height'].value = '15';
window.onTagDimensionInput({ target: mockElements['tag-custom-width'] });
assert.strictEqual(window.tagConfig.wMm, 50);
assert.strictEqual(window.tagConfig.hMm, 15);
assert.strictEqual(window.tagConfig.preset, '50-15');
console.log('  ✓ Bidirectional dimension synchronization and auto-preset toggling verified.');

// Case 6: TSC Brand Native TSPL2 Command Generation
assert(typeof window.buildTsplTagCommands === 'function', 'Missing window.buildTsplTagCommands');
mockElements['tag-cal-gap'].value = '0';
mockElements['tag-tspl-dpi'].value = '203';
mockElements['tag-tspl-density'].value = '8';
mockElements['tag-tspl-speed'].value = '2';
mockElements['tag-tspl-shift-x'].value = '-19';
mockElements['tag-tspl-shift-y'].value = '3.5';
const tsplWithTag = window.buildTsplTagCommands('with');
assert(tsplWithTag.includes('SIZE 50.0 mm, 15.0 mm\r\n'), 'TSPL missing SIZE command with CRLF');
assert(tsplWithTag.includes('GAP 2.0 mm, 0 mm\r\n'), 'TSPL missing GAP command');
assert(tsplWithTag.includes('DIRECTION 1,0\r\n'), 'TSPL default must restore DIRECTION 1,0');
assert(tsplWithTag.includes('OFFSET 0 mm\r\n'), 'TSPL must reset OFFSET 0 mm');
assert(tsplWithTag.includes('SHIFT -152,28\r\n'), 'TSPL default calibrated shift (-19mm, +3.5mm) must emit SHIFT -152,28');
assert(tsplWithTag.includes('DENSITY 8\r\n'), 'TSPL must use crisp balanced DENSITY 8 for solid zero-grain QR & non-blobbed text');
assert(tsplWithTag.includes('SPEED 2\r\n'), 'TSPL must use SPEED 2');
assert(tsplWithTag.includes('CLS\r\n'), 'TSPL missing CLS command');
assert(tsplWithTag.includes('TEXT '), 'TSPL missing TEXT command');
// Paint the BAR commands like the printer does, then read the code back
function readPrintedQr(tspl, dpm) {
  const bars = [...tspl.split('PRINT 1,1')[0].matchAll(/BAR (\d+),(\d+),(\d+),(\d+)/g)].map(m => m.slice(1).map(Number));
  assert(bars.length > 50, 'TSPL must draw the QR dot by dot with BAR commands');
  const W = 50 * dpm, H = 15 * dpm, k = 3;
  const px = new Uint8ClampedArray(W * k * H * k * 4).fill(255);
  bars.forEach(([x, y, w, h]) => {
    assert(x >= 0 && y >= 0 && x + w <= W && y + h <= H, 'QR must stay inside the tag');
    for (let j = y * k; j < (y + h) * k; j++) for (let i = x * k; i < (x + w) * k; i++) { const o = (j * W * k + i) * 4; px[o] = px[o + 1] = px[o + 2] = 0; }
  });
  const out = readQr(px, W * k, H * k, { inversionAttempts: 'dontInvert' });
  return { text: out && out.data, x: Math.min(...bars.map(b => b[0])), cell: bars[0][3] };
}
assert(!tsplWithTag.includes('QRCODE'), 'Printer QRCODE command must not be used (defaults to Model 1, unreadable by phones)');
const printedQr = readPrintedQr(tsplWithTag, 8);
assert.strictEqual(printedQr.text, '45GNA3 / ROYCO JEWELLERS / GOLD 22K 916 / MIX ORNAMENTS / GW 11.990 NW 11.990', 'Printed QR must scan back to the full details');
assert(printedQr.cell >= 3, 'QR squares must be at least 3 printer dots (0.375 mm) @ 203 DPI');
const tsplQrX = printedQr.x;
const tsplHuidMatch = tsplWithTag.match(/TEXT (\d+),(\d+),"0",270,(\d+),(\d+),/);
assert(tsplHuidMatch, 'TSPL HUID must be rotated 270 deg vertically before QR code');
assert(parseInt(tsplHuidMatch[3], 10) >= 10, 'TSPL vertical HUID size ONLY must increase (>=10pt vs 8pt left details)');
assert(tsplQrX - parseInt(tsplHuidMatch[1], 10) >= 16, 'TSPL vertical HUID must keep increased spacing (>=2.0mm) before QR code');
assert(tsplWithTag.includes('Gold  Q'), 'TSPL WITH tag mode must include Date  Metal  Q... on same line');
assert(tsplWithTag.includes('PRINT 1,1\r\n'), 'TSPL missing PRINT 1,1 command');

// Negative X shift & positive Y shift calibration check
mockElements['tag-tspl-shift-x'].value = '-20';
mockElements['tag-tspl-shift-y'].value = '3';
const shiftedTspl = window.buildTsplTagCommands('with');
assert(shiftedTspl.includes('SHIFT -160,24\r\n'), 'TSPL shift -20mm/+3mm at 203 DPI must emit SHIFT -160,24');
mockElements['tag-tspl-shift-x'].value = '-19';
mockElements['tag-tspl-shift-y'].value = '3.5';

const tsplWithoutTag = window.buildTsplTagCommands('without');
assert(!tsplWithoutTag.includes('Q1') && !tsplWithoutTag.includes('/Q1/'), 'TSPL WITHOUT tag mode must omit Tag No');
assert.strictEqual(readPrintedQr(tsplWithoutTag, 8).text, printedQr.text, 'WITHOUT tag mode must print the same scannable QR');

mockElements['tag-tspl-dpi'].value = '300';
const cfg300 = window.getTsplPrinterConfig();
assert.strictEqual(cfg300.dpm, 12, '300 DPI must map to 12 dots/mm');
const tspl300 = window.buildTsplTagCommands('with');
const printed300 = readPrintedQr(tspl300, 12);
assert(printed300.text && printed300.text.includes('45GNA3') && printed300.cell >= 4, '300 DPI QR must scan back with squares of at least 4 dots');
mockElements['tag-tspl-dpi'].value = '203';
console.log('  ✓ TSC Brand TSPL2 generation (203/300 DPI, QR read back, enlarged 10pt HUID + spacing) verified.');

// Case 7: QZ Tray Integration (Auto-discover TSC Printer & Print TSPL2 Raw Commands)
window.initTagGenerationView();
// Nothing opens by itself: pick the batch like an employee does
assert.strictEqual(global.activeTagBatch || null, null);
window.selectTagBatch('JOB-2026-2369');
window.handleExcelGridPaste({
  clipboardData: {
    getData: () => 'S No.\tItem Category\tNo Of Unit\tHUID\tTag Id\tWeight of Article(Gms)\n1\tRING\t1\t45GNA3\tQ1\t11.990'
  },
  preventDefault() {}
});
window.saveTagData();

const tsplEccL = window.buildTsplTagCommands('with');
assert(/RING/.test(readPrintedQr(tsplEccL, 8).text), 'Printed QR must hold the details');

// Restore standard Q1 / 11.990 batch row
window.handleExcelGridPaste({
  clipboardData: {
    getData: () => 'S No.\tItem Category\tNo Of Unit\tHUID\tTag Id\tWeight of Article(Gms)\n1\tRING\t1\t45GNA3\tQ1\t11.990'
  },
  preventDefault() {}
});
window.saveTagData();

let lastQzPrintCfg = null;
let lastQzPrintData = null;
let qzFindCalls = 0;
global.qz = {
  security: { setCertificatePromise() {}, setSignaturePromise() {} },
  websocket: { isActive: () => false, connect: async () => {} },
  printers: { find: async () => { qzFindCalls++; return ['Microsoft Print to PDF', 'TSC TE244']; } },
  configs: { create: (p) => ({ printer: p }) },
  print: async (cfg, data) => { lastQzPrintCfg = cfg; lastQzPrintData = data; }
};
(async () => {
  await window.printTagsViaQzTray('with');
  assert.strictEqual(lastQzPrintCfg.printer, 'TSC TE244', 'QZ Tray must auto-select TSC printer');
  assert.strictEqual(lastQzPrintData[0].type, 'raw', 'QZ Tray must send raw TSPL commands');
  assert(lastQzPrintData[0].data.includes('Gold  Q1  22K 916'), 'QZ Print WITH Tag No must include Date  Gold  Q1  22K 916');
  assert((readPrintedQr(lastQzPrintData[0].data, 8).text || '').startsWith('45GNA3 / ROYCO'), 'QZ Print WITH Tag No must send a scannable QR');
  await window.printTagsViaQzTray('without');
  assert(!lastQzPrintData[0].data.includes('Q1  22K 916'), 'QZ Print WITHOUT Tag No must omit Q1');
  assert(lastQzPrintData[0].data.includes('Gold  22K 916'), 'QZ Print WITHOUT Tag No must show Date  Gold  22K 916');
  mockElements['tag-weight-both'].checked = false;
  mockElements['tag-weight-gross-only'].checked = true;
  await window.printTagsViaQzTray('without');
  assert(lastQzPrintData[0].data.includes(',8,"ORN:RING"') && !lastQzPrintData[0].data.includes('NET WEIGHT :'), 'QZ Print WITHOUT Net Weight must keep 8pt Font 0 and omit NET WEIGHT from QR');
  mockElements['tag-weight-both'].checked = true;
  mockElements['tag-weight-gross-only'].checked = false;
  console.log('  ✓ QZ Tray integration (TSC printer discovery & TSPL2 raw printing WITH/WITHOUT Tag No) verified.');

  // Case 8: 1200 DPI Ultra-HD Image, Monochrome 1-Bit Canvas & Direct-Printable Exact-mm Vector PDF Export
  assert(typeof window.exportTagImages1200Dpi === 'function', 'Missing window.exportTagImages1200Dpi');
  assert(typeof window.exportTagPdf1200Dpi === 'function', 'Missing window.exportTagPdf1200Dpi');
  assert(typeof window.renderMonochromeThermalTagDataUrl === 'function', 'Missing window.renderMonochromeThermalTagDataUrl');

  // Verify renderMonochromeThermalTagDataUrl integer cellPx & >=2 module white quiet zone & 400 font weight
  const monoSampleQr = window.buildCompactTagQrData('45GNA3', 'Q1', true, '14-11-2026', 'Gold', '22K 916', '11.990g', 'ROYCO JEWELLERS', 'RING', '11.990g', true);
  const monoMods = window.createTagQrMatrix(monoSampleQr).getModuleCount();
  const mono203Url = window.renderMonochromeThermalTagDataUrl({
    wMm: 50, hMm: 15, dpi: 203, padTopMm: 0.5, padLeftMm: 0.5, padBotMm: 0.5, gapMm: 0,
    incCust: true, incOrnament: true, incQr: true, showNetWt: true, showTagNo: true,
    customerName: 'ROYCO JEWELLERS', dateStr: '14-11-2026', articleVal: 'Gold',
    purityVal: '22K 916', ornamentsType: 'RING', grossVal: '11.990g', netVal: '11.990g',
    huidStr: '45GNA3', tagNoStr: 'Q1', qrPayload: monoSampleQr
  });
  assert.strictEqual(mono203Url, 'data:image/png;base64,MOCK1BIT', 'Monochrome 203 DPI canvas render must succeed');
  const monoOps = createdCanvasCalls[createdCanvasCalls.length - 1]._ops;
  assert(monoOps.fillTexts.length >= 5 && monoOps.fillTexts.every(t => t.font.startsWith('400 ')), 'Monochrome tag canvas must use font-weight 400');
  const quietRect203 = monoOps.fillRects.find(r => r.fillStyle === '#ffffff' && r.w > 0 && r.w === r.h && r.w < monoOps.width);
  assert(quietRect203 && quietRect203.w % (monoMods + 4) === 0, 'Monochrome QR must draw square white quiet-zone box of exact (mods + 2*2) * integer cellPx');
  const expectedCellPx = quietRect203.w / (monoMods + 4);
  assert(expectedCellPx >= 2 && Number.isInteger(expectedCellPx), 'Monochrome 203 DPI QR cellPx must be integer >= 2');

  let pdfSavedName = '';
  let pdfAddedPages = 0;
  let pdfFormat = null;
  global.window.jspdf = {
    jsPDF: function(opts) {
      pdfFormat = opts.format;
      return {
        addPage() { pdfAddedPages++; },
        addImage() {},
        save(name) { pdfSavedName = name; },
        setFont() {},
        setFontSize() {},
        text() {}
      };
    }
  };
  window.exportTagPdf1200Dpi('with');
  assert.deepStrictEqual(pdfFormat, [50, 15], '1200 DPI PDF page size must match exact 50x15 mm tag dimensions');
  assert(pdfSavedName.endsWith('_TAGS_1200DPI.pdf'), '1200 DPI PDF must download with _1200DPI.pdf filename');

  // Verify pure vector PDF path (when jsPDF vector rect/setFillColor/setTextColor primitives are available)
  const pdfRects = [];
  const pdfFonts = [];
  const pdfFontSizes = [];
  global.window.jspdf = {
    jsPDF: function(opts) {
      pdfFormat = opts.format;
      return {
        addPage() { pdfAddedPages++; },
        addImage() {},
        save(name) { pdfSavedName = name; },
        setFillColor(r, g, b) { pdfRects.push({ color: [r, g, b] }); },
        setTextColor() {},
        rect(x, y, w, h, style) { pdfRects.push({ x, y, w, h, style }); },
        setFont(name, weight) { pdfFonts.push([name, weight]); },
        setFontSize(pt) { pdfFontSizes.push(pt); },
        text() {}
      };
    }
  };
  window.exportTagPdf1200Dpi('with');
  assert(pdfFonts.some(([n, w]) => n === 'helvetica' && w === 'normal'), 'Vector PDF must use non-bold helvetica normal font');
  assert(pdfFontSizes.includes(8) && pdfFontSizes.includes(10.56), 'Vector PDF must use 8pt left details and enlarged 10.56pt HUID');
  const qrModuleRects = pdfRects.filter(r => typeof r.h === 'number' && r.h >= 0.24 && r.h <= 0.7 && r.h !== 15);
  assert(qrModuleRects.length > 0, 'Vector PDF QR must snap modules to integer 203 DPI dots (>=0.25mm)');
  const whiteQuietBox = pdfRects.find(r => typeof r.w === 'number' && r.w > 11 && r.w < 16 && r.h === 15);
  assert(whiteQuietBox, 'Vector PDF must render explicit white quiet-zone box around QR');
  console.log('  ✓ 1200 DPI Tag Image, Monochrome 1-bit Canvas & Exact-mm Vector PDF export verified.');

  // Case 9: printCustomTags() Direct QZ Tray vs Iframe Print Routing
  let qzRouteCalls = 0;
  const origPrintTagsViaQzTray = window.printTagsViaQzTray;
  window.printTagsViaQzTray = async function(mode) {
    qzRouteCalls++;
    return origPrintTagsViaQzTray.call(this, mode);
  };

  // 9A: When qz is undefined -> must fall back cleanly to iframe print without hanging
  const savedQz = global.qz;
  delete global.qz;
  let logsBefore = iframePrintLogs.length;
  window.printCustomTags();
  assert.strictEqual(qzRouteCalls, 0, 'printCustomTags must NOT route to QZ Tray when qz is undefined');
  assert.strictEqual(iframePrintLogs.length, logsBefore + 1, 'printCustomTags must fall back to iframe print when qz is undefined');
  assert(iframePrintLogs[logsBefore].writtenHtml.includes('gap:2.2mm') && iframePrintLogs[logsBefore].writtenHtml.includes('font-size:10.56pt'), 'Iframe fallback must render enlarged HUID and 2.2mm gap');

  // 9B: When qz.websocket.isActive() === false (even with TSC TE244 selected) -> must fall back to iframe print
  global.qz = savedQz;
  global.qz.websocket.isActive = () => false;
  mockElements['tag-qz-printer-select'].value = 'TSC TE244';
  mockElements['modal-qz-printer-select'].value = 'TSC TE244';
  logsBefore = iframePrintLogs.length;
  window.confirmTagPrintWithMode('without');
  assert.strictEqual(qzRouteCalls, 0, 'printCustomTags must NOT route to QZ Tray when qz.websocket.isActive() is false');
  assert.strictEqual(iframePrintLogs.length, logsBefore + 1, 'Inactive QZ websocket must fall back cleanly to iframe print');
  assert(!iframePrintLogs[logsBefore].writtenHtml.includes('Q1'), 'Fallback confirmTagPrintWithMode("without") must omit Tag No in iframe HTML');
  mockElements['tag-no-with'].checked = true;
  mockElements['tag-no-without'].checked = false;

  // 9C: When qz.websocket.isActive() === true AND no printer is selected -> must fall back to iframe print
  global.qz.websocket.isActive = () => true;
  window.selectQzPrinter('');
  mockElements['tag-qz-printer-select'].value = '';
  mockElements['modal-qz-printer-select'].value = '';
  logsBefore = iframePrintLogs.length;
  window.printCustomTags();
  assert.strictEqual(qzRouteCalls, 0, 'printCustomTags must NOT route to QZ Tray when no printer is selected');
  assert.strictEqual(iframePrintLogs.length, logsBefore + 1, 'Active QZ without selected printer must fall back to iframe print');

  // 9D: When qz.websocket.isActive() === true AND TSC TE244 is selected -> must route directly to printTagsViaQzTray
  window.selectQzPrinter('TSC TE244');
  mockElements['tag-qz-printer-select'].value = 'TSC TE244';
  mockElements['modal-qz-printer-select'].value = 'TSC TE244';
  logsBefore = iframePrintLogs.length;
  const qzFindBefore = qzFindCalls;
  lastQzPrintCfg = null;
  lastQzPrintData = null;
  await window.printCustomTags('with');
  assert.strictEqual(qzRouteCalls, 1, 'printCustomTags must route to printTagsViaQzTray when qz.websocket.isActive() is true and printer is selected');
  assert.strictEqual(iframePrintLogs.length, logsBefore, 'Direct QZ Tray handoff must NOT create/open iframe browser print');
  assert.strictEqual(qzFindCalls, qzFindBefore, 'Already-active QZ with selected printer must not re-query qz.printers.find()');
  assert.strictEqual(lastQzPrintCfg.printer, 'TSC TE244', 'printCustomTags must print to selected QZ printer');
  assert((readPrintedQr(lastQzPrintData[0].data, 8).text || '').startsWith('45GNA3 / ROYCO'), 'QZ Print WITH Tag No must send a scannable QR');

  // Also test confirmTagPrintWithMode('without') with active QZ
  await window.confirmTagPrintWithMode('without');
  assert.strictEqual(qzRouteCalls, 2, 'confirmTagPrintWithMode("without") must route to printTagsViaQzTray("without") when QZ is active');
  assert(!lastQzPrintData[0].data.includes('Q1  22K 916'), 'Active QZ confirmTagPrintWithMode("without") must omit Q1 in TSPL2 output');
  window.printTagsViaQzTray = origPrintTagsViaQzTray;

  // Let scheduled iframe triggerPrint timers complete cleanly and assert iframe print() ran
  await new Promise(resolve => setTimeout(resolve, 180));
  assert(iframePrintLogs.length === 3 && iframePrintLogs.every(entry => entry.printed === true), 'All iframe fallback prints must trigger contentWindow.print() cleanly');
  console.log('  ✓ printCustomTags() QZ Tray handoff (only when qz.websocket.isActive() && printer selected) and iframe fallback verified.');

  console.log('\n=== ALL JEWELLERY TAG PRINTING & CALIBRATION TESTS PASSED SUCCESSFULLY! ===');
})();
