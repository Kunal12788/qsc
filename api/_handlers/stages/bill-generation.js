// api/stages/bill-generation.js
// Stage 5: BILL GENERATION
// Database: Main Supabase (bills + ssr_workflows transition TAG_GENERATED -> BILL_GENERATED -> PENDING_DELIVERY)
// Preserves exact SSR billing math: gross = passed * rate; cgst = Math.round(gross * 9) / 100; sgst = Math.round(gross * 9) / 100.

const crypto = require('crypto');
const ps = require('../../_lib/print-stations');
const { stageEmployee, respondEmployeeLookup } = require('../../_lib/staff-session');
const {
  setCorsHeaders,
  authenticateAndAuthorize,
  requireFields,
  sanitizeString,
  parseNonNegativeNumber,
  isValidUuid
} = require('../../_lib/auth');
const {
  generateIdempotencyKey,
  checkIdempotency,
  transitionWorkflow,
  checkBatchLock,
  deviceKeyOf,
  saveStageRecord,
  assignDocumentNumber
} = require('../../_lib/workflow-engine');

const { requireActionCode } = require('../../_lib/action-code');

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const auth = await authenticateAndAuthorize(req, res, 'bill-generation');
  if (!auth.ok) return;

  // Print stations: list, send the bill, follow the job
  if (req.method === 'POST' && ps.isStationAction(req.body)) return ps.handleStageAction(req, res, auth, 'BILL');
  // Typing an employee ID shows that employee's name (ID sent in the body only)
  if (req.method === 'POST' && req.body && String(req.body.action || '').toUpperCase() === 'LOOKUP_EMPLOYEE') {
    return respondEmployeeLookup(res, auth.mainClient, req.body.employeeId);
  }

  if (req.method === 'GET') {
    const { data: workflows, error } = await auth.mainClient
      .from('ssr_workflows')
      .select('*')
      .eq('workflow_status', 'TAG_GENERATED')
      .order('updated_at', { ascending: false });

    if (error) {
      return res.status(502).json({ error: error.message || 'Failed to fetch Bill Generation queue.' });
    }

    const items = workflows || [];
    const dockets = items.map((w) => w.receive_batch_id).filter(Boolean);
    let batchMap = {};
    if (dockets.length > 0) {
      const { data: batches } = await auth.mainClient
        .from('intake_batches')
        .select('*')
        .in('job_docket', dockets);
      if (Array.isArray(batches)) {
        for (const b of batches) batchMap[b.job_docket] = b;
      }
    }

    const queue = items.map((wf) => ({
      workflow: wf,
      batch: batchMap[wf.receive_batch_id] || null
    }));

    return res.status(200).json({ queue });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = req.body || {};
  const missing = requireFields(body, ['workflowId']);
  if (missing.length > 0) {
    return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
  }
  if (!isValidUuid(body.workflowId)) {
    return res.status(400).json({ error: 'Invalid workflowId UUID.' });
  }

  const idempotencyKey = sanitizeString(
    body.idempotencyKey || body.idempotency_key || req.headers['x-idempotency-key'],
    128
  ) || generateIdempotencyKey('bill-gen');

  const dup = await checkIdempotency(auth.mainClient, idempotencyKey);
  if (dup.duplicate) {
    return res.status(200).json({
      ok: true,
      duplicate: true,
      syncStatus: 'synced',
      workflowId: body.workflowId,
      message: 'Bill generation already processed.'
    });
  }

  const { data: wf, error: wfErr } = await auth.mainClient
    .from('ssr_workflows')
    .select('*')
    .eq('id', body.workflowId)
    .maybeSingle();

  if (wfErr) return res.status(502).json({ error: wfErr.message });
  if (!wf) return res.status(404).json({ error: 'Workflow not found.' });
  // BILL_GENERATED: this bill was saved but the batch did not reach Delivery yet (finish it now).
  const resuming = wf.workflow_status === 'BILL_GENERATED' && wf.bill_id;
  if (wf.workflow_status !== 'TAG_GENERATED' && !resuming) {
    return res.status(409).json({
      error: `Cannot generate bill: workflow is "${wf.workflow_status}", expected "TAG_GENERATED".`
    });
  }
  if (!wf.tag_record_id) {
    return res.status(409).json({ error: 'Tag generation record is required before billing.' });
  }
  if (wf.bill_id && !resuming) {
    return res.status(409).json({ error: `Duplicate bill prevented: workflow already has bill "${wf.bill_id}".` });
  }

  // The employee who typed their Employee ID before saving
  const who = await stageEmployee(auth.mainClient, body, auth);
  if (who.error) return res.status(who.status).json({ error: who.error, code: who.code });
  const byName = (who.employee && who.employee.name) || null;
  const byId = (who.employee && who.employee.id) || null;

  // The final confirm needs the code emailed to the employee on it (checked before anything is saved)
  if (!requireActionCode(req, res, auth, { action: 'BILL', employeeId: byId, ref: body.workflowId })) return;

  // Another employee has this batch open at this stage
  const lock = await checkBatchLock(auth.mainClient, wf.id, 'bill-generation', deviceKeyOf(req));
  if (!lock.ok) {
    return res.status(409).json({ error: `${lock.employeeName} is working on this batch.`, code: 'BATCH_LOCKED', employeeName: lock.employeeName });
  }

  // The bill number comes from the cloud: BILL-0001, BILL-0002 … never the same twice.
  const given = await assignDocumentNumber(auth.mainClient, 'bill_no', wf.id, auth.profile.email || auth.user.id);
  if (!given.ok) return res.status(503).json({ error: given.error, code: given.code });
  const billNo = given.number;

  // Exact SSR billing math: passed * rate, CGST 9%, SGST 9%
  const passedIn = body.passedPieces !== undefined ? body.passedPieces : (body.passed !== undefined ? body.passed : body.pcs);
  const passed = Math.floor(parseNonNegativeNumber(passedIn, 0));
  const rate = parseNonNegativeNumber(body.ratePerPiece !== undefined ? body.ratePerPiece : body.rate, 75);
  const gross = Math.round(passed * rate * 100) / 100;
  const cgst = Math.round(gross * 9) / 100;
  const sgst = Math.round(gross * 9) / 100;
  const totalAmount = Math.round((gross + cgst + sgst) * 100) / 100;

  const now = new Date().toISOString();
  const billId = sanitizeString(body.billId, 100) || `BILL-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

  const billRow = {
    id: billId,
    bill_no: billNo,
    job_docket: sanitizeString(body.jobDocket || wf.receive_batch_id, 2000),
    customer_name: wf.customer_name,
    customer_bis: sanitizeString(body.customerBis, 100) || null,
    customer_gst: sanitizeString(body.customerGst, 50) || null,
    metal: sanitizeString(body.metal, 30) || 'Gold',
    pcs: passed,
    gross_weight: parseNonNegativeNumber(body.grossWeight || body.gross_weight, 0),
    net_weight: parseNonNegativeNumber(body.netWeight || body.net_weight, 0),
    rate_per_piece: rate,
    subtotal: gross,
    cgst,
    sgst,
    total_amount: totalAmount,
    status: sanitizeString(body.status, 30) || 'PAID',
    payment_mode: sanitizeString(body.paymentMode || body.payment_mode, 30) || 'CASH',
    date: sanitizeString(body.date, 30) || now.slice(0, 10),
    time: sanitizeString(body.time, 30) || now.slice(11, 19),
    details: body.details && typeof body.details === 'object' ? body.details : {},
    workflow_id: wf.id,
    idempotency_key: idempotencyKey
  };

  const saved = await saveStageRecord(auth.mainClient, 'bills', billRow);
  if (saved.busy) return res.status(409).json({ error: 'Another device is saving this batch right now. Wait a moment and look again.', code: 'BUSY' });
  const savedBill = saved.row;
  const billErr = saved.ok ? null : saved.error;

  if (billErr) {
    return res.status(502).json({ error: billErr.message || 'Failed to save bill.' });
  }

  // Link bill_no on intake_batches if present
  if (billRow.job_docket) {
    await auth.mainClient
      .from('intake_batches')
      .update({ bill_no: billNo })
      .eq('job_docket', billRow.job_docket);
  }

  const billSummary = { billNo: savedBill.bill_no, totalAmount, subtotal: gross, cgst, sgst, passed, rate, date: savedBill.date, time: savedBill.time, details: billRow.details, employeeName: byName, employeeId: byId };

  // Step 5a: TAG_GENERATED -> BILL_GENERATED
  const step1 = resuming ? { ok: true } : await transitionWorkflow(auth.mainClient, {
    workflowId: wf.id,
    targetStatus: 'BILL_GENERATED',
    sourceProject: 'main',
    sourceRecordId: savedBill.id,
    eventType: 'BILL_GENERATED',
    idempotencyKey: `${idempotencyKey}:bill`,
    performedBy: auth.profile.email || auth.user.id,
    workflowUpdates: {
      bill_id: savedBill.id,
      metadata: Object.assign({}, wf.metadata || {}, { bill: billSummary })
    },
    metadata: {
      billNo: savedBill.bill_no,
      subtotal: gross,
      cgst,
      sgst,
      totalAmount
    }
  });

  if (!step1.ok) {
    return res.status(step1.statusCode || 409).json({
      ok: false,
      syncStatus: step1.syncStatus,
      bill: savedBill,
      error: step1.error
    });
  }

  // Step 5b: BILL_GENERATED -> PENDING_DELIVERY
  const step2 = await transitionWorkflow(auth.mainClient, {
    workflowId: wf.id,
    targetStatus: 'PENDING_DELIVERY',
    sourceProject: 'main',
    sourceRecordId: savedBill.id,
    eventType: 'READY_FOR_DELIVERY',
    idempotencyKey,
    performedBy: auth.profile.email || auth.user.id,
    workflowUpdates: {
      bill_id: savedBill.id,
      metadata: Object.assign({}, wf.metadata || {}, { bill: billSummary })
    },
    metadata: {
      billNo: savedBill.bill_no,
      totalAmount
    }
  });

  if (!step2.ok) {
    return res.status(step2.statusCode || 409).json({
      ok: false,
      syncStatus: step2.syncStatus,
      bill: savedBill,
      error: step2.error
    });
  }

  return res.status(201).json({
    ok: true,
    syncStatus: 'synced',
    workflowId: wf.id,
    bill: savedBill,
    workflow: step2.workflow
  });
};
