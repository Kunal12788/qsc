const fs = require('fs');
const path = require('path');
const assert = require('assert');
const vm = require('vm');

const rootDir = __dirname;
const appJs = fs.readFileSync(path.join(rootDir, 'js', 'app.js'), 'utf8');

console.log('=== RUNNING ASSAY CENTER RECEIVE FORM & CONFIRMATION TEST SUITE ===');

// Minimal DOM mock supporting querySelectorAll on #assay-recv-article-rows
const domElements = {};
function makeEl(id) {
  const el = {
    id,
    value: '',
    textContent: '',
    innerHTML: '',
    disabled: false,
    children: [],
    options: [],
    style: {},
    _classes: new Set(),
    classList: {
      add: (...cls) => cls.forEach(c => el._classes.add(c)),
      remove: (...cls) => cls.forEach(c => el._classes.delete(c)),
      contains: (c) => el._classes.has(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (el._classes.has(c)) el._classes.delete(c);
          else el._classes.add(c);
        } else if (force) el._classes.add(c);
        else el._classes.delete(c);
      }
    },
    appendChild: (child) => { el.children.push(child); },
    remove: () => {},
    querySelectorAll: (sel) => {
      if (id === 'assay-recv-article-rows' && sel === '.assay-recv-article-row') {
        return el.children;
      }
      return [];
    }
  };
  return el;
}

function getOrCreateEl(id) {
  if (!domElements[id]) domElements[id] = makeEl(id);
  return domElements[id];
}

// Pre-seed confirmation page as hidden
getOrCreateEl('assay-recv-confirmation-page').classList.add('hidden');

// Custom innerHTML setter for #assay-recv-article-rows to reset children when cleared
const artRowsEl = getOrCreateEl('assay-recv-article-rows');
let _artInner = '';
Object.defineProperty(artRowsEl, 'innerHTML', {
  get: () => _artInner,
  set: (v) => {
    _artInner = v;
    if (v === '') artRowsEl.children = [];
  }
});

// Override appendChild on artRowsEl to parse row values into mock querySelector
artRowsEl.appendChild = (rowObj) => {
  const html = rowObj.innerHTML || '';
  const typeMatch = html.match(/value="([^"]*)"[\s\S]*?assay-recv-art-type/);
  const pcsMatch = html.match(/value="(\d+)"[\s\S]*?assay-recv-art-pieces/);
  const typeInput = { value: typeMatch ? typeMatch[1] : '' };
  const pcsInput = { value: pcsMatch ? pcsMatch[1] : '' };
  const rowMock = {
    _typeInput: typeInput,
    _pcsInput: pcsInput,
    querySelector: (s) => {
      if (s === '.assay-recv-art-type') return typeInput;
      if (s === '.assay-recv-art-pieces') return pcsInput;
      return null;
    },
    remove: () => {
      artRowsEl.children = artRowsEl.children.filter(c => c !== rowMock);
    }
  };
  artRowsEl.children.push(rowMock);
};

global.window = global;
global.window.addEventListener = () => {};
global.location = { hash: '#/assay_center_receive', href: 'http://localhost/' };
const lsStore = {};
global.localStorage = {
  getItem: (k) => (k in lsStore ? lsStore[k] : null),
  setItem: (k, v) => { lsStore[k] = String(v); },
  removeItem: (k) => { delete lsStore[k]; }
};
global.navigator = { mediaDevices: null };
global.performance = { now: () => Date.now() };
global.requestAnimationFrame = () => 1;
global.cancelAnimationFrame = () => {};
global.AudioContext = undefined;
global.document = {
  getElementById: (id) => getOrCreateEl(id),
  querySelectorAll: () => [],
  querySelector: () => null,
  createElement: (tag) => ({
    tagName: tag.toUpperCase(),
    className: '',
    innerHTML: '',
    style: {},
    classList: { add: () => {}, remove: () => {}, contains: () => false, toggle: () => {} },
    width: 0,
    height: 0,
    getContext: () => ({ drawImage: () => {}, fillRect: () => {}, fillText: () => {}, beginPath: () => {}, arc: () => {}, stroke: () => {}, fill: () => {} }),
    toDataURL: () => 'data:image/jpeg;base64,MOCK',
    appendChild: () => {},
    remove: () => {}
  }),
  body: { style: {} },
  addEventListener: () => {}
};

vm.runInThisContext(appJs);

// Seed test fixture batch for date-filter tests (app.js starts clean without demo data)
state.intakeBatches.push({
  jobDocket: 'JOB-2026-2369',
  receiptNo: 'REC-11981',
  customer: 'ROYCO JEWELLERS (CHINSURAH)',
  bis: '5439472',
  reqNo: '119813505',
  metal: 'Gold',
  articleType: 'Chain',
  pcs: 6,
  purity: '22K 916',
  rate: 75.00,
  netWt: 89.170,
  grossWt: 89.930,
  date: '2026-11-14',
  assayRecvDate: '2026-11-14',
  assayRecvTimestamp: '2026-11-14T11:30:00.000Z',
  time: '11:30 AM',
  status: 'Marked & Ready'
});

// Initialize view
window.initAssayCenterReceiveView();

// 1. Bottom History & Date / From-Till Date Range Filter Test
const initialTotal = state.intakeBatches.length;
assert.strictEqual(getOrCreateEl('assay-recv-stat-total').textContent, `${initialTotal} ${initialTotal === 1 ? 'BATCH' : 'BATCHES'}`, 'FAIL: Initial total batches mismatch');

window.handleAssayRecvDateFilter('2026-11-14');
assert.strictEqual(getOrCreateEl('assay-recv-stat-total').textContent, '1 BATCH', 'FAIL: Date filter 2026-11-14 should match 1 batch');
assert.strictEqual(getOrCreateEl('assay-recv-history-list').innerHTML.includes('ROYCO JEWELLERS'), true, 'FAIL: History list should show ROYCO JEWELLERS');

window.handleAssayRecvDateFilter('2020-01-01');
assert.strictEqual(getOrCreateEl('assay-recv-stat-total').textContent, '0 BATCHES', 'FAIL: Empty date should show 0 BATCHES');

// Test From - Till Date range filter
window.setAssayRecvHistoryMode('range');
getOrCreateEl('assay-recv-hist-from-date').value = '2026-11-10';
getOrCreateEl('assay-recv-hist-to-date').value = '2026-11-15';
window.handleAssayRecvHistoryFilter();
assert.strictEqual(getOrCreateEl('assay-recv-stat-total').textContent.includes('BATCH'), true, 'FAIL: Range filter should update total batches');

window.setAssayRecvHistoryMode('single');
window.clearAssayRecvDateFilter();
assert.strictEqual(getOrCreateEl('assay-recv-stat-total').textContent, `${initialTotal} ${initialTotal === 1 ? 'BATCH' : 'BATCHES'}`, 'FAIL: Clearing date filter should restore total');
console.log('  ✓ Bottom History, Single Date & From-Till Date Range filter verified.');

// 2. Empty Default Article Row & Infinite Article Types Tally
const initialArtRows = artRowsEl.children;
assert.strictEqual(initialArtRows.length, 1, 'FAIL: Should start with 1 empty article row');
assert.strictEqual(initialArtRows[0].querySelector('.assay-recv-art-type').value, '', 'FAIL: Default article type must be empty (not Ring)');
assert.strictEqual(initialArtRows[0].querySelector('.assay-recv-art-pieces').value, '', 'FAIL: Default article pieces must be empty');

// Fill first row as Ring = 1, then add Chain = 1, Bangle = 1
initialArtRows[0].querySelector('.assay-recv-art-type').value = 'Ring';
initialArtRows[0].querySelector('.assay-recv-art-pieces').value = '1';
getOrCreateEl('assay-recv-form-total-pieces').value = '3';
window.handleAssayRecvTotalPiecesChange('3');
window.addAssayRecvArticleRow('Chain', 1);
window.addAssayRecvArticleRow('Bangle', 1);
assert.strictEqual(window.getAssayRecvArticleRowsData().length, 3, 'FAIL: Should have 3 article type rows');
assert.strictEqual(getOrCreateEl('assay-recv-article-tally-val').textContent, '3 / 3 PCS', 'FAIL: Tally should be 3 / 3 PCS');
console.log('  ✓ Empty default article row, dynamic repeatable article rows & live tally verified.');

// 3. Camera Selection Gate & 3s Auto-Capture Default ON (<= Total Pieces, NO fake AI images)
assert.strictEqual(getOrCreateEl('assay-recv-autocapture-btn').disabled, true, 'FAIL: 3s Auto-capture button must be disabled before selecting & starting camera');

// Attempt capture before selecting camera -> MUST be blocked (no synthetic/AI image!)
window.captureAssayCenterPiecePhoto('MANUAL');
assert.strictEqual(window.getAssayRecvDraftPhotos().length, 0, 'FAIL: Must NOT generate fake/AI images when camera is not selected/active');

// Simulate user selecting a camera and starting live stream
global.navigator.mediaDevices = {
  getUserMedia: async () => ({ getTracks: () => [{ stop: () => {} }] })
};
const camVideoEl = getOrCreateEl('assay-recv-cam-video');
camVideoEl.readyState = 4;
camVideoEl.videoWidth = 640;
camVideoEl.videoHeight = 480;
camVideoEl.play = async () => {};
getOrCreateEl('assay-recv-camera-select').value = 'usb-cam-1';
window.switchAssayCenterCameraDevice('usb-cam-1');

// Wait a tick for async startAssayCenterCamera promise
setImmediate(async () => {
  // Camera is live, but the form is empty: photos must stay locked until every detail is filled in.
  assert.strictEqual(getOrCreateEl('assay-recv-snap-btn').disabled, true, 'FAIL: Snap must stay locked until the form is complete');
  assert.strictEqual(getOrCreateEl('assay-recv-autocapture-btn').disabled, true, 'FAIL: 3s AUTO must stay locked until the form is complete');
  assert.notStrictEqual(getOrCreateEl('assay-recv-autocapture-label').textContent, '3s AUTO: ON', 'FAIL: 3s Auto-capture must stay OFF until the user presses it (no photos taken on their own)');
  window.snapAssayCenterPhoto();
  window.captureAssayCenterPiecePhoto('AUTO (3s)');
  assert.strictEqual(window.getAssayRecvDraftPhotos().length, 0, 'FAIL: No photo may be taken before the form is complete');
  assert.strictEqual(window.getAssayRecvFormProblem().field, 'assay-recv-form-employee-id', 'FAIL: Employee ID is the first thing to fill in');

  // Employee ID: hidden field, the name is looked up (no employee list in this test -> offline copy)
  getOrCreateEl('assay-recv-form-employee-id').value = 'emp07';
  const empStatus = await window.lookupAssayRecvEmployee();
  assert.strictEqual(empStatus, 'local', 'FAIL: Without an employee list the ID is accepted as not checked');
  assert.strictEqual(getOrCreateEl('assay-recv-form-employee-name').value, 'Not checked (offline copy)');

  // Fill in every other detail (3 pieces: Ring 1 + Chain 1 + Bangle 1)
  getOrCreateEl('assay-recv-form-date').value = '2026-11-25';
  getOrCreateEl('assay-recv-form-customer').value = 'TEST GOLD PALACE';
  getOrCreateEl('assay-recv-form-metal').value = 'Silver';
  getOrCreateEl('assay-recv-form-purity').value = '';
  // A normal employee can only pick a saved customer; an admin may add a new one here
  assert.strictEqual(window.getAssayRecvFormProblem().field, 'assay-recv-form-customer', 'FAIL: A normal employee cannot add a new customer');
  window.LabSupabase = { isEmployeeAdmin: () => true, isEmployeeSuperAdmin: () => false };
  assert.strictEqual(window.getAssayRecvFormProblem().field, 'assay-recv-form-purity', 'FAIL: Missing purity must block photos');
  getOrCreateEl('assay-recv-form-purity').value = '92.5 Silver';
  getOrCreateEl('assay-recv-form-weight').value = '48.500';
  assert.strictEqual(window.getAssayRecvFormProblem(), null, 'FAIL: Complete form must allow photos');
  window.updateAssayCenterReceiveProgress();
  assert.strictEqual(getOrCreateEl('assay-recv-snap-btn').disabled, false, 'FAIL: Snap photo button must enable once the form is complete and the camera is live');
  assert.strictEqual(getOrCreateEl('assay-recv-autocapture-btn').disabled, false, 'FAIL: 3s AUTO must enable once the form is complete and the camera is live');

  // Manual snap + auto photos: no limit, the number of photos does not depend on Total Pieces (3)
  window.snapAssayCenterPhoto();
  window.captureAssayCenterPiecePhoto('AUTO (3s)');
  window.captureAssayCenterPiecePhoto('AUTO (3s)');
  window.captureAssayCenterPiecePhoto('AUTO (3s)');
  assert.strictEqual(window.getAssayRecvDraftPhotos().length, 4, 'FAIL: Must allow more photos than Total Pieces (no limit)');
  assert.strictEqual(getOrCreateEl('assay-recv-progress-count').textContent, '4 photos');
  assert.strictEqual(getOrCreateEl('assay-recv-thumb-info').textContent, '#4', 'FAIL: Latest card must show the newest photo');

  // Delete the newest photo: the "Latest" card must move to the photo that is left, not keep the deleted one
  window.deleteAssayRecvDraftPhoto(3);
  assert.strictEqual(window.getAssayRecvDraftPhotos().length, 3, 'FAIL: Should have 3 photos after delete');
  assert.strictEqual(getOrCreateEl('assay-recv-thumb-info').textContent, '#3', 'FAIL: Deleted photo must not stay on the Latest card');
  assert.deepStrictEqual(window.getAssayRecvDraftPhotos().map(p => p.pieceIndex), [1, 2, 3]);

  // Lowering Total Pieces must NOT remove photos, but it does lock photos until the articles add up again
  getOrCreateEl('assay-recv-form-total-pieces').value = '2';
  window.handleAssayRecvTotalPiecesChange('2');
  assert.strictEqual(window.getAssayRecvDraftPhotos().length, 3, 'FAIL: Changing total pieces must not remove photos');
  assert.ok(/add up to 3/.test(window.getAssayRecvFormProblem().msg), 'FAIL: Article sum mismatch must block photos');
  window.captureAssayCenterPiecePhoto('AUTO (3s)');
  assert.strictEqual(window.getAssayRecvDraftPhotos().length, 3, 'FAIL: No photo while a detail is wrong');
  window.stopAssayCenterCameraStream();
  console.log('  ✓ Photos locked until every detail (employee included) is filled in, no photo limit, delete keeps the Latest card right.');

// 4. Validation & Confirmation Page
// Mismatched article sum (3 vs 2) should block confirmation page
getOrCreateEl('assay-recv-form-date').value = '2026-11-25';
getOrCreateEl('assay-recv-form-customer').value = 'TEST GOLD PALACE';
getOrCreateEl('assay-recv-form-hour').value = '11';
getOrCreateEl('assay-recv-form-minute').value = '30';
getOrCreateEl('assay-recv-form-ampm').value = 'AM';
getOrCreateEl('assay-recv-form-metal').value = 'Silver';
getOrCreateEl('assay-recv-form-purity').value = '92.5 Silver';
getOrCreateEl('assay-recv-form-weight').value = '48.500';

window.openAssayRecvConfirmationPage();
assert.strictEqual(getOrCreateEl('assay-recv-confirmation-page').classList.contains('hidden'), true, 'FAIL: Mismatched article sum must block confirmation page');

// Fix article rows to sum = 2 by removing last row
const rows = artRowsEl.children;
rows[2].remove();
window.updateAssayRecvArticleTally();
assert.strictEqual(getOrCreateEl('assay-recv-article-tally-val').textContent, '2 / 2 PCS');

// Now open confirmation page
window.openAssayRecvConfirmationPage();
assert.strictEqual(getOrCreateEl('assay-recv-confirmation-page').classList.contains('hidden'), false, 'FAIL: Confirmation page must open when valid');
assert.strictEqual(getOrCreateEl('assay-recv-confirm-customer').textContent, 'TEST GOLD PALACE');
assert.strictEqual(getOrCreateEl('assay-recv-confirm-time').textContent, '11:30 AM');
assert.strictEqual(getOrCreateEl('assay-recv-confirm-pieces').textContent, '2 PCS');
assert.strictEqual(getOrCreateEl('assay-recv-confirm-metal').textContent, 'Silver');
assert.strictEqual(getOrCreateEl('assay-recv-confirm-purity').textContent, '92.5 Silver');
assert.strictEqual(getOrCreateEl('assay-recv-confirm-weight').textContent, '48.500 g');
assert.strictEqual(getOrCreateEl('assay-recv-confirm-photo-count').textContent, '3');
assert.strictEqual(getOrCreateEl('assay-recv-confirm-employee').textContent, '••••07', 'FAIL: Employee ID must stay hidden on the review page');
assert.strictEqual(getOrCreateEl('assay-recv-confirm-receive-no').textContent, 'Given when you save', 'FAIL: No number may be promised before saving (someone else could get it)');
assert.strictEqual(getOrCreateEl('assay-recv-form-receive-no').value, 'Given when you save', 'FAIL: The form must not guess a receive number');

assert.strictEqual(getOrCreateEl('btn-assay-recv-confirm-print').disabled, true, 'FAIL: Print must stay locked before confirming');

// Edit / Back preserves data
window.closeAssayRecvConfirmationPage();
assert.strictEqual(getOrCreateEl('assay-recv-confirmation-page').classList.contains('hidden'), true);
assert.strictEqual(getOrCreateEl('assay-recv-form-customer').value, 'TEST GOLD PALACE');
assert.strictEqual(window.getAssayRecvDraftPhotos().length, 3);

// Re-open and Confirm & Submit
window.openAssayRecvConfirmationPage();

// The cloud gives the number. No answer -> nothing is saved and everything stays on the form.
const numberRequests = [];
const sentIntakes = [];
let cloudAnswers = false;
window.LabSupabase = {
  isEmployeeAdmin: () => true,
  isEmployeeSuperAdmin: () => false,
  state: { projectStatus: { main: true, assayReceive: true } },
  assignIntakeNumbers: async (workflowId) => {
    numberRequests.push(workflowId);
    return cloudAnswers
      ? { success: true, receiveNo: 'ASSAY-57', jobDocket: 'JOB-2026-2427' }
      : { success: false, offline: true, error: 'Failed to fetch' };
  },
  generateIdempotencyKey: (p) => p + '-key-' + Math.random(),
  // Photos go up one at a time, then the intake itself
  postStage: async (endpoint, payload) => {
    if (payload.action === 'UPLOAD_IMAGES') return { success: true, path: 'w/' + payload.fileName };
    sentIntakes.push(payload);
    return { success: true, workflowId: payload.workflowId };
  }
};
const failedSave = window.confirmAndSubmitAssayRecvIntake();
assert.strictEqual(getOrCreateEl('btn-assay-recv-confirm-submit').disabled, true, 'FAIL: The save button must lock while the number is on its way');
assert.strictEqual(window.confirmAndSubmitAssayRecvIntake(), null, 'FAIL: A second click while saving must do nothing');
window.closeAssayRecvConfirmationPage();
assert.strictEqual(getOrCreateEl('assay-recv-confirmation-page').classList.contains('hidden'), false, 'FAIL: The page must stay open while saving');
assert.strictEqual(await failedSave, null, 'FAIL: Without a number from the cloud nothing may be saved');
assert.strictEqual(state.intakeBatches.length, initialTotal, 'FAIL: A failed save must not add an intake');
assert.strictEqual(window.getAssayRecvDraftPhotos().length, 3, 'FAIL: A failed save must keep the photos');
assert.strictEqual(getOrCreateEl('assay-recv-form-customer').value, 'TEST GOLD PALACE', 'FAIL: A failed save must keep the details');
assert.strictEqual(getOrCreateEl('btn-assay-recv-confirm-submit').disabled, false, 'FAIL: Saving again must be possible');
assert.strictEqual(getOrCreateEl('btn-assay-recv-confirm-print').disabled, true, 'FAIL: No receipt without a saved intake');

cloudAnswers = true;
const created = await window.confirmAndSubmitAssayRecvIntake();
assert.strictEqual(numberRequests.length, 2);
assert.strictEqual(numberRequests[0], numberRequests[1], 'FAIL: Trying again must ask for the same intake, so no number is used up');
assert.ok(created, 'FAIL: confirmAndSubmitAssayRecvIntake must return created batch');
assert.strictEqual(state.intakeBatches.length, initialTotal + 1, 'FAIL: Batch count must increase by 1');
assert.strictEqual(created.customer, 'TEST GOLD PALACE');
assert.strictEqual(created.pcs, 2);
assert.strictEqual(created.visualCustody.filter(p => p.stageA && p.stageA.captured).length, 2);
assert.strictEqual(created.intakePhotos.length, 3, 'FAIL: Every photo taken must be saved with the batch');
assert.strictEqual(created.receiveNo, 'ASSAY-57', 'FAIL: The intake must use the number from the cloud');
assert.strictEqual(created.jobDocket, 'JOB-2026-2427', 'FAIL: The intake must use the job number from the cloud');
assert.strictEqual(created.workflowId, numberRequests[0]);
assert.strictEqual(created.reqNo, '', 'FAIL: No request number may be made up (staff type it in Receive batch)');
assert.strictEqual(created.receiptNo, 'ASSAY-57', 'FAIL: The receipt number is the one printed on the customer receipt');
assert.ok(!getOrCreateEl('assay-recv-history-list').innerHTML.includes('JOB-2026-2427'), 'FAIL: The intake history must not show a job number');
assert.ok(getOrCreateEl('assay-recv-history-list').innerHTML.includes('ASSAY-57'), 'FAIL: The intake history must show the receive number');
assert.strictEqual(getOrCreateEl('assay-recv-confirm-receive-no').textContent, 'ASSAY-57', 'FAIL: The saved number must be shown');
await new Promise(r => setImmediate(r));
assert.strictEqual(sentIntakes.length, 1, 'FAIL: The intake must be sent to the cloud once');
assert.strictEqual(sentIntakes[0].workflowId, numberRequests[0], 'FAIL: The intake must be sent under the ID its number belongs to');
assert.strictEqual(sentIntakes[0].imagePaths.length, 3, 'FAIL: Every photo must be sent with the intake');
assert.strictEqual(created.syncStatus, 'Submitted', 'FAIL: The intake must show as sent once the cloud has it');
delete window.LabSupabase;
assert.strictEqual(created.employeeId, 'EMP07', 'FAIL: Employee ID must be saved with the batch');
assert.strictEqual(window.getNextAssayReceiveNo(), 'ASSAY-58', 'FAIL: Receive numbers must count up');
assert.strictEqual(getOrCreateEl('assay-recv-form-total-pieces').value, '0', 'FAIL: Total pieces must reset to 0');
assert.strictEqual(getOrCreateEl('assay-recv-form-metal').value, '', 'FAIL: Metal must reset to nothing selected');
assert.strictEqual(getOrCreateEl('assay-recv-form-employee-id').value, '', 'FAIL: Employee ID must be cleared for the next intake');
assert.strictEqual(getOrCreateEl('assay-recv-form-employee-name').value, '', 'FAIL: Employee name must be cleared for the next intake');
// Verify per-piece articleType mapping across multiple article rows (Ring: 1, Chain: 1)
assert.strictEqual(created.visualCustody[0].articleType, 'Ring', 'FAIL: Piece 1 should be Ring');
assert.strictEqual(created.visualCustody[1].articleType, 'Chain', 'FAIL: Piece 2 should be Chain');
assert.strictEqual(getOrCreateEl('assay-recv-confirmation-page').classList.contains('hidden'), false, 'FAIL: Page must stay open after confirming so the receipt can be printed');
assert.strictEqual(getOrCreateEl('btn-assay-recv-confirm-print').disabled, false, 'FAIL: Print must unlock after confirming');
assert.strictEqual(window.confirmAndSubmitAssayRecvIntake(), null, 'FAIL: Confirming twice must not save twice');
for (const mm of [80, 58]) {
  const receipt = window.generateAssayReceiveReceiptContent(created, mm);
  ['ASSAY-57', 'TEST GOLD PALACE', '11:30 AM', '92.5 Silver', '48.500 G', 'Ring', 'Chain', '2 PCS'].forEach(t => assert.ok(receipt.includes(t), `FAIL: ${mm} mm receipt must show ${t}`));
  assert.ok(!receipt.includes('EMP07'), 'FAIL: Employee ID must stay hidden on the receipt');
}
window.closeAssayRecvConfirmationPage();
assert.strictEqual(getOrCreateEl('assay-recv-confirmation-page').classList.contains('hidden'), true, 'FAIL: Done must close the page');
assert.strictEqual(getOrCreateEl('btn-assay-recv-confirm-print').disabled, true, 'FAIL: Print must lock again for the next intake');
assert.strictEqual(window.getAssayRecvDraftPhotos().length, 0, 'FAIL: Draft photos must reset after submit');
console.log('  ✓ Confirmation page, Edit/Back preservation, and Confirm & Submit verified.');

// 5. Edge-case Regressions: String grossWt in date filter, ISO/time date normalization, Palladium purities, unique jobDocket
state.intakeBatches.unshift({
  jobDocket: 'JOB-2026-9999',
  customer: 'STRING WT JEWELLERS',
  pcs: 1,
  grossWt: '77.250',
  date: '',
  time: '2026-11-25 / 01:05 AM'
});
window.handleAssayRecvDateFilter('2026-11-25');
assert.strictEqual(getOrCreateEl('assay-recv-history-list').innerHTML.includes('77.250 g'), true, 'FAIL: Date filter must handle string grossWt and YYYY-MM-DD in batch.time');
window.clearAssayRecvDateFilter();

// Only Gold and Silver: anything else leaves purity empty until a metal is chosen
window.handleAssayRecvMetalChange('Palladium');
assert.strictEqual(getOrCreateEl('assay-recv-form-purity').innerHTML.includes('Select metal first'), true, 'FAIL: Unknown metal must not offer purities');
window.handleAssayRecvMetalChange('Silver');
assert.strictEqual(getOrCreateEl('assay-recv-form-purity').innerHTML.includes('92.5 Silver'), true, 'FAIL: Silver must offer silver purities');
window.handleAssayRecvMetalChange('Gold');
assert.strictEqual(getOrCreateEl('assay-recv-form-purity').innerHTML.includes('22K 916'), true, 'FAIL: Gold must offer gold purities');
assert.strictEqual(getOrCreateEl('assay-recv-form-purity').innerHTML.includes('Select purity'), true, 'FAIL: Purity must start with nothing chosen');

// Verify + NEW INTAKE button resets form and prepares for new intake
getOrCreateEl('assay-recv-form-customer').value = 'OLD CUSTOMER';
getOrCreateEl('assay-recv-form-weight').value = '99.999';
window.startNewAssayRecvIntake();
assert.strictEqual(getOrCreateEl('assay-recv-form-customer').value, '', 'FAIL: startNewAssayRecvIntake must clear customer');
assert.strictEqual(getOrCreateEl('assay-recv-form-weight').value, '', 'FAIL: startNewAssayRecvIntake must clear weight');
assert.strictEqual(window.getAssayRecvDraftPhotos().length, 0, 'FAIL: startNewAssayRecvIntake must clear draft photos');
assert.strictEqual(typeof window.bindAssayRecvEnterNavigation, 'function', 'FAIL: bindAssayRecvEnterNavigation must be exported');
assert.strictEqual(lsStore['assay_recv_saved_camera_id'], 'usb-cam-1', 'FAIL: Selected camera ID must be remembered in localStorage');

// Verify 200 KB max photo size enforcement
const origCreateElement = global.document.createElement;
global.document.createElement = (tag) => {
  if (tag === 'canvas') {
    return {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: () => {} }),
      toDataURL: (_mime, q) => {
        // Simulate oversized (>200KB) at high quality, and <=150KB at lower quality
        const byteCount = q >= 0.7 ? 260 * 1024 : 150 * 1024;
        const b64Len = Math.ceil((byteCount * 4) / 3);
        return 'data:image/jpeg;base64,' + 'A'.repeat(b64Len);
      }
    };
  }
  return origCreateElement(tag);
};
const compressed = window.compressVideoFrameToMaxBytes({ videoWidth: 1920, videoHeight: 1080 }, 200 * 1024);
global.document.createElement = origCreateElement;
assert.strictEqual(compressed.sizeBytes <= 200 * 1024, true, 'FAIL: Compressed photo must be <= 200 KB');
assert.strictEqual(window.getDataUrlByteSize(compressed.photoUrl) <= 200 * 1024, true, 'FAIL: Data URL byte size must be <= 200 KB');
console.log('  ✓ Edge-case regressions, remembered camera persistence, 200KB photo cap, and + NEW INTAKE reset flow verified.');

console.log('\n=== ALL ASSAY CENTER RECEIVE FORM & CONFIRMATION TESTS PASSED! ===');
});
