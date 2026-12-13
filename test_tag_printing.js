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

// Tags are 50 x 15 mm; the old size choice, per-computer TSC box and profiles are gone. The TSC
// settings are kept per tag printer (super admin box on the page) and go with the TSC commands.
assert(!/id="tag-preset-|id="tag-tspl-|tag-printer-profile|id="ps-new-profile"|btn-tspl-|modal-tspl-|id="pp-name"/.test(htmlContent), 'Size presets, per-computer TSC box, profiles and old TSPL buttons are removed');
assert(htmlContent.includes('id="tag-tsc-settings"') && htmlContent.includes('id="tsc-set-density"') && htmlContent.includes('id="tsc-set-shift-x"'), 'TSC settings per tag printer');
console.log('  ✓ Old size choice and per-computer settings removed; TSC settings per tag printer on the page.');

// Inputs
assert(htmlContent.includes('id="tag-custom-width" value="50"'), 'Width custom input default not 50mm');
assert(htmlContent.includes('id="tag-custom-height" value="15"'), 'Height custom input default not 15mm');
assert(htmlContent.includes('id="tag-print-width" value="50"'), 'Width default not 50mm');
assert(htmlContent.includes('id="tag-print-height" value="15"'), 'Height default not 15mm');
assert(htmlContent.includes('id="tag-print-unit"'), 'Missing tag-print-unit select');
assert(htmlContent.includes('id="tag-print-layout"'), 'Missing tag-print-layout select');
console.log('  ✓ Fixed tag size (50mm width x 15mm height) and layout kept for printing.');

// Hardware Calibration
assert(htmlContent.includes('id="tag-cal-top" value="0.5"'), 'Top margin default not 0.5mm');
assert(htmlContent.includes('id="tag-cal-left" value="0.5"'), 'Left margin default not 0.5mm');
assert(htmlContent.includes('id="tag-cal-bottom" value="0.5"'), 'Bottom margin default not 0.5mm');
assert(htmlContent.includes('id="tag-cal-gap" value="0"'), 'Bridge gap default not 0mm');
assert(htmlContent.includes('id="tag-cal-font-scale"'), 'Missing tag-cal-font-scale input');
console.log('  ✓ Fixed little margins (0.5mm), no bridge gap, normal font size kept for printing.');

// Action Buttons (no image/PDF/preview/print buttons at the top; no 1200 DPI exports)
assert(!/id="btn-print-tags"|id="btn-open-tag-tab"|btn-export-tag-|1200dpi|1200 DPI/i.test(htmlContent), 'The top buttons and 1200 DPI exports are removed');
assert(htmlContent.includes('id="btn-print-tags-bottom"'), 'Missing btn-print-tags-bottom');
assert(htmlContent.includes('id="btn-open-tag-tab-bottom"'), 'Missing btn-open-tag-tab-bottom');
assert(htmlContent.includes('id="tag-weight-both"'), 'Missing tag-weight-both radio');
assert(htmlContent.includes('id="tag-weight-gross-only"'), 'Missing tag-weight-gross-only radio');
assert(htmlContent.includes('id="tag-no-with"'), 'Missing tag-no-with radio');
assert(htmlContent.includes('id="tag-no-without"'), 'Missing tag-no-without radio');
// One Print button: it opens the Print window (tag printers of the print stations + this computer)
assert(htmlContent.includes('id="btn-print-tags-bottom" onclick="openTagPrint()"'), 'The Print button opens the Print window');
assert(htmlContent.includes('id="psSendModal"') && htmlContent.includes('id="ps-send-tagno"'), 'The Print window asks with / without tag no.');
assert(!/qz-tray|modal-qz-|btn-qz-print|modal-tag-print-options|btn-send-print-station|tag-ps-panel|billPrintOptionsModal|btn-station-intake-receipt/.test(htmlContent), 'QZ Tray and the separate print-station buttons are gone');
assert(htmlContent.includes('src="js/jspdf.umd.min.js"'), 'Missing js/jspdf.umd.min.js script tag');
console.log('  ✓ One Print button (Print window), Weight Display Mode and Tag No Display Mode verified.');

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
  'tag-employee-id': { value: '', type: 'password' },
  'tag-employee-name': { value: '' },
  'tag-employee-name-hint': { textContent: '', className: '' },
  'tag-employee-status-icon': { textContent: '', className: '' },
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
  querySelector() {
    return null;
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

// Case 6: the QR drawn on the tag scans back (read from the tag page that is printed)
function readPrintedQr(html) {
  const m = String(html).match(/<svg version="1\.1"[^>]*viewBox="0 0 (\d+) \1"[^>]*>([\s\S]*?)<\/svg>/);
  assert(m, 'The tag must carry its QR picture');
  const n = Number(m[1]), q = 4, k = 6, W = (n + 2 * q) * k;
  const px = new Uint8ClampedArray(W * W * 4).fill(255);
  for (const r of m[2].matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)" fill="#000000"\/>/g)) {
    const [x, y, w, h] = r.slice(1).map(Number);
    for (let j = (y + q) * k; j < (y + h + q) * k; j++) for (let i = (x + q) * k; i < (x + w + q) * k; i++) { const o = (j * W + i) * 4; px[o] = px[o + 1] = px[o + 2] = 0; }
  }
  const out = readQr(px, W, W, { inversionAttempts: 'dontInvert' });
  return out && out.data;
}
const docWithTag = window.buildTagPrintDocument(false);
assert.strictEqual(readPrintedQr(docWithTag), '45GNA3 / ROYCO JEWELLERS CHINSURAH / GOLD 22K 916 / MIX ORNAMENTS / GW 11.990 NW 11.990', 'Printed QR must scan back to the full details');
assert(/size:\s*50mm 15mm/.test(docWithTag), 'Tags are 50 x 15 mm');
assert(typeof window.buildTsplTagCommands === 'function' && window.buildTsplTagCommands('with').includes('SIZE 50.0 mm, 15.0 mm'), 'TSC commands are made for 50 x 15 mm tags');
// Large batches are split so each print-station job stays small enough
assert.deepStrictEqual(window.splitTagImages(['aaaa', 'bbbb', 'cccc'], 9).map(p => p.length), [1, 1, 1]);
assert.deepStrictEqual(window.splitTagImages(['aa', 'bb', 'cc'], 9).map(p => p.length), [2, 1]);
console.log('  ✓ Tag QR scans back; tags are 50 x 15 mm; big batches split for print stations.');

// Saving tags needs the employee's ID (this test copy has no employee list: it checks at once)
function saveTagsAs(employeeId) {
  mockElements['tag-employee-id'].value = employeeId;
  window.lookupStageEmployee('tag');
  window.saveTagData();
}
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
saveTagsAs('EMP01');

// Saved: the batch closes and leaves the queue (it goes on to Bill generation)
const savedOnce = window.state.intakeBatches.find(b => b.jobDocket === 'JOB-2026-2369');
assert.strictEqual(savedOnce.tagStatus, 'DONE');
assert(!/RING/.test(window.buildTagPrintDocument(false)), 'After saving, the batch is closed');
mockElements['tag-batch-queue-container'] = { innerHTML: '' };
mockElements['tag-queue-search'] = { value: '' };
window.renderTagStatusQueue();
assert(!mockElements['tag-batch-queue-container'].innerHTML.includes('JOB-2026-2369'), 'A saved batch is not in the queue');
mockElements['tag-queue-search'].value = 'JOB-2026-2369';
window.renderTagStatusQueue();
assert(/JOB-2026-2369[\s\S]*SAVED/.test(mockElements['tag-batch-queue-container'].innerHTML), 'A search still finds it, to print again');
mockElements['tag-queue-search'].value = '';
window.renderTagStatusQueue();
// Opened again: its tags can be printed, not changed
window.selectTagBatch('JOB-2026-2369');
assert(/RING/.test(readPrintedQr(window.buildTagPrintDocument(false)) || ''), 'Printed QR must hold the details');
const savedRows = JSON.stringify(savedOnce.tagData);
mockElements['tag-employee-id'].value = 'EMP01'; window.lookupStageEmployee('tag');
window.saveTagData();
assert.strictEqual(JSON.stringify(savedOnce.tagData), savedRows, 'Saved tags are not saved again');
console.log('  ✓ After saving, the batch leaves the queue; a search finds it to print again (not to change).');
// The next checks use the same batch as if it were still waiting for tags
function reopenPending() { savedOnce.tagStatus = 'PENDING'; window.selectTagBatch('JOB-2026-2369'); }
reopenPending();

// Saving arranges the rows by Tag ID, smallest first (Q2 before Q10; no Tag ID last)
window.handleExcelGridPaste({
  clipboardData: {
    getData: () => 'S No.\tItem Category\tNo Of Unit\tHUID\tTag Id\tWeight of Article(Gms)\n1\tRING\t1\tAAA001\tQ10\t1.000\n2\tCHAIN\t1\tAAA002\t\t2.000\n3\tBANGLE\t1\tAAA003\tQ2\t3.000\n4\tEARRING\t1\tAAA004\tQ1\t4.000'
  },
  preventDefault() {}
});
saveTagsAs('EMP01');
assert.strictEqual(mockElements['tag-employee-id'].value, '', 'The Employee ID box empties after saving');
const beforeNoId = JSON.stringify(window.state.intakeBatches.find(b => b.jobDocket === 'JOB-2026-2369').tagData);
reopenPending();
window.saveTagData();
assert.strictEqual(JSON.stringify(window.state.intakeBatches.find(b => b.jobDocket === 'JOB-2026-2369').tagData), beforeNoId, 'Tags are not saved without an Employee ID');
console.log('  ✓ Saving tags needs the Employee ID; the box empties after each save.');
const sortedBatch = window.state.intakeBatches.find(b => b.jobDocket === 'JOB-2026-2369');
assert.deepStrictEqual(sortedBatch.tagData.map(r => r.tagNo), ['Q1', 'Q2', 'Q10', ''], 'Saved tags must be in Tag ID order');
assert.deepStrictEqual(sortedBatch.tagData.map(r => r.huid), ['AAA004', 'AAA003', 'AAA001', 'AAA002'], 'Each row keeps its own details');
assert.deepStrictEqual(sortedBatch.tagData.map(r => r.slNo), [1, 2, 3, 4], 'S No. is renumbered 1, 2, 3… after arranging');
console.log('  ✓ Saving arranges the tags by Tag ID, smallest first.');

// Restore standard Q1 / 11.990 batch row
reopenPending();
window.handleExcelGridPaste({
  clipboardData: {
    getData: () => 'S No.\tItem Category\tNo Of Unit\tHUID\tTag Id\tWeight of Article(Gms)\n1\tRING\t1\t45GNA3\tQ1\t11.990'
  },
  preventDefault() {}
});
saveTagsAs('EMP01');
window.selectTagBatch('JOB-2026-2369'); // opened again to print its tags

// The picture maker needs a real browser; here it hands back the tag page it would draw
const realRenderer = window.renderTagLabelImages;
const renderedModes = [];
window.renderTagLabelImages = async (mode) => {
  renderedModes.push(mode);
  const w = mockElements['tag-no-with'], wo = mockElements['tag-no-without'];
  const before = [w.checked, wo.checked];
  w.checked = mode !== 'without'; wo.checked = mode === 'without';
  try { return [window.buildTagPrintDocument(false)]; } finally { w.checked = before[0]; wo.checked = before[1]; }
};
// The Print window's parts on the page
const cls = () => { const set = new Set(['hidden']); return { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c), toggle: (c, on) => (on === undefined ? (set.has(c) ? set.delete(c) : set.add(c)) : (on ? set.add(c) : set.delete(c))) }; };
['psSendModal', 'ps-send-tagno', 'ps-send-letterhead'].forEach(id => { mockElements[id] = { classList: cls() }; });
['ps-send-what', 'ps-send-printers-title', 'ps-send-status'].forEach(id => { mockElements[id] = { textContent: '', className: '' }; });
['ps-send-queue', 'ps-send-list'].forEach(id => { mockElements[id] = { innerHTML: '', querySelectorAll: () => [], querySelector: () => null }; });
mockElements['ps-send-tagno-with'] = { checked: true };
mockElements['ps-send-tagno-without'] = { checked: false };
mockElements['btn-ps-send'] = { disabled: false, focus() {} };
const sentJobs = [];
window.LabSupabase = {
  listPrintStations: async (kind) => ({ success: true, stations: kind === 'TAGS' ? [{ id: 'p-tsc', stationName: 'PC 1', label: 'TSC left', online: true, waiting: 2, printing: 1, tsplSettings: { density: 11, shiftX: -20, shiftY: 3 } }] : [] }),
  sendToPrintStation: async (job, kind) => { sentJobs.push({ job, kind }); return { success: true, job: { id: 'job-' + sentJobs.length }, station: { online: true } }; },
  printJobStatus: async () => ({ success: true, job: { status: 'PRINTED' } }),
  printQueue: async () => ({ success: true, live: [], done: [] })
};
(async () => {
  assert.strictEqual(typeof realRenderer, 'function', 'The tag picture maker is there');
  assert(typeof window.printTagsViaQzTray === 'undefined' && typeof window.connectQzTray === 'undefined', 'QZ Tray printing is removed');

  // Print opens the Print window for tag printers, asking with / without tag no.
  await window.openTagPrint();
  assert(!mockElements.psSendModal.classList.contains('hidden'), 'Print opens the Print window');
  assert(!mockElements['ps-send-tagno'].classList.contains('hidden'), 'Tags: it asks with / without tag no.');
  assert(mockElements['ps-send-letterhead'].classList.contains('hidden'), 'Tags: no bill header question');
  assert(/tag printers/.test(mockElements['ps-send-printers-title'].textContent), 'Only tag printers are listed');
  assert(/TSC left/.test(mockElements['ps-send-list'].innerHTML) && /3 in queue/.test(mockElements['ps-send-list'].innerHTML), 'Each printer shows how many jobs are in its queue');
  assert(!/This computer/.test(mockElements['ps-send-list'].innerHTML), 'Tags print only through the print station (QZ Tray there)');
  window.closePrintStationPicker();

  // Sending to a station printer: TSC commands with that TSC's own settings, with or without tag no.
  const tscSettings = { density: 11, shiftX: -20, shiftY: 3 };
  await window.sendTagImagesToPrinter({ id: 'p-tsc', name: 'PC 1 · TSC left', online: true, tsplSettings: tscSettings }, { tagNoMode: 'without' }, () => {});
  const tagJob = sentJobs.pop();
  assert.strictEqual(tagJob.kind, 'TAGS');
  assert.strictEqual(tagJob.job.printerId, 'p-tsc');
  const tspl = tagJob.job.document.tspl;
  assert(typeof tspl === 'string' && tspl.includes('SIZE 50.0 mm, 15.0 mm\r\n') && tspl.includes('PRINT 1,1'), 'TSC commands are sent');
  assert(tspl.includes('DENSITY 11\r\n') && tspl.includes('SHIFT -160,24\r\n'), 'The chosen TSC\'s own darkness and shift are used');
  assert(!tspl.includes('Q1'), 'WITHOUT tag no. leaves Q1 off');
  await window.sendTagImagesToPrinter({ id: 'p-tsc', name: 'PC 1 · TSC left', online: true, tsplSettings: null }, { tagNoMode: 'with' }, () => {});
  const withTspl = sentJobs.pop().job.document.tspl;
  assert(withTspl.includes('Q1') && withTspl.includes('DENSITY 8\r\n') && withTspl.includes('SHIFT -152,28\r\n'), 'WITH tag no.; a TSC without saved settings uses the standard ones');
  // The QR is drawn dot by dot (BAR): paint it like the printer does and read it back
  const bars = [...withTspl.split('PRINT 1,1')[0].matchAll(/BAR (\d+),(\d+),(\d+),(\d+)/g)].map(m => m.slice(1).map(Number));
  assert(bars.length > 50, 'The QR is drawn with BAR commands');
  const W = 50 * 8, H = 15 * 8, k = 3;
  const px = new Uint8ClampedArray(W * k * H * k * 4).fill(255);
  bars.forEach(([x, y, w, h]) => { for (let j = y * k; j < (y + h) * k; j++) for (let i = x * k; i < (x + w) * k; i++) { const o = (j * W * k + i) * 4; px[o] = px[o + 1] = px[o + 2] = 0; } });
  const scanned = readQr(px, W * k, H * k, { inversionAttempts: 'dontInvert' });
  assert(scanned && scanned.data.startsWith('45GNA3 / ROYCO'), 'The printed QR scans back to the details');
  assert(!withTspl.includes('QRCODE'), 'The printer\'s own QRCODE command (Model 1) is not used');
  // 300 DPI TSC: 12 dots per mm
  assert.strictEqual(window.getTsplPrinterConfig({ dpi: 300 }).dpm, 12);
  console.log('  ✓ Print window: only print-station tag printers; tags sent as TSC commands with each TSC\'s own settings, QR scans.');

  // Case 8: the 1200 DPI image and PDF exports are gone
  assert(typeof window.exportTagImages1200Dpi === 'undefined' && typeof window.exportTagPdf1200Dpi === 'undefined', '1200 DPI exports are removed');

  // Case 9: "This computer" prints through the browser print window
  let logsBefore = iframePrintLogs.length;
  window.printCustomTags();
  assert.strictEqual(iframePrintLogs.length, logsBefore + 1, 'printCustomTags opens the print window');
  assert(iframePrintLogs[logsBefore].writtenHtml.includes('gap:2.2mm') && iframePrintLogs[logsBefore].writtenHtml.includes('font-size:10.56pt'), 'Print window renders enlarged HUID and 2.2mm gap');
  logsBefore = iframePrintLogs.length;
  window.confirmTagPrintWithMode('without');
  assert.strictEqual(iframePrintLogs.length, logsBefore + 1);
  assert(!iframePrintLogs[logsBefore].writtenHtml.includes('Q1'), 'This computer, WITHOUT tag no.: no Q1');
  mockElements['tag-no-with'].checked = true;
  mockElements['tag-no-without'].checked = false;
  await new Promise(resolve => setTimeout(resolve, 180));
  assert(iframePrintLogs.length === 2 && iframePrintLogs.every(entry => entry.printed === true), 'The print window opens cleanly');
  console.log('  ✓ This computer: tags print through the browser print window.');

  console.log('\n=== ALL JEWELLERY TAG PRINTING & CALIBRATION TESTS PASSED SUCCESSFULLY! ===');
})().catch((e) => { console.error(e); process.exit(1); });
