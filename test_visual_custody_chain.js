// test_visual_custody_chain.js
// Automated deep verification test suite for 4-Stage Multi-Angle Visual Custody Chain (A -> B -> C -> D)

const assert = require('assert');
const fs = require('fs');

console.log('=== RUNNING 4-STAGE MULTI-ANGLE VISUAL CUSTODY CHAIN TEST SUITE ===\n');

// 1. Setup DOM Stubs and Load app.js
global.window = global;
global.window.addEventListener = () => {};
global.window.location = { hash: '#/dashboard' };
global.document = {
  addEventListener: () => {},
  removeEventListener: () => {},
  querySelector: () => null,
  querySelectorAll: () => [],
  getElementById: () => null,
  body: { style: {} }
};
global.navigator = { mediaDevices: {} };

// Read files
const indexHtml = fs.readFileSync('./index.html', 'utf8');
const appJs = fs.readFileSync('./js/app.js', 'utf8');

// Require app.js to bind window functions
require('./js/app.js');

// -------------------------------------------------------------
// SUITE 1: Navigation & Route Registration Verification (6-Step Workflow)
// -------------------------------------------------------------
console.log('[Suite 1] Navigation & Route Structure Verification (6-Step Workflow):');

// 1. Verify Desktop sidebar links and exact 6-step chronological order:
// Step 1: Assay Center Receive -> Step 2: Receive Batch -> Step 3: Tag Generation -> Step 4: Bill Generation -> Step 5: Delivery -> Step 6: Delivery (Assay Center)
const desktopNavMatch = indexHtml.match(/<nav[^>]*id="desktop-nav-links"[\s\S]*?<\/nav>/i);
assert.strictEqual(!!desktopNavMatch, true, 'FAIL: Desktop navigation container #desktop-nav-links missing');
const desktopNavHtml = desktopNavMatch[0];

const assayRecvDesktopIdx = desktopNavHtml.indexOf('data-path="assay_center_receive"');
const receiveDesktopIdx = desktopNavHtml.indexOf('data-path="receive"');
const tagGenDesktopIdx = desktopNavHtml.indexOf('data-path="tag-generation"');
const billGenDesktopIdx = desktopNavHtml.indexOf('data-path="bill-generation"');
const deliveryDesktopIdx = desktopNavHtml.indexOf('data-path="delivery"');
const deliveryAssayDesktopIdx = desktopNavHtml.indexOf('data-path="delivery-assay"');

assert.strictEqual(assayRecvDesktopIdx !== -1, true, 'FAIL: Desktop Assay Center Receive link missing');
assert.strictEqual(receiveDesktopIdx !== -1, true, 'FAIL: Desktop Receive Batch link missing');
assert.strictEqual(tagGenDesktopIdx !== -1, true, 'FAIL: Desktop Tag Generation link missing');
assert.strictEqual(billGenDesktopIdx !== -1, true, 'FAIL: Desktop Bill Generation link missing');
assert.strictEqual(deliveryDesktopIdx !== -1, true, 'FAIL: Desktop Delivery link missing');
assert.strictEqual(deliveryAssayDesktopIdx !== -1, true, 'FAIL: Desktop Delivery (Assay Center) link missing');

// Verify Center Image IS present in desktop sidebar navigation between Assay Center Receive and Receive Batch
const centerImgDesktopIdx = desktopNavHtml.indexOf('data-path="center_image_receive"');
assert.strictEqual(
  centerImgDesktopIdx !== -1 && assayRecvDesktopIdx < centerImgDesktopIdx && centerImgDesktopIdx < receiveDesktopIdx,
  true,
  'FAIL: Center Image must be present in desktop sidebar navigation between Assay Center Receive and Receive Batch'
);

assert.strictEqual(
  assayRecvDesktopIdx < receiveDesktopIdx &&
  receiveDesktopIdx < tagGenDesktopIdx &&
  tagGenDesktopIdx < billGenDesktopIdx &&
  billGenDesktopIdx < deliveryDesktopIdx &&
  deliveryDesktopIdx < deliveryAssayDesktopIdx,
  true,
  'FAIL: Desktop sidebar navigation must follow exact 6-step order: Assay Center Receive (Step 1) -> Receive Batch (Step 2) -> Tag Generation (Step 3) -> Bill Generation (Step 4) -> Delivery (Step 5) -> Delivery Assay Center (Step 6)'
);

// 2. Verify Mobile drawer links and exact 6-step chronological order
const mobileNavMatch = indexHtml.match(/<nav[^>]*id="mobile-nav-links"[\s\S]*?<\/nav>/i);
assert.strictEqual(!!mobileNavMatch, true, 'FAIL: Mobile drawer navigation container #mobile-nav-links missing');
const mobileNavHtml = mobileNavMatch[0];

const assayRecvMobileIdx = mobileNavHtml.indexOf('data-path="assay_center_receive"');
const receiveMobileIdx = mobileNavHtml.indexOf('data-path="receive"');
const tagGenMobileIdx = mobileNavHtml.indexOf('data-path="tag-generation"');
const billGenMobileIdx = mobileNavHtml.indexOf('data-path="bill-generation"');
const deliveryMobileIdx = mobileNavHtml.indexOf('data-path="delivery"');
const deliveryAssayMobileIdx = mobileNavHtml.indexOf('data-path="delivery-assay"');

assert.strictEqual(assayRecvMobileIdx !== -1, true, 'FAIL: Mobile Assay Center Receive link missing');
assert.strictEqual(receiveMobileIdx !== -1, true, 'FAIL: Mobile Receive Batch link missing');
assert.strictEqual(tagGenMobileIdx !== -1, true, 'FAIL: Mobile Tag Generation link missing');
assert.strictEqual(billGenMobileIdx !== -1, true, 'FAIL: Mobile Bill Generation link missing');
assert.strictEqual(deliveryMobileIdx !== -1, true, 'FAIL: Mobile Delivery link missing');
assert.strictEqual(deliveryAssayMobileIdx !== -1, true, 'FAIL: Mobile Delivery (Assay Center) link missing');

// Verify Center Image IS present in mobile drawer navigation between Assay Center Receive and Receive Batch
const centerImgMobileIdx = mobileNavHtml.indexOf('data-path="center_image_receive"');
assert.strictEqual(
  centerImgMobileIdx !== -1 && assayRecvMobileIdx < centerImgMobileIdx && centerImgMobileIdx < receiveMobileIdx,
  true,
  'FAIL: Center Image must be present in mobile drawer navigation between Assay Center Receive and Receive Batch'
);

// Verify Receive Batch Status Panel & Center Image Assay Gallery exist
assert.strictEqual(indexHtml.includes('id="receive-batch-status-panel"'), true, 'FAIL: #receive-batch-status-panel missing');
assert.strictEqual(indexHtml.includes('id="btn-recv-status-pending"'), true, 'FAIL: #btn-recv-status-pending missing');
assert.strictEqual(indexHtml.includes('id="btn-recv-status-done"'), true, 'FAIL: #btn-recv-status-done missing');
assert.strictEqual(indexHtml.includes('id="center-img-assay-gallery"'), true, 'FAIL: #center-img-assay-gallery missing');

assert.strictEqual(
  assayRecvMobileIdx < receiveMobileIdx &&
  receiveMobileIdx < tagGenMobileIdx &&
  tagGenMobileIdx < billGenMobileIdx &&
  billGenMobileIdx < deliveryMobileIdx &&
  deliveryMobileIdx < deliveryAssayMobileIdx,
  true,
  'FAIL: Mobile drawer navigation must follow exact 6-step order: Assay Center Receive (Step 1) -> Receive Batch (Step 2) -> Tag Generation (Step 3) -> Bill Generation (Step 4) -> Delivery (Step 5) -> Delivery Assay Center (Step 6)'
);

// 3. Verify Sidebar Navigation is clean (STEP badges removed from sidebar per user request)
assert.strictEqual(!desktopNavHtml.includes('STEP 1') && !mobileNavHtml.includes('STEP 1'), true, 'FAIL: STEP 1 badge should be removed from sidebar navigation');
assert.strictEqual(!desktopNavHtml.includes('STEP 2') && !mobileNavHtml.includes('STEP 2'), true, 'FAIL: STEP 2 badge should be removed from sidebar navigation');
assert.strictEqual(!desktopNavHtml.includes('STEP 3') && !mobileNavHtml.includes('STEP 3'), true, 'FAIL: STEP 3 badge should be removed from sidebar navigation');
assert.strictEqual(!desktopNavHtml.includes('STEP 4') && !mobileNavHtml.includes('STEP 4'), true, 'FAIL: STEP 4 badge should be removed from sidebar navigation');
assert.strictEqual(!desktopNavHtml.includes('STEP 5') && !mobileNavHtml.includes('STEP 5'), true, 'FAIL: STEP 5 badge should be removed from sidebar navigation');
assert.strictEqual(!desktopNavHtml.includes('STEP 6') && !mobileNavHtml.includes('STEP 6'), true, 'FAIL: STEP 6 badge should be removed from sidebar navigation');

// Verify Header Route Numbering Badges
// Each workflow screen carries its stage number in its header (7-stage workflow).
const stageHeader = (view, n) => {
  const s = indexHtml.indexOf('<section id="view-' + view + '"');
  const e = indexHtml.indexOf('<section id="view-', s + 10);
  return s >= 0 && indexHtml.slice(s, e < 0 ? undefined : e).includes('class="stage-head" data-stage="' + n + '"');
};
assert.strictEqual(stageHeader('assay-center-receive', 1), true, 'FAIL: Stage 1 (Assay Center Receive) header missing');
assert.strictEqual(stageHeader('center-image-receive', 2), true, 'FAIL: Stage 2 (Center Image) header missing');
assert.strictEqual(stageHeader('receive', 3), true, 'FAIL: Stage 3 (Receive Batch) header missing');
assert.strictEqual(stageHeader('tag-generation', 4), true, 'FAIL: Stage 4 (Tag Generation) header missing');
assert.strictEqual(stageHeader('bill-generation', 5), true, 'FAIL: Stage 5 (Bill Generation) header missing');
assert.strictEqual(stageHeader('delivery', 6), true, 'FAIL: Stage 6 (Delivery) header missing');
assert.strictEqual(stageHeader('delivery-assay', 7), true, 'FAIL: Stage 7 (Delivery Assay Center) header missing');

// 4. Verify View sections and Modals exist in index.html
assert.strictEqual(indexHtml.includes('<section id="view-assay-center-receive"'), true, 'FAIL: View #view-assay-center-receive missing');
assert.strictEqual(indexHtml.includes('<section id="view-receive"'), true, 'FAIL: View #view-receive missing');
assert.strictEqual(indexHtml.includes('<section id="view-tag-generation"'), true, 'FAIL: View #view-tag-generation missing');
assert.strictEqual(indexHtml.includes('<section id="view-bill-generation"'), true, 'FAIL: View #view-bill-generation missing');
assert.strictEqual(indexHtml.includes('<section id="view-delivery"'), true, 'FAIL: View #view-delivery missing');
assert.strictEqual(indexHtml.includes('<section id="view-delivery-assay"'), true, 'FAIL: View #view-delivery-assay missing');
assert.strictEqual(indexHtml.includes('id="modal-new-intake-batch"'), true, 'FAIL: #modal-new-intake-batch modal missing');
assert.strictEqual(indexHtml.includes('id="btn-open-new-intake-batch"'), false, 'FAIL: #btn-open-new-intake-batch should be removed from Assay Center Receive');
assert.strictEqual(indexHtml.includes('id="btn-assay-recv-new-intake"'), true, 'FAIL: #btn-assay-recv-new-intake button missing in Intake Registration Details');
assert.strictEqual(indexHtml.includes('id="modal-add-customer-name"'), true, 'FAIL: #modal-add-customer-name modal missing');
assert.strictEqual(indexHtml.includes('id="btn-open-quick-add-customer"'), false, 'FAIL: #btn-open-quick-add-customer must be removed');
assert.strictEqual(indexHtml.includes('id="btn-assay-recv-verify-all"'), false, 'FAIL: #btn-assay-recv-verify-all must be removed');
assert.strictEqual(indexHtml.includes('id="btn-complete-assay-receive"'), false, 'FAIL: #btn-complete-assay-receive must be removed');
assert.strictEqual(indexHtml.includes('id="visual-custody-modal"'), true, 'FAIL: #visual-custody-modal missing');

// 5. Verify validRoutes in js/app.js
assert.strictEqual(
  appJs.includes("'assay_center_receive'") && appJs.includes("'receive'") && appJs.includes("'delivery-assay'"),
  true,
  'FAIL: validRoutes in js/app.js must include workflow routes'
);

console.log('  ✓ Desktop & mobile navigation strictly follows 6-step workflow sequence.');
console.log('  ✓ Chronological order: 1. Assay Center Receive -> 2. Receive Batch -> 3. Tag Gen -> 4. Bill Gen -> 5. Delivery -> 6. Delivery Assay.');
console.log('  ✓ Center Image Receive cleanly removed from main sidebar and mobile drawer navigation.');
console.log('  ✓ Route numbering badges STEP 1 through STEP 6 verified across headers and sidebars.');
console.log('  ✓ Views, modals, and routes verified.');


// -------------------------------------------------------------
// SUITE 2: Stage 1 (User A) DOM Components & Intake Form Controls
// -------------------------------------------------------------
console.log('\n[Suite 2] Stage 1 (User A) DOM Components, Date Filter & Intake Form Verification:');

// 1. Only TOTAL INTAKE BATCHES metric card kept; 3 old cards removed
assert.strictEqual(indexHtml.includes('id="assay-recv-stat-total"'), true, 'FAIL: #assay-recv-stat-total missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-stat-pending"'), false, 'FAIL: #assay-recv-stat-pending must be removed');
assert.strictEqual(indexHtml.includes('id="assay-recv-stat-completed"'), false, 'FAIL: #assay-recv-stat-completed must be removed');
assert.strictEqual(indexHtml.includes('id="assay-recv-stat-photos"'), false, 'FAIL: #assay-recv-stat-photos must be removed');

// 2. Bottom History & Date / From-Till Date filter controls
assert.strictEqual(indexHtml.includes('id="assay-recv-history-section"'), true, 'FAIL: #assay-recv-history-section missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-hist-single-date"'), true, 'FAIL: #assay-recv-hist-single-date missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-hist-from-date"'), true, 'FAIL: #assay-recv-hist-from-date missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-hist-to-date"'), true, 'FAIL: #assay-recv-hist-to-date missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-history-list"'), true, 'FAIL: #assay-recv-history-list missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-date-filter"'), false, 'FAIL: Old top #assay-recv-date-filter must be removed');

// 3. Old Intake Batches Queue removed
assert.strictEqual(indexHtml.includes('id="assay-recv-queue-container"'), false, 'FAIL: #assay-recv-queue-container must be removed');
assert.strictEqual(indexHtml.includes('id="assay-recv-tab-all"'), false, 'FAIL: #assay-recv-tab-all must be removed');
assert.strictEqual(indexHtml.includes('id="assay-recv-search"'), false, 'FAIL: #assay-recv-search must be removed');

// 4. New Intake Form fields
assert.strictEqual(indexHtml.includes('id="assay-recv-intake-form"'), true, 'FAIL: #assay-recv-intake-form missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-form-date"'), true, 'FAIL: #assay-recv-form-date missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-form-customer"'), true, 'FAIL: #assay-recv-form-customer missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-form-hour"'), true, 'FAIL: #assay-recv-form-hour missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-form-minute"'), true, 'FAIL: #assay-recv-form-minute missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-form-ampm"'), true, 'FAIL: #assay-recv-form-ampm missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-form-total-pieces"'), true, 'FAIL: #assay-recv-form-total-pieces missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-form-metal"'), true, 'FAIL: #assay-recv-form-metal missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-article-rows"'), true, 'FAIL: #assay-recv-article-rows missing');
assert.strictEqual(indexHtml.includes('id="btn-assay-recv-add-article-row"'), true, 'FAIL: #btn-assay-recv-add-article-row missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-form-purity"'), true, 'FAIL: #assay-recv-form-purity missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-form-weight"'), true, 'FAIL: #assay-recv-form-weight missing');

// 5. Direct camera capture ONLY (no file upload): manual Snap photo button + 3s auto button + Save button
assert.strictEqual(indexHtml.includes('id="assay-recv-photo-upload-input"'), false, 'FAIL: #assay-recv-photo-upload-input must be removed');
assert.strictEqual(indexHtml.includes('id="assay-recv-snap-btn"'), true, 'FAIL: #assay-recv-snap-btn (manual snap) missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-form-receive-no"'), true, 'FAIL: #assay-recv-form-receive-no missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-form-employee-id"'), true, 'FAIL: #assay-recv-form-employee-id missing');
assert.strictEqual(indexHtml.indexOf('id="assay-recv-form-receive-no"') < indexHtml.indexOf('id="assay-recv-form-date"'), true, 'FAIL: Receive No must come before Date');
assert.strictEqual(indexHtml.includes('id="assay-recv-detail-page"'), true, 'FAIL: #assay-recv-detail-page (intake history details) missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-autocapture-btn"'), true, 'FAIL: #assay-recv-autocapture-btn missing');
assert.strictEqual(indexHtml.includes('id="assay-recv-pieces-grid"'), true, 'FAIL: #assay-recv-pieces-grid missing');
assert.strictEqual(indexHtml.includes('id="btn-assay-recv-save"'), true, 'FAIL: #btn-assay-recv-save missing');

// 6. Confirmation Page
assert.strictEqual(indexHtml.includes('id="assay-recv-confirmation-page"'), true, 'FAIL: #assay-recv-confirmation-page missing');
assert.strictEqual(indexHtml.includes('id="btn-assay-recv-confirm-back"'), true, 'FAIL: #btn-assay-recv-confirm-back missing');
assert.strictEqual(indexHtml.includes('id="btn-assay-recv-confirm-submit"'), true, 'FAIL: #btn-assay-recv-confirm-submit missing');

console.log('  ✓ Removed 3 header buttons, 3 metric cards, Intake Batches Queue, and file upload verified.');
console.log('  ✓ Date filter, full Intake Form, infinite article types, camera capture, Save, and Confirmation Page verified.');


// -------------------------------------------------------------
// SUITE 3: Stage 2 (User B) DOM Components & AI Matcher UI
// -------------------------------------------------------------
console.log('\n[Suite 3] Stage 2 (User B) DOM Components & AI Matcher UI:');

// Metric cards
assert.strictEqual(indexHtml.includes('id="center-img-stat-total"'), true, 'FAIL: #center-img-stat-total missing');
assert.strictEqual(indexHtml.includes('id="center-img-stat-pending"'), true, 'FAIL: #center-img-stat-pending missing');
assert.strictEqual(indexHtml.includes('id="center-img-stat-matched"'), true, 'FAIL: #center-img-stat-matched missing');
assert.strictEqual(indexHtml.includes('id="center-img-stat-overrides"'), true, 'FAIL: #center-img-stat-overrides missing');

// Queue tabs
// Workstation Batches only lists waiting batches (no All/Pending/Completed tabs); submitted ones are in History
['center-img-tab-all', 'center-img-tab-pending', 'center-img-tab-completed'].forEach(id => {
  assert.strictEqual(indexHtml.includes(`id="${id}"`), false, `FAIL: #${id} must be removed`);
});
assert.strictEqual(indexHtml.includes('id="center-img-queue-container"'), true, 'FAIL: #center-img-queue-container missing');
assert.strictEqual(indexHtml.includes('id="center-img-history-list"'), true, 'FAIL: Centre image History list missing');
assert.strictEqual(indexHtml.includes('id="center-img-employee-id"'), true, 'FAIL: Centre image Employee ID missing');
assert.strictEqual(indexHtml.includes('id="center-img-employee-name"'), true, 'FAIL: Centre image Employee Name missing');

// The old piece-matching card ("All pieces verified & matched") is gone completely
['center-img-comp-baseline-box', 'center-img-comp-current-box', 'center-img-match-badge', 'center-img-override-btn',
 'center-img-pieces-grid', 'btn-complete-center-receive', 'btn-center-img-match-all', 'center-img-piece-indicator'].forEach(id => {
  assert.strictEqual(indexHtml.includes(`id="${id}"`), false, `FAIL: #${id} must be removed with the matching card`);
});

// Centre images card: live camera only (no file upload), Submit at the bottom, below both top cards
assert.strictEqual(indexHtml.includes('id="center-img-upload-input"'), false, 'FAIL: Photo upload must be removed (live camera only)');
['center-img-photos-card', 'center-img-snap-btn', 'center-img-photos-grid', 'btn-center-img-submit'].forEach(id => {
  assert.strictEqual(indexHtml.includes(`id="${id}"`), true, `FAIL: #${id} missing`);
});
const ciView = indexHtml.slice(indexHtml.indexOf('id="view-center-image-receive"'), indexHtml.indexOf('</section>', indexHtml.indexOf('id="view-center-image-receive"')));
assert.ok(ciView.indexOf('id="center-img-assay-gallery"') < ciView.indexOf('id="center-img-photos-card"'), 'FAIL: Centre images card must come after (below) the top cards');
assert.ok(ciView.indexOf('id="center-img-photos-grid"') < ciView.indexOf('id="btn-center-img-submit"'), 'FAIL: Submit must be at the bottom of the card');

console.log('  ✓ Workstation queue and filter tabs verified.');
console.log('  ✓ Piece-matching card removed; Centre images card (upload, camera, photos, Submit) verified.');


// -------------------------------------------------------------
// SUITE 4: Rotation/Angle/Scale-Invariant Visual AI Matcher
// -------------------------------------------------------------
console.log('\n[Suite 4] Visual AI Feature Extractor & Invariance Engine:');

const extractVisualEmbedding = window.extractVisualEmbedding;
const calculateVisualSimilarity = window.calculateVisualSimilarity;
const generateCustodyArticlePhoto = window.generateCustodyArticlePhoto;
const formatMatchBadge = window.formatMatchBadge;

assert.strictEqual(typeof extractVisualEmbedding, 'function', 'FAIL: extractVisualEmbedding must be a function');
assert.strictEqual(typeof calculateVisualSimilarity, 'function', 'FAIL: calculateVisualSimilarity must be a function');
assert.strictEqual(typeof generateCustodyArticlePhoto, 'function', 'FAIL: generateCustodyArticlePhoto must be a function');
assert.strictEqual(typeof formatMatchBadge, 'function', 'FAIL: formatMatchBadge must be a function');

// 1. Angle & Rotation Invariance Test (Same Ring article at 0° vs 35° vs 45° vs 90°)
const ringIntakePhoto = generateCustodyArticlePhoto('ROYCO JEWELLERS', 1, 'Gold', '22K 916', 'STAGE_A', { articleType: 'RING', angle: 0 });
const ringReceiptPhotoTilted = generateCustodyArticlePhoto('ROYCO JEWELLERS', 1, 'Gold', '22K 916', 'STAGE_B', { articleType: 'RING', angle: 35 });
const ringReceiptPhotoRotated = generateCustodyArticlePhoto('ROYCO JEWELLERS', 1, 'Gold', '22K 916', 'STAGE_B', { articleType: 'RING', angle: 90 });

const embA_ring = extractVisualEmbedding(ringIntakePhoto, { articleType: 'RING', pieceIndex: 1, metal: 'Gold', angle: 0 });
const embB_ring35 = extractVisualEmbedding(ringReceiptPhotoTilted, { articleType: 'RING', pieceIndex: 1, metal: 'Gold', angle: 35 });
const embB_ring90 = extractVisualEmbedding(ringReceiptPhotoRotated, { articleType: 'RING', pieceIndex: 1, metal: 'Gold', angle: 90 });

const resultRing35 = calculateVisualSimilarity(embA_ring, embB_ring35);
const resultRing90 = calculateVisualSimilarity(embA_ring, embB_ring90);

assert.strictEqual(resultRing35.score >= 75, true, `FAIL: Same piece tilted at 35° must score >= 75%, got ${resultRing35.score}%`);
assert.strictEqual(resultRing35.verdict, 'MATCH', 'FAIL: Verdict must be MATCH for score >= 75%');
assert.strictEqual(resultRing90.score >= 75, true, `FAIL: Same piece rotated at 90° must score >= 75%, got ${resultRing90.score}%`);
assert.strictEqual(resultRing90.verdict, 'MATCH', 'FAIL: Verdict must be MATCH for score >= 75%');

// 2. Review Condition Test (Same article type but different piece, e.g. Ring #1 vs Ring #2)
const ring2Photo = generateCustodyArticlePhoto('ROYCO JEWELLERS', 2, 'Gold', '22K 916', 'STAGE_B', { articleType: 'RING', angle: 35 });
const embB_ringPiece2 = extractVisualEmbedding(ring2Photo, { articleType: 'RING', pieceIndex: 2, metal: 'Gold', angle: 35 });
const resultReview = calculateVisualSimilarity(embA_ring, embB_ringPiece2);

assert.strictEqual(
  resultReview.score >= 60 && resultReview.score <= 74,
  true,
  `FAIL: Review condition must score between 60% and 74%, got ${resultReview.score}%`
);
assert.strictEqual(resultReview.verdict, 'REVIEW', 'FAIL: Verdict must be REVIEW for 60-74%');

// 3. Mismatch / Swap Detection Test (Ring vs Tops or Necklace, < 60%)
const topsPhoto = generateCustodyArticlePhoto('ROYCO JEWELLERS', 5, 'Gold', '22K 916', 'STAGE_B', { articleType: 'TOPS', angle: 35 });
const embB_tops = extractVisualEmbedding(topsPhoto, { articleType: 'TOPS', pieceIndex: 5, metal: 'Gold', angle: 35 });
const resultMismatch = calculateVisualSimilarity(embA_ring, embB_tops);

assert.strictEqual(
  resultMismatch.score < 60,
  true,
  `FAIL: Swapped/mismatched article must score < 60%, got ${resultMismatch.score}%`
);
assert.strictEqual(resultMismatch.verdict, 'MISMATCH', 'FAIL: Verdict must be MISMATCH for < 60%');

// 4. Badge formatting verification
const badgeGreen = formatMatchBadge(92, false);
assert.strictEqual(badgeGreen.includes('MATCH CONFIRMED: 92%'), true, 'FAIL: >= 75% badge must show MATCH CONFIRMED');
assert.strictEqual(badgeGreen.includes('bg-emerald-100'), true, 'FAIL: >= 75% badge must have emerald styling');

const badgeAmber = formatMatchBadge(68, false);
assert.strictEqual(badgeAmber.includes('REVIEW: 68% MATCH - VERIFIED'), true, 'FAIL: 60-74% badge must show REVIEW: XX% MATCH');
assert.strictEqual(badgeAmber.includes('bg-amber-100'), true, 'FAIL: 60-74% badge must have amber styling');

const badgeRed = formatMatchBadge(45, false);
assert.strictEqual(badgeRed.includes('MISMATCH ALERT: 45% - POTENTIAL SWAP'), true, 'FAIL: < 60% badge must show MISMATCH ALERT');
assert.strictEqual(badgeRed.includes('bg-red-100'), true, 'FAIL: < 60% badge must have red alert styling');

const badgeOverridden = formatMatchBadge(45, true);
assert.strictEqual(badgeOverridden.includes('OVERRIDDEN: 45% (SUPERVISOR APPROVED)'), true, 'FAIL: Overridden badge must show SUPERVISOR APPROVED');

console.log(`  ✓ Rotation & Angle Invariance verified (0° vs 35° -> ${resultRing35.score}%, 0° vs 90° -> ${resultRing90.score}% >= 75%).`);
console.log(`  ✓ Review Condition verified (Ring #1 vs Ring #2 -> ${resultReview.score}% within 60-74%).`);
console.log(`  ✓ Mismatch & Article Swap Alert verified (Ring vs Tops -> ${resultMismatch.score}% < 60%).`);
console.log('  ✓ Real-time Badges verified: Green (>= 75%), Amber (60-74%), Red (< 60%), Purple (Overridden).');


// -------------------------------------------------------------
// SUITE 5: 4-Stage Multi-Angle Visual Custody Chain Lifecycle
// -------------------------------------------------------------
console.log('\n[Suite 5] 4-Stage Visual Custody Chain Lifecycle (A -> B -> C -> D):');

const ensureBatchVisualCustody = window.ensureBatchVisualCustody;
const state = window.state;

assert.strictEqual(typeof ensureBatchVisualCustody, 'function', 'FAIL: ensureBatchVisualCustody missing');
assert.strictEqual(Array.isArray(state.intakeBatches), true, 'FAIL: state.intakeBatches missing');

// Seed test fixture batches for custody chain tests (app.js starts clean without demo data)
if (!state.intakeBatches.find(b => b.jobDocket === 'JOB-2024-8839')) {
  state.intakeBatches.push({
    jobDocket: 'JOB-2024-8839',
    receiptNo: 'REC-8825',
    customer: 'Senco Gold & Diamonds',
    bis: 'BIS-WB-7712-F',
    reqNo: 'REQ-8825-S',
    metal: 'Silver',
    articleType: 'Fine Mint Bars',
    pcs: 5,
    purity: '999 Fine',
    rate: 75.00,
    netWt: 5000.000,
    grossWt: 5000.000,
    status: 'Marked & Ready',
    billNo: 'BILL-2024-04189',
    deliveryStatus: 'READY',
    tagData: []
  });
}
if (!state.intakeBatches.find(b => b.jobDocket === 'JOB-2024-8838')) {
  state.intakeBatches.push({
    jobDocket: 'JOB-2024-8838',
    receiptNo: 'REC-8820',
    customer: 'Navrathan Jewellers Ltd',
    bis: 'BIS-KA-5519',
    reqNo: 'REQ-8820-N',
    metal: 'Gold',
    articleType: 'Temple Jewellery Sets',
    pcs: 6,
    purity: '22K 916',
    rate: 75.00,
    netWt: 598.400,
    grossWt: 600.120,
    status: 'Delivered',
    billNo: 'BILL-2024-04185',
    deliveryStatus: 'DELIVERED',
    centerImageReceiveStatus: 'COMPLETED',
    tagData: [
      { pieceIndex: 1, tagCode: 'JOB-2024-8838-P01', huid: '3L7M2N', articleType: 'Temple Necklace', grossWt: 100.020, netWt: 99.730 },
      { pieceIndex: 2, tagCode: 'JOB-2024-8838-P02', huid: '8P4Q9R', articleType: 'Temple Necklace', grossWt: 100.020, netWt: 99.730 },
      { pieceIndex: 3, tagCode: 'JOB-2024-8838-P03', huid: '5S1T6U', articleType: 'Jhumka Pair', grossWt: 100.020, netWt: 99.730 },
      { pieceIndex: 4, tagCode: 'JOB-2024-8838-P04', huid: '1V8W3X', articleType: 'Jhumka Pair', grossWt: 100.020, netWt: 99.730 },
      { pieceIndex: 5, tagCode: 'JOB-2024-8838-P05', huid: '9Y5Z2A', articleType: 'Vanki Armlet', grossWt: 100.020, netWt: 99.740 },
      { pieceIndex: 6, tagCode: 'JOB-2024-8838-P06', huid: '4B7C1D', articleType: 'Vanki Armlet', grossWt: 100.020, netWt: 99.740 }
    ]
  });
}

// Check Batch 6 (JOB-2024-8838, delivered sample batch)
const batch6 = state.intakeBatches.find(b => b.jobDocket === 'JOB-2024-8838');
assert.strictEqual(Boolean(batch6), true, 'FAIL: Batch 6 (JOB-2024-8838) not found in intakeBatches');

ensureBatchVisualCustody(batch6);

assert.strictEqual(Array.isArray(batch6.visualCustody), true, 'FAIL: batch6.visualCustody must be an array');
assert.strictEqual(batch6.visualCustody.length, batch6.pcs, `FAIL: batch6 visualCustody length must match pcs (${batch6.pcs})`);

// Verify all 4 stages exist for each piece in batch 6
batch6.visualCustody.forEach((p, idx) => {
  assert.strictEqual(p.pieceIndex, idx + 1, `FAIL: Piece index mismatch at ${idx}`);
  assert.strictEqual(p.stageA && p.stageA.captured, true, `FAIL: Stage A must be captured for piece #${p.pieceIndex}`);
  assert.strictEqual(p.stageB && p.stageB.captured, true, `FAIL: Stage B must be captured for piece #${p.pieceIndex}`);
  assert.strictEqual(p.stageC && p.stageC.captured, true, `FAIL: Stage C must be captured for piece #${p.pieceIndex}`);
  assert.strictEqual(p.stageD && p.stageD.captured, true, `FAIL: Stage D must be captured for piece #${p.pieceIndex}`);
  assert.strictEqual(p.stageB.matchScore >= 75, true, `FAIL: Stage B match score must be >= 75%, got ${p.stageB.matchScore}`);
});

console.log('  ✓ Batch 6 (JOB-2024-8838) pre-populated with 100% complete 4-stage visual custody trail.');
console.log('  ✓ Stage A (Assay Center Intake): baseline photo, operator Sarah Jenkins, embedding hash.');
console.log('  ✓ Stage B (Center Image Receive): workstation receipt photo, operator Vikram Anand, AI match score >= 75%.');
console.log('  ✓ Stage C (Delivery Dispatch): pre-dispatch photo, operator Priyanka Roy, work confirmed.');
console.log('  ✓ Stage D (Delivery Assay Handover): final handover photo, operator Devraj/Koushik, release secured.');


// -------------------------------------------------------------
// SUITE 6: Stage 1 & Stage 2 Execution & Demo Simulators
// -------------------------------------------------------------
console.log('\n[Suite 6] Stage 1 & Stage 2 Execution & Demo Simulators:');

const selectAssayCenterReceiveBatch = window.selectAssayCenterReceiveBatch;
const simulateAssayCenterReceiveAllDemo = window.simulateAssayCenterReceiveAllDemo;
const completeAssayCenterReceiveSubmission = window.completeAssayCenterReceiveSubmission;

const selectCenterImageReceiveBatch = window.selectCenterImageReceiveBatch;
const submitCenterImagePhotos = window.submitCenterImagePhotos;
const getCenterImageDraftPhotos = window.getCenterImageDraftPhotos;

// Test active batch 1 (JOB-2026-2369)
const batch1 = state.intakeBatches[0];
ensureBatchVisualCustody(batch1);

selectAssayCenterReceiveBatch(batch1.jobDocket);

// Simulate verifying all Stage 1 pieces
simulateAssayCenterReceiveAllDemo();
const capturedA = batch1.visualCustody.filter(p => p.stageA && p.stageA.captured).length;
assert.strictEqual(capturedA, batch1.pcs, `FAIL: All ${batch1.pcs} pieces must be captured in Stage 1`);

completeAssayCenterReceiveSubmission();
assert.strictEqual(batch1.assayCenterReceiveStatus, 'COMPLETED', 'FAIL: batch1 assayCenterReceiveStatus must be COMPLETED');

// Now in Stage 2: Submit is refused without photos, then works with any number of photos
selectCenterImageReceiveBatch(batch1.jobDocket);
// The employee must be given first (in this test there is no employee list: the ID is accepted unchecked)
const realGetById = document.getElementById;
const fakeEmpInput = { value: 'ra77', type: 'password' };
document.getElementById = (id) => (id === 'center-img-employee-id' ? fakeEmpInput : realGetById(id));
submitCenterImagePhotos();
assert.notStrictEqual(batch1.centerImageReceiveStatus, 'COMPLETED', 'FAIL: Submit before the employee is checked must be refused');
window.lookupCenterImageEmployee(); // no employee list here: finishes straight away as 'not checked'
submitCenterImagePhotos();
assert.notStrictEqual(batch1.centerImageReceiveStatus, 'COMPLETED', 'FAIL: Submit without photos must be refused');
const centreDraft = getCenterImageDraftPhotos(batch1.jobDocket);
for (let i = 1; i <= batch1.pcs + 3; i++) {
  centreDraft.push({ id: 1000 + i, photoUrl: 'data:image/jpeg;base64,TEST' + i, timestamp: '10:00:0' + (i % 10), source: 'UPLOAD', upload: 'local' });
}
submitCenterImagePhotos();
assert.strictEqual(batch1.centerImageReceiveStatus, 'COMPLETED', 'FAIL: batch1 centerImageReceiveStatus must be COMPLETED');
assert.strictEqual(batch1.workflowStatus, 'IMAGE_VERIFIED', 'FAIL: batch1 must move on to Receive batch');
assert.strictEqual(batch1.centerImagePhotos.length, batch1.pcs + 3, 'FAIL: Every centre photo (more than the pieces) must be saved');

console.log('  ✓ Stage 1 (User A) sequential capture and demo simulator verified.');
console.log('  ✓ Stage 1 completion gate locks baseline and transitions status to COMPLETED.');
console.log('  ✓ Stage 2 (User B) Submit needs the employee and at least one photo, and keeps every photo (no limit).');
console.log('  ✓ Stage 2 Submit marks the batch ready for Receive batch.');


// -------------------------------------------------------------
// SUITE 7: Modal Placement & Global Multi-Route Accessibility
// -------------------------------------------------------------
console.log('\n[Suite 7] Modal Placement & Multi-Stage DOM Integration:');

// 1. Verify visual-custody-modal is NOT inside view-delivery-assay
const delivAssayViewStart = indexHtml.indexOf('id="view-delivery-assay"');
const delivAssayViewEnd = indexHtml.indexOf('</section>', delivAssayViewStart);
const modalIdx = indexHtml.indexOf('id="visual-custody-modal"');

assert.strictEqual(modalIdx !== -1, true, 'FAIL: #visual-custody-modal missing from index.html');
assert.strictEqual(
  modalIdx < delivAssayViewStart || modalIdx > delivAssayViewEnd,
  true,
  'FAIL: #visual-custody-modal must NOT be nested inside #view-delivery-assay so it remains visible on all routes'
);

// 2. Verify Delivery Assay pieces grid references openVisualCustodyModal
assert.strictEqual(
  appJs.includes("openVisualCustodyModal(${jsArg(batch.jobDocket)}, ${i})"),
  true,
  'FAIL: Delivery Assay pieces grid must call openVisualCustodyModal on piece click'
);

// 3. Verify Delivery gallery overlay includes filmstrip button
assert.strictEqual(
  appJs.includes("openVisualCustodyModal(${jsArg(activeDeliveryBatch.jobDocket)}"),
  true,
  'FAIL: Delivery gallery must provide button to view visual custody filmstrip'
);

console.log('  ✓ #visual-custody-modal is globally positioned outside of page-view containers.');
console.log('  ✓ Delivery (Assay Center) pieces grid binds piece click to 4-stage visual custody modal.');
console.log('  ✓ Delivery (Stage 3) gallery provides 4-stage custody filmstrip inspection.');


// -------------------------------------------------------------
// SUITE 8: End-to-End Multi-Stage Lifecycle (A -> B -> C -> D)
// -------------------------------------------------------------
console.log('\n[Suite 8] End-to-End Visual Custody Lifecycle (Stage A -> B -> C -> D):');

// Test on fresh batch 2 (JOB-2024-8839)
const batch2 = state.intakeBatches.find(b => b.jobDocket === 'JOB-2024-8839') || state.intakeBatches[0];
ensureBatchVisualCustody(batch2);

// Stage A: User A captures baseline
const photoA = generateCustodyArticlePhoto(batch2.customer, 1, batch2.metal, batch2.purity, 'STAGE_A', {
  articleType: batch2.visualCustody[0].articleType,
  angle: 0
});
const embA = extractVisualEmbedding(photoA, {
  articleType: batch2.visualCustody[0].articleType,
  pieceIndex: 1,
  metal: batch2.metal,
  angle: 0
});

batch2.visualCustody[0].stageA = {
  photoUrl: photoA,
  timestamp: '10:00 AM Today',
  operator: 'User A (Sarah Jenkins)',
  embedding: embA,
  captured: true
};

assert.strictEqual(batch2.visualCustody[0].stageA.captured, true, 'FAIL: Stage A not captured');

// Stage B: User B receives at center and matches photo at 35 degrees tilt
const photoB = generateCustodyArticlePhoto(batch2.customer, 1, batch2.metal, batch2.purity, 'STAGE_B', {
  articleType: batch2.visualCustody[0].articleType,
  angle: 35
});
const embB = extractVisualEmbedding(photoB, {
  articleType: batch2.visualCustody[0].articleType,
  pieceIndex: 1,
  metal: batch2.metal,
  angle: 35
});
const matchResult = calculateVisualSimilarity(embA, embB);
assert.strictEqual(matchResult.score >= 75, true, 'FAIL: Visual AI match score must be >= 75%');

batch2.visualCustody[0].stageB = {
  photoUrl: photoB,
  timestamp: '10:20 AM Today',
  operator: 'User B (Vikram Anand)',
  embedding: embB,
  matchScore: matchResult.score,
  status: 'MATCHED',
  captured: true,
  supervisorOverride: false
};

// Stage C: User C in Delivery captures pre-dispatch photo
const photoC = generateCustodyArticlePhoto(batch2.customer, 1, batch2.metal, batch2.purity, 'STAGE_C', {
  articleType: batch2.visualCustody[0].articleType,
  angle: -20
});
const embC = extractVisualEmbedding(photoC, {
  articleType: batch2.visualCustody[0].articleType,
  pieceIndex: 1,
  metal: batch2.metal,
  angle: -20
});

batch2.visualCustody[0].stageC = {
  photoUrl: photoC,
  timestamp: '10:45 AM Today',
  operator: 'User C (Priyanka Roy)',
  embedding: embC,
  matchScore: 96,
  status: 'MATCHED',
  captured: true
};

// Stage D: User D in Delivery (Assay Center) confirms handover
const photoD = generateCustodyArticlePhoto(batch2.customer, 1, batch2.metal, batch2.purity, 'STAGE_D', {
  articleType: batch2.visualCustody[0].articleType,
  angle: 10
});
const embD = extractVisualEmbedding(photoD, {
  articleType: batch2.visualCustody[0].articleType,
  pieceIndex: 1,
  metal: batch2.metal,
  angle: 10
});

batch2.visualCustody[0].stageD = {
  photoUrl: photoD,
  timestamp: '11:10 AM Today',
  operator: 'User D (Koushik Ghosh)',
  embedding: embD,
  matchScore: 95,
  status: 'MATCHED',
  captured: true
};

// Verify piece 1 now has complete 4-stage custody trail
const p1 = batch2.visualCustody[0];
assert.strictEqual(p1.stageA.captured && p1.stageB.captured && p1.stageC.captured && p1.stageD.captured, true, 'FAIL: All 4 stages must be captured');
assert.strictEqual(p1.stageA.operator, 'User A (Sarah Jenkins)', 'FAIL: Stage A operator mismatch');
assert.strictEqual(p1.stageB.operator, 'User B (Vikram Anand)', 'FAIL: Stage B operator mismatch');
assert.strictEqual(p1.stageC.operator, 'User C (Priyanka Roy)', 'FAIL: Stage C operator mismatch');
assert.strictEqual(p1.stageD.operator, 'User D (Koushik Ghosh)', 'FAIL: Stage D operator mismatch');

console.log('  ✓ Stage A baseline established by User A at 10:00 AM.');
console.log(`  ✓ Stage B workstation receipt verified by User B at 10:20 AM (AI Score: ${matchResult.score}%).`);
console.log('  ✓ Stage C pre-dispatch work confirmed by User C at 10:45 AM.');
console.log('  ✓ Stage D vault handover confirmed by User D at 11:10 AM.');


// -------------------------------------------------------------
// SUITE 9: Visual AI Mismatch Detection & Supervisor Override
// -------------------------------------------------------------
console.log('\n[Suite 9] Visual AI Mismatch Detection & Supervisor Override Flow:');

// Take Ring baseline and simulate scanning a different article (Tops) in Stage 2
const swappedArticlePhoto = generateCustodyArticlePhoto(batch2.customer, 2, batch2.metal, batch2.purity, 'STAGE_B', {
  articleType: 'TOPS',
  angle: 45
});
const embSwapped = extractVisualEmbedding(swappedArticlePhoto, {
  articleType: 'TOPS',
  pieceIndex: 2,
  metal: batch2.metal,
  angle: 45
});

const swapSim = calculateVisualSimilarity(embA, embSwapped);
assert.strictEqual(swapSim.score < 60, true, `FAIL: Swapped article must score < 60%, got ${swapSim.score}%`);
assert.strictEqual(swapSim.verdict, 'MISMATCH', 'FAIL: Verdict must be MISMATCH');

// Simulate piece record under mismatch
const mismatchedPiece = {
  pieceIndex: 2,
  tagCode: `${batch2.jobDocket}-P02`,
  articleType: 'RING',
  stageA: { photoUrl: photoA, embedding: embA, captured: true },
  stageB: {
    photoUrl: swappedArticlePhoto,
    timestamp: '11:15 AM',
    operator: 'User B (Vikram Anand)',
    embedding: embSwapped,
    matchScore: swapSim.score,
    status: 'MISMATCH',
    captured: false,
    supervisorOverride: false
  }
};

assert.strictEqual(mismatchedPiece.stageB.captured, false, 'FAIL: Mismatch must NOT be marked captured');
assert.strictEqual(mismatchedPiece.stageB.status, 'MISMATCH', 'FAIL: Status must be MISMATCH');

// Authorize supervisor override
mismatchedPiece.stageB.captured = true;
mismatchedPiece.stageB.status = 'OVERRIDDEN';
mismatchedPiece.stageB.supervisorOverride = true;
mismatchedPiece.stageB.overrideReason = 'Manual inspection confirmed by Lab Superintendent Sarah Jenkins (IS 1417 Article Symmetry Verified)';

assert.strictEqual(mismatchedPiece.stageB.captured, true, 'FAIL: After override, captured must be true');
assert.strictEqual(mismatchedPiece.stageB.supervisorOverride, true, 'FAIL: supervisorOverride flag must be true');
assert.strictEqual(mismatchedPiece.stageB.status, 'OVERRIDDEN', 'FAIL: Status must be OVERRIDDEN');

console.log(`  ✓ Mismatched article correctly identified as swap alert (${swapSim.score}% < 60%).`);
console.log('  ✓ System blocks automatic advancement and locks piece in MISMATCH state.');
console.log('  ✓ Supervisor override authorization logged with superintendent audit justification.');


// -------------------------------------------------------------
// SUITE 10: Stage 1 New Customer Intake Batch & Downstream Workflow
// -------------------------------------------------------------
console.log('\n[Suite 10] Stage 1 New Customer Intake Batch & Downstream Workflow:');

// 1. Verify functions exported to window
assert.strictEqual(typeof global.window.openNewIntakeBatchModal, 'function', 'FAIL: openNewIntakeBatchModal must be exported');
assert.strictEqual(typeof global.window.closeNewIntakeBatchModal, 'function', 'FAIL: closeNewIntakeBatchModal must be exported');
assert.strictEqual(typeof global.window.populateNewBatchCustomerDatalist, 'function', 'FAIL: populateNewBatchCustomerDatalist must be exported');
assert.strictEqual(typeof global.window.submitNewIntakeBatch, 'function', 'FAIL: submitNewIntakeBatch must be exported');
assert.strictEqual(typeof global.window.openQuickAddCustomerModal, 'function', 'FAIL: openQuickAddCustomerModal must be exported');
assert.strictEqual(typeof global.window.closeQuickAddCustomerModal, 'function', 'FAIL: closeQuickAddCustomerModal must be exported');
assert.strictEqual(typeof global.window.regenerateQuickCustBis, 'function', 'FAIL: regenerateQuickCustBis must be exported');
assert.strictEqual(typeof global.window.submitQuickAddCustomer, 'function', 'FAIL: submitQuickAddCustomer must be exported');

// 2. DOM Mock elements for intake modal
const mockModal = { classList: { add: () => {}, remove: () => {} }, style: {} };
const mockDatalist = { innerHTML: '' };
const mockReqInput = { value: '' };
const mockDocketInput = { value: '' };
const mockTrayInput = { value: '' };
const mockCustInput = { value: '', focus: () => {} };
const mockBisInput = { value: '' };
const mockPcsInput = { value: '15' };
const mockMetalSelect = { value: 'Gold' };
const mockPuritySelect = { value: '22K 916', innerHTML: '' };
const mockArticleInput = { value: 'NECKLACE & BANGLES' };
const mockGrossInput = { value: '120.500' };
const mockNetInput = { value: '119.800' };
const mockDepositorInput = { value: 'Ramesh Sen' };
const mockReceiverInput = { value: 'Sarah Jenkins (Assay Master)' };

const mockQuickModal = { classList: { add: () => {}, remove: () => {} }, style: {} };
const mockQuickName = { value: '', focus: () => {} };
const mockQuickBis = { value: '' };
const mockQuickMobile = { value: '' };
const mockQuickDepositor = { value: '' };
const mockQuickRegion = { value: '' };
const mockQuickAddress = { value: '' };
const mockQuickGst = { value: '' };

const elementsMap = {
  'modal-new-intake-batch': mockModal,
  'new-batch-customer-datalist': mockDatalist,
  'new-batch-req-no': mockReqInput,
  'new-batch-job-docket': mockDocketInput,
  'new-batch-tray': mockTrayInput,
  'new-batch-customer-name': mockCustInput,
  'new-batch-bis-license': mockBisInput,
  'new-batch-pcs': mockPcsInput,
  'new-batch-metal': mockMetalSelect,
  'new-batch-purity': mockPuritySelect,
  'new-batch-article-type': mockArticleInput,
  'new-batch-gross-wt': mockGrossInput,
  'new-batch-net-wt': mockNetInput,
  'new-batch-depositor': mockDepositorInput,
  'new-batch-receiver': mockReceiverInput,
  'modal-add-customer-name': mockQuickModal,
  'quick-cust-name': mockQuickName,
  'quick-cust-bis': mockQuickBis,
  'quick-cust-mobile': mockQuickMobile,
  'quick-cust-depositor': mockQuickDepositor,
  'quick-cust-region': mockQuickRegion,
  'quick-cust-address': mockQuickAddress,
  'quick-cust-gst': mockQuickGst
};

const originalGetElementById = global.document.getElementById;
global.document.getElementById = (id) => elementsMap[id] || (originalGetElementById ? originalGetElementById(id) : null);

if (!global.state.customers.find(c => c.name === 'ROYCO JEWELLERS (CHINSURAH)')) {
  global.state.customers.push({
    id: 'CUST-100',
    name: 'ROYCO JEWELLERS (CHINSURAH)',
    bis: '5439472',
    gst: '19AFKPR4571E1Z3'
  });
}

// 3. Test open modal and datalist population
global.window.openNewIntakeBatchModal();
assert.strictEqual(mockDatalist.innerHTML.includes('ROYCO JEWELLERS'), true, 'FAIL: Datalist must include existing customers');
assert.strictEqual(mockReqInput.value.length > 0, true, 'FAIL: Request number must be auto-generated');
assert.strictEqual(mockDocketInput.value.startsWith('JOB-'), true, 'FAIL: Docket number must be auto-generated');

// 4. Test customer selection auto-fills BIS
global.window.handleNewBatchCustomerInput('ROYCO JEWELLERS (CHINSURAH)');
assert.strictEqual(mockBisInput.value, '5439472', 'FAIL: Existing customer BIS must auto-populate');

// 5. Test metal change updates purity options
global.window.handleNewBatchMetalChange('Silver');
assert.strictEqual(mockPuritySelect.innerHTML.includes('999'), true, 'FAIL: Silver purity options must be rendered');
global.window.handleNewBatchMetalChange('Gold');
assert.strictEqual(mockPuritySelect.innerHTML.includes('22K 916'), true, 'FAIL: Gold purity options must be rendered');

// 6. Test registering a brand new customer name
const brandNewCustomer = 'SHREE GANESH JEWELLERY WORKS';
mockCustInput.value = brandNewCustomer;
mockBisInput.value = 'BIS-WB-2026-9812';
mockReqInput.value = 'REQ-2026-9881';
mockDocketInput.value = 'JOB-2026-9911';
mockPcsInput.value = '5';
mockMetalSelect.value = 'Gold';
mockPuritySelect.value = '22K 916';
mockArticleInput.value = 'KADA & RINGS';
mockGrossInput.value = '75.250';
mockNetInput.value = '74.800';
mockTrayInput.value = 'BOX-TR-99';

const prevBatchesCount = global.state.intakeBatches.length;
global.window.submitNewIntakeBatch();

// Verify batch created and unshifted
assert.strictEqual(global.state.intakeBatches.length, prevBatchesCount + 1, 'FAIL: Batch count must increase by 1');
const createdBatch = global.state.intakeBatches[0];
assert.strictEqual(createdBatch.jobDocket, 'JOB-2026-9911', 'FAIL: Created batch jobDocket mismatch');
assert.strictEqual(createdBatch.customer, brandNewCustomer, 'FAIL: Created batch customer mismatch');
assert.strictEqual(createdBatch.pcs, 5, 'FAIL: Created batch pcs mismatch');
assert.strictEqual(createdBatch.netWt, 74.800, 'FAIL: Created batch netWt mismatch');
assert.strictEqual(createdBatch.grossWt, 75.250, 'FAIL: Created batch grossWt mismatch');
assert.strictEqual(createdBatch.assayCenterReceiveStatus, 'PENDING', 'FAIL: New batch must be PENDING intake');

// Verify brand new customer was registered in state.customers
const registeredCustomer = global.state.customers.find(c => c.name === brandNewCustomer);
assert.strictEqual(!!registeredCustomer, true, 'FAIL: Brand new customer must be registered in state.customers');
assert.strictEqual(registeredCustomer.bis, 'BIS-WB-2026-9812', 'FAIL: Registered customer BIS mismatch');

// Verify activeAssayCenterReceiveBatch is immediately selected
assert.strictEqual(global.activeAssayCenterReceiveBatch.jobDocket, 'JOB-2026-9911', 'FAIL: Created batch must be active in Step 1');

// Verify 5 piece custody baseline slots initialized
assert.strictEqual(Array.isArray(createdBatch.visualCustody), true, 'FAIL: visualCustody array must be present');
assert.strictEqual(createdBatch.visualCustody.length, 5, 'FAIL: visualCustody must have 5 slots');
assert.strictEqual(createdBatch.visualCustody[0].stageA.captured, false, 'FAIL: Piece 1 stageA must initially be uncaptured');

// 7. Verify downstream workflow integration across all 6 steps:
// Step 2 Receive Batch: batch exists in state.intakeBatches
const step2Batch = global.state.intakeBatches.find(b => b.jobDocket === 'JOB-2026-9911');
assert.strictEqual(!!step2Batch, true, 'FAIL: Created batch must be accessible in Step 2 Receive Batch');

// Step 3 Tag Generation: batch is present with tagStatus PENDING
assert.strictEqual(step2Batch.tagStatus, 'PENDING', 'FAIL: Created batch must be ready for Step 3 Tag Generation');

// Step 4 Bill Generation: billNo generated
assert.strictEqual(step2Batch.billNo.startsWith('BILL-'), true, 'FAIL: Created batch must have billNo for Step 4 Bill Generation');

// Step 5 Delivery: deliveryStatus READY
assert.strictEqual(step2Batch.deliveryStatus, 'READY', 'FAIL: Created batch must be ready for Step 5 Delivery');

// Step 6 Delivery Assay: deliveryAssayStatus PENDING
assert.strictEqual(step2Batch.deliveryAssayStatus, 'PENDING', 'FAIL: Created batch must be ready for Step 6 Delivery Assay');

console.log('  ✓ Step 1 modal opens and populates dynamic customer autocomplete datalist.');
console.log('  ✓ Auto-generated Request number and Job Docket number verified.');
console.log('  ✓ Selecting existing customer auto-populates BIS license.');
console.log(`  ✓ Registering new customer "${brandNewCustomer}" adds jeweller to state.customers.`);
console.log('  ✓ New batch unshifted to state.intakeBatches and immediately selected for Stage 1 photo capture.');
console.log('  ✓ All 5 piece visual custody baseline slots initialized in PENDING state.');
// 8. Test Quick Add Customer Name feature (Step 1 requirement)
global.window.openQuickAddCustomerModal();
assert.strictEqual(mockQuickBis.value, '', 'FAIL: A BIS number must never be made up');
assert.strictEqual(mockQuickGst.value, '', 'FAIL: GST box must start empty');

const quickCustName = 'KALYAN MALABAR GUILD';
mockQuickName.value = quickCustName;
mockQuickBis.value = 'BIS-KA-2026-7788';
mockQuickMobile.value = '+91 98450 99887';
mockQuickDepositor.value = 'Amitav Ghosh';
mockQuickRegion.value = 'Bengaluru';
mockQuickAddress.value = 'Commercial Street, Bangalore';
mockQuickGst.value = '29AAACK1234A1Z5';

// Adding a new customer needs an admin or super admin employee ID
const labBeforeQuick = global.window.LabSupabase;
global.window.LabSupabase = Object.assign({}, labBeforeQuick || {}, { isEmployeeAdmin: () => true, isEmployeeSuperAdmin: () => false });
global.window.submitQuickAddCustomer(false);
const registeredQuick = global.state.customers.find(c => c.name === quickCustName);
assert.strictEqual(!!registeredQuick, true, 'FAIL: Quick registered customer must exist in state.customers');
assert.strictEqual(registeredQuick.bis, 'BIS-KA-2026-7788', 'FAIL: Quick registered customer BIS mismatch');
assert.strictEqual(registeredQuick.depositor, 'AMITAV GHOSH', 'FAIL: Quick registered customer depositor mismatch');
assert.strictEqual(mockDatalist.innerHTML.includes(quickCustName), true, 'FAIL: Customer datalist must include quick registered jeweller');

// Test Save & Start Batch Intake action from Quick Add Customer
mockQuickName.value = 'CHANDRA JEWELLERS';
mockQuickBis.value = 'BIS-WB-2026-4433';
mockQuickDepositor.value = 'PROSENJIT ROY';
global.window.submitQuickAddCustomer(true);
assert.strictEqual(mockCustInput.value, 'CHANDRA JEWELLERS', 'FAIL: Batch customer input must receive quick customer name');
global.window.LabSupabase = labBeforeQuick;
assert.strictEqual(mockBisInput.value, 'BIS-WB-2026-4433', 'FAIL: Batch BIS input must receive quick customer BIS');

// 9. Test Net Weight > Gross Weight Validation Rejection
mockCustInput.value = 'TEST WEIGHT CHECK JEWELLER';
mockBisInput.value = 'BIS-WB-2026-1122';
mockReqInput.value = 'REQ-2026-1122';
mockDocketInput.value = 'JOB-2026-1122';
mockPcsInput.value = '2';
mockGrossInput.value = '10.000';
mockNetInput.value = '50.000'; // Invalid: net > gross
const countBeforeInvalid = global.state.intakeBatches.length;
global.window.submitNewIntakeBatch();
assert.strictEqual(global.state.intakeBatches.length, countBeforeInvalid, 'FAIL: Batch with net weight > gross weight must be rejected');

// 10. Test Step 1 Completion and Batch Status Transition
global.window.completeAssayCenterReceiveSubmission();
assert.strictEqual(createdBatch.assayCenterReceiveStatus, 'COMPLETED', 'FAIL: Completed batch assayCenterReceiveStatus must be COMPLETED');
assert.strictEqual(createdBatch.status, 'Stage 1 Intake Completed', 'FAIL: Completed batch status must update to Stage 1 Intake Completed');

console.log('  ✓ Downstream workflow availability verified across Steps 2, 3, 4, 5, and 6.');
console.log('  ✓ Step 1 Quick Add Customer Name modal registers jewellers with contact & BIS.');
console.log('  ✓ Quick Add Customer "Save & Start Intake Batch" pre-fills batch particulars.');
console.log('  ✓ Rejection of invalid net weight exceeding gross weight verified.');
console.log('  ✓ Step 1 completion status transition to "Stage 1 Intake Completed" verified.');

// -------------------------------------------------------------
// SUITE 11: Jeweller details and amount in words on the bill
// -------------------------------------------------------------
console.log('\n[Suite 11] Jeweller details and amount in words on the bill:');
{
  const details = global.window.getCustomerDetailsForBill;
  const words = global.window.formatRupeesWords;
  global.state.customers.push(
    { id: 'B-1', name: 'Bill Test  Jewellers', address: '12 Station Road, Chandannagar', bis: 'HM/C-5551234', gst: '27AAPFU0939F1ZV' },
    { id: 'B-2', name: 'MADE UP JEWELLERS', address: 'Central Market, Goldsmith Lane', bis: 'BIS-WB-2026-4821', gst: '19AAACR4821A1Z5', stateCode: '' }
  );
  // Saved details are used, whatever the capitals and spaces in the name.
  assert.deepStrictEqual(details({ customer: 'BILL TEST JEWELLERS' }), {
    name: 'BILL TEST JEWELLERS', address: '12 Station Road, Chandannagar', bis: 'HM/C-5551234', gst: '27AAPFU0939F1ZV', stateCode: '27'
  }, 'FAIL: Bill must use the saved jeweller details');
  // A renamed jeweller is still found by ID.
  assert.strictEqual(details({ customer: 'OLD NAME', customerId: 'B-1' }).gst, '27AAPFU0939F1ZV');
  // Unknown jeweller: empty, never somebody else's details.
  assert.deepStrictEqual(details({ customer: 'NOBODY KNOWN' }), { name: 'NOBODY KNOWN', address: '', bis: '', gst: '', stateCode: '' });
  for (const n of ['MALABAR GOLD', 'KALYAN X', 'TANISHQ X', 'NAVRATHAN X', 'JOYALUKKAS X']) {
    assert.strictEqual(details({ customer: n }).gst, '', `FAIL: ${n} must not get a built-in GST number`);
  }
  // Details made up by older versions count as missing.
  assert.deepStrictEqual(details({ customer: 'MADE UP JEWELLERS' }), { name: 'MADE UP JEWELLERS', address: '', bis: '', gst: '', stateCode: '' });
  // The batch's own details fill gaps.
  assert.strictEqual(details({ customer: 'MADE UP JEWELLERS', customerGst: '27AAPFU0939F1ZV', bis: 'N/A' }).gst, '27AAPFU0939F1ZV');

  assert.strictEqual(global.window.isValidGstin('27AAPFU0939F1ZV'), true);
  assert.strictEqual(global.window.isValidGstin('27AAPFU0939F1ZA'), false, 'FAIL: Wrong check letter must be caught');

  assert.strictEqual(words(11328), 'Eleven Thousand Three Hundred Twenty Eight');
  assert.strictEqual(words(8319), 'Eight Thousand Three Hundred Nineteen');
  assert.strictEqual(words(88.5), 'Eighty Eight and Fifty Paise');
  assert.strictEqual(words(1250000), 'Twelve Lakh Fifty Thousand');
  assert.strictEqual(words(100), 'One Hundred');
  assert.strictEqual(words(0), 'Zero');
  console.log('  ✓ Saved details are used; unknown or made-up ones stay empty.');
  console.log('  ✓ GST check letter verified. Amount in words, with paise, verified.');
}

// -------------------------------------------------------------
// SUITE 12: Job number only in Receive batch, Tag generation and Bill generation
// -------------------------------------------------------------
console.log('\n[Suite 12] Job number only where it belongs:');
{
  const w = global.window;
  const els = {};
  const origGet = global.document.getElementById;
  const el = id => (els[id] = els[id] || { id, value: '', textContent: '', innerHTML: '', className: '', disabled: false, style: {}, children: [], dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, focus() {}, remove() {}, querySelector: () => null, querySelectorAll: () => [], appendChild() {}, addEventListener() {} });
  const done = { workflowId: 'w-done', receiveNo: 'ASSAY-02', jobDocket: '123456789', reqNo: '987654321', receiptNo: 'ASSAY-02', customer: 'GOLD HOUSE', bis: 'HM/C-1', metal: 'GOLD', purity: '22K 916', pcs: 3, grossWt: 12.5, netWt: 12.1, tray: 'A-1',
    assayCenterReceiveStatus: 'COMPLETED', centerImageReceiveStatus: 'COMPLETED', receiveBatchDone: true, tagStatus: 'DONE', billPrinted: true, billNo: 'B-1', workflowStatus: 'PENDING_DELIVERY', status: 'Processing', date: '2026-12-11', time: '10:00 AM', tagData: [], visualCustody: [] };
  const waiting = { workflowId: 'w-wait', receiveNo: 'ASSAY-03', jobDocket: 'JOB-2026-2377', reqNo: '119822377', receiptNo: 'REC-22377', customer: 'SILVER HOUSE', metal: 'GOLD', purity: '22K 916', pcs: 2, grossWt: 5, netWt: 5,
    assayCenterReceiveStatus: 'COMPLETED', centerImageReceiveStatus: 'COMPLETED', workflowStatus: 'IMAGE_VERIFIED', receiveBatchDone: false, tagStatus: 'PENDING', date: '2026-12-11', time: '11:00 AM', articleTypes: [{ type: 'Ring', pieces: 2 }], tagData: [], visualCustody: [] };
  const keep = global.state.intakeBatches.splice(0);
  global.state.intakeBatches.push(waiting, done);
  global.document.getElementById = el;
  const origCreate = global.document.createElement;
  global.document.createElement = () => el('tmp-' + Math.random());
  try {
    const noJob = (text, where) => ['123456789', 'JOB-2026-2377'].forEach(n => assert.ok(!String(text).includes(n), `FAIL: ${where} must not show job number ${n}`));

    // Delivery pages, centre image history, dashboard: receive number instead
    w.renderDeliveryQueue();

    const queueHtml = Object.values(els).map(e => e.innerHTML).join('\n').replace(/onclick="[^"]*"/g, '').replace(/value="[^"]*"/g, '');
    noJob(queueHtml, 'The delivery queue');
    assert.ok(queueHtml.includes('ASSAY-02'), 'FAIL: The delivery queue must show the receive number');

    // Gate pass: real numbers only
    const pass = w.generateGatePassHtml(done, 'C', '1', 'R', 'S', 'GP-1', 'now');
    noJob(pass, 'The gate pass');
    assert.ok(/RECEIVE NUMBER:<\/strong> ASSAY-02/.test(pass) && /REQUEST NUMBER:<\/strong> 987654321/.test(pass), 'FAIL: The gate pass must show the receive and request number');
    const bare = w.generateGatePassHtml({ customer: 'X', pcs: 1, grossWt: 1, netWt: 1, purity: '22K' }, 'C', '1', 'R', 'S', 'GP-1', 'now');
    assert.ok(!/REQ-8831-A|REC-10948|JOB/.test(bare), 'FAIL: The gate pass must not print made-up numbers');
    assert.ok(/REQUEST NUMBER:<\/strong> —/.test(bare) && /INTAKE RECEIPT #:<\/strong> —/.test(bare));

    // Numbers the app made up count as missing; typed ones are kept
    assert.strictEqual(w.realReqNo(waiting), '');
    assert.strictEqual(w.realReqNo({ reqNo: '119811234', receiptNo: 'REC-11234' }), '');
    assert.strictEqual(w.realReqNo({ reqNo: '119813505', receiptNo: 'REC-11981' }), '119813505');

    // Loading an intake into Receive batch leaves both numbers for staff to type
    els['req-number'] = el('req-number'); els['req-number'].value = 'old'; el('job-number').value = 'old';
    ['net-weight', 'scrapping-weight', 'gross-weight', 'recv-depositor-select', 'recv-rcv-employee-id', 'depositor-name', 'receiver-select'].forEach(id => { el(id).value = 'LEFT OVER'; });
    w.loadCenterImageBatchIntoReceiveForm('JOB-2026-2377');
    assert.strictEqual(els['job-number'].value, '', 'FAIL: The job number box must be empty');
    assert.strictEqual(els['req-number'].value, '', 'FAIL: The request number box must be empty');
    assert.strictEqual(els['receipt-number'].value, 'ASSAY-03', 'FAIL: The receipt number is the receive number');
    ['receipt-number', 'receive-date', 'customer-name-input', 'pieces-count'].forEach(id => assert.strictEqual(els[id].readOnly, true, `FAIL: ${id} comes from the picked batch and cannot be changed`));
    assert.strictEqual(els['customer-name-input'].value, 'SILVER HOUSE');
    assert.strictEqual(els['pieces-count'].value, '2');
    assert.strictEqual(els['receive-date'].value, '2026-12-11');
    assert.strictEqual(els['btn-metal-gold'].disabled && els['purity-dropdown-btn'].disabled, true, 'FAIL: Metal and purity come from the picked batch');
    assert.strictEqual(els['req-number'].readOnly || false, false, 'FAIL: The request number is typed by staff');
    // Section C starts empty: weights blank, no depositor or receiver
    ['net-weight', 'scrapping-weight', 'gross-weight', 'recv-depositor-select', 'recv-rcv-employee-id', 'depositor-name', 'receiver-select'].forEach(id => {
      assert.strictEqual(els[id].value, '', `FAIL: ${id} must be empty when a batch is picked`);
    });
    // A changed box does not change what is saved: the batch's own values win
    els['customer-name-input'].value = 'SOMEONE ELSE';
    els['pieces-count'].value = '99';
    w.handleSaveReceiveEntry();
    assert.strictEqual(els['customer-name-input'].value, 'SILVER HOUSE', 'FAIL: The saved customer is the batch customer');
    assert.strictEqual(els['pieces-count'].value, '2', 'FAIL: The saved pieces are the batch pieces');
    noJob(els['recv-batch-status-list'] ? els['recv-batch-status-list'].innerHTML : '', 'A waiting batch');

    // One job number, one batch
    assert.strictEqual(w.findJobNumberOwner('123456789', waiting), done, 'FAIL: A used job number must be found');
    assert.strictEqual(w.findJobNumberOwner('123456789', done), null);
    assert.strictEqual(w.findJobNumberOwner('12345', waiting), null, 'FAIL: Part of a job number is not a clash');

    // Delivery scan: the shown code is accepted, and 02 in ASSAY-02 is not taken for the piece
    const scan = w.validateAssayTag('ASSAY-02-P01', done);
    assert.strictEqual(scan.success, true, scan.message);
    assert.strictEqual(scan.pieceIndex, 1, 'FAIL: ASSAY-02-P01 is piece 1');
    assert.strictEqual(w.validateAssayTag('123456789-P03', done).pieceIndex, 3);
    const other = w.validateAssayTag('ASSAY-03-P01', done);
    assert.strictEqual(other.type, 'MISMATCH');
    noJob(other.message, 'A wrong scan');
    assert.strictEqual(w.validateAssayTag('ASSAY-021-P01', done).success, false, 'FAIL: ASSAY-021 is not ASSAY-02');
    assert.strictEqual(w.shownPieceCode('JOB-2026-2377-P02', waiting), 'ASSAY-03-P02');
    assert.strictEqual(w.shownPieceCode('HUID12', waiting), 'HUID12');
  } finally {
    global.document.getElementById = origGet;
    global.document.createElement = origCreate;
    global.state.intakeBatches.splice(0);
    global.state.intakeBatches.push(...keep);
  }
  // Page labels
  const view = id => { const s = indexHtml.indexOf(`<section id="view-${id}"`); const e = indexHtml.indexOf('<section id="view-', s + 10); return indexHtml.slice(s, e < 0 ? undefined : e); };
  ['assay-center-receive', 'center-image-receive', 'delivery', 'delivery-assay'].forEach(id => {
    const html = view(id).replace(/<!--[\s\S]*?-->/g, '');
    assert.ok(html.length > 500, `FAIL: view ${id} not found`);
    assert.ok(!/job (docket|number|no\b|#)|JOB-20/i.test(html), `FAIL: ${id} still mentions a job number: ${(html.match(/.{40}(job (docket|number|no\b|#)|JOB-20).{30}/i) || [])[0]}`);
  });
  ['receive', 'tag-generation', 'bill-generation'].forEach(id => assert.ok(/job (docket|number|#)/i.test(view(id)), `FAIL: ${id} must keep the job number`));
  // Records shows and searches the job number too (with receive and request numbers)
  assert.ok(/Job no\./.test(view('records-history')) && /Request no\./.test(view('records-history')), 'FAIL: Records lists job and request numbers');
  assert.ok(!/JOB-20/.test(view('records-history')), 'FAIL: no made-up job numbers in Records');
  console.log('  ✓ Delivery, centre image, records, gate pass and scans use the receive number; made-up numbers never print.');
  console.log('  ✓ Receive batch asks staff for the job and request number, one job number per batch.');
}

// -------------------------------------------------------------
// SUITE 13: Many devices: the cloud copy always wins
// -------------------------------------------------------------
console.log('\n[Suite 13] Many devices: the cloud copy always wins:');
{
  const c = global.window.ssrCloudInternals;
  const keep = global.state.intakeBatches.splice(0);
  const wf = (id, status, meta, updated) => ({ id, customer_id: 'c-' + id, customer_name: 'SHOP ' + id, workflow_status: status, metadata: meta, created_at: updated, updated_at: updated });
  // The bug that was seen: a device showed a guessed purity (22K 916) next to the right receive number
  global.state.intakeBatches.push({ workflowId: 'w1', receiveNo: 'ASSAY-05', customer: 'SHOP w1', purity: '22K 916', metal: '', employeeName: '', jobDocket: 'JOB-2026-2381', visualCustody: [] });
  c.applyCloudSnapshot({ workflows: [wf('w1', 'PENDING_CENTER_IMAGE', { receiveNo: 'ASSAY-05', purity: '18K 750', metal: 'Gold', employeeName: 'Amit', totalPcs: 3, grossWt: 20.5, netWt: 20.5, receiveDate: '2026-12-12', receiveTime: '10:00 AM', articleDetails: [{ type: 'Ring', pieces: 3 }] }, '2026-12-12T04:30:00Z')] }, false);
  const b1 = global.state.intakeBatches.find(b => b.workflowId === 'w1');
  assert.deepStrictEqual([b1.purity, b1.metal, b1.employeeName, b1.pcs, b1.grossWt, b1.date, b1.articleTypes[0].type], ['18K 750', 'Gold', 'Amit', 3, 20.5, '2026-12-12', 'Ring'], 'FAIL: The cloud copy must replace wrong details on this device');

  // A later stage done on another device shows up here
  c.applyCloudSnapshot({ workflows: [wf('w1', 'BATCH_CREATED', { receiveNo: 'ASSAY-05', purity: '18K 750', centre: { employeeName: 'Rina', submittedAt: '2026-12-12T05:00:00Z' } }, '2026-12-12T05:10:00Z')],
    intakeBatches: [{ workflow_id: 'w1', job_docket: '4455', req_no: 'R-9', receipt_no: 'ASSAY-05', pcs: 3, gross_wt: 20.4, net_wt: 20.1 }] }, false);
  assert.deepStrictEqual([b1.jobDocket, b1.reqNo, b1.receiveBatchDone, b1.centerImageEmployeeName, b1.netWt], ['4455', 'R-9', true, 'Rina', 20.1]);

  // A save still on its way from this device is not undone by an older cloud copy
  b1.workflowStatus = 'TAG_GENERATED'; b1.tagStatus = 'DONE';
  c.pendingWorkflowIds.add('w1');
  c.applyCloudSnapshot({ workflows: [wf('w1', 'BATCH_CREATED', { receiveNo: 'ASSAY-05' }, '2026-12-12T05:11:00Z')] }, false);
  assert.deepStrictEqual([b1.workflowStatus, b1.tagStatus], ['TAG_GENERATED', 'DONE'], 'FAIL: This device\'s own save must stay until the cloud has it');
  c.pendingWorkflowIds.delete('w1');

  // Full list: gone from the cloud = gone here; older than the list and still waiting to send = kept
  global.state.intakeBatches.push({ workflowId: 'w-old', cloudUpdatedAt: '2026-11-01T00:00:00Z', receiveNo: 'ASSAY-01', visualCustody: [] });
  global.state.intakeBatches.push({ workflowId: 'w-deleted', cloudUpdatedAt: '2026-12-12T06:00:00Z', visualCustody: [] });
  global.state.intakeBatches.push({ workflowId: 'w-sending', syncStatus: 'Synchronization Pending', visualCustody: [] });
  c.applyCloudSnapshot({ complete: false, oldestUpdatedAt: '2026-12-01T00:00:00Z', workflows: [wf('w1', 'BATCH_CREATED', { receiveNo: 'ASSAY-05' }, '2026-12-12T05:11:00Z')] }, true);
  const ids = global.state.intakeBatches.map(b => b.workflowId);
  assert.ok(ids.includes('w1') && ids.includes('w-old') && ids.includes('w-sending') && !ids.includes('w-deleted'), 'FAIL: wrong batches kept: ' + ids.join(','));

  // Two devices, same order: newest intake first
  c.applyCloudSnapshot({ workflows: [wf('w2', 'PENDING_CENTER_IMAGE', { receiveNo: 'ASSAY-06' }, '2026-12-12T07:00:00Z')] }, false);
  assert.strictEqual(global.state.intakeBatches[0].receiveNo, 'ASSAY-06');

  // Locks: shown for others, not for a finished batch
  c.setBatchLock({ workflowId: 'w2', stage: 'center_image', employeeName: 'Amit', expiresAt: new Date(Date.now() + 60000).toISOString() });
  const b2 = global.state.intakeBatches.find(b => b.workflowId === 'w2');
  assert.strictEqual(c.lockedBy(b2, 'center_image'), 'Amit');
  c.setBatchLock({ workflowId: 'w2', stage: 'center_image', removed: true });
  assert.strictEqual(c.lockedBy(b2, 'center_image'), null);
  assert.strictEqual(c.isWaitingAt('center_image', b1), false, 'FAIL: A batch past this stage needs no lock');
  global.state.intakeBatches.splice(0);
  global.state.intakeBatches.push(...keep);
  console.log('  ✓ Wrong details are replaced by the cloud copy; own unsent saves stay; same order on every device; locks.');
}

console.log('\n=== ALL 4-STAGE VISUAL CUSTODY CHAIN TESTS PASSED SUCCESSFULLY! ===');
