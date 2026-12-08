// api/admin/workflows.js
// Central Administrative Workflow Monitor API
// GET: Stage counts, workflow list, customer-level 7-stage timeline, and sync failures.
// POST: Authorized retry of PENDING / FAILED ssr_sync_outbox items.

const {
  setCorsHeaders,
  authenticateAndAuthorize,
  sanitizeString,
  isValidUuid
} = require('../../_lib/auth');
const { retryOutboxItem } = require('../../_lib/workflow-engine');
const { getQueryParam } = require('../../_lib/stage-utils');

function buildSevenStageTimeline(workflow, events = [], outboxItems = []) {
  const findEvent = (types) => events.find((e) => types.includes(e.event_type)) || null;
  const findSyncError = (sourceProjects) => {
    const failed = outboxItems.find(
      (o) => sourceProjects.includes(o.source_project) && o.status === 'FAILED'
    );
    return failed ? failed.last_error : null;
  };

  const s1 = findEvent(['ASSAY_RECEIVE_SUBMITTED']);
  const s2 = findEvent(['CENTER_IMAGE_VERIFIED']);
  const s3 = findEvent(['RECEIVE_BATCH_CREATED']);
  const s4 = findEvent(['TAGS_GENERATED']);
  const s5 = findEvent(['BILL_GENERATED', 'READY_FOR_DELIVERY']);
  const s6 = findEvent(['DELIVERY_VERIFIED']);
  const s7 = findEvent(['WORKFLOW_COMPLETED']);

  return [
    {
      stage: 1,
      name: 'ASSAY CENTER RECEIVE',
      status: workflow.assay_receive_record_id ? 'Submitted' : 'Pending',
      employee: s1 ? s1.performed_by : null,
      timestamp: s1 ? s1.event_timestamp : workflow.created_at,
      recordRef: workflow.assay_receive_record_id || null,
      syncError: findSyncError(['assay_receive'])
    },
    {
      stage: 2,
      name: 'CENTER IMAGE',
      status: workflow.center_image_record_id
        ? 'Verified'
        : (workflow.workflow_status === 'PENDING_CENTER_IMAGE' ? 'Pending' : 'Waiting'),
      employee: s2 ? s2.performed_by : null,
      timestamp: s2 ? s2.event_timestamp : null,
      recordRef: workflow.center_image_record_id || null,
      syncError: findSyncError(['center_image'])
    },
    {
      stage: 3,
      name: 'RECEIVE BATCH',
      status: workflow.receive_batch_id
        ? 'Created'
        : (workflow.workflow_status === 'IMAGE_VERIFIED' ? 'Pending' : 'Waiting'),
      employee: s3 ? s3.performed_by : null,
      timestamp: s3 ? s3.event_timestamp : null,
      recordRef: workflow.receive_batch_id || null,
      syncError: null
    },
    {
      stage: 4,
      name: 'TAG GENERATION',
      status: workflow.tag_record_id
        ? 'Generated'
        : (workflow.workflow_status === 'BATCH_CREATED' ? 'Pending' : 'Waiting'),
      employee: s4 ? s4.performed_by : null,
      timestamp: s4 ? s4.event_timestamp : null,
      recordRef: workflow.tag_record_id || null,
      syncError: null
    },
    {
      stage: 5,
      name: 'BILL GENERATION',
      status: workflow.bill_id
        ? 'Submitted'
        : (workflow.workflow_status === 'TAG_GENERATED' ? 'Pending' : 'Waiting'),
      employee: s5 ? s5.performed_by : null,
      timestamp: s5 ? s5.event_timestamp : null,
      recordRef: workflow.bill_id || null,
      syncError: null
    },
    {
      stage: 6,
      name: 'DELIVERY',
      status: workflow.delivery_record_id
        ? 'Verified'
        : (workflow.workflow_status === 'PENDING_DELIVERY' ? 'Pending' : 'Waiting'),
      employee: s6 ? s6.performed_by : null,
      timestamp: s6 ? s6.event_timestamp : null,
      recordRef: workflow.delivery_record_id || null,
      syncError: findSyncError(['delivery'])
    },
    {
      stage: 7,
      name: 'DELIVERY (ASSAY CENTER)',
      status: workflow.workflow_status === 'COMPLETED'
        ? 'Completed'
        : (workflow.workflow_status === 'DELIVERY_VERIFIED' ? 'Pending' : 'Waiting'),
      employee: s7 ? s7.performed_by : null,
      timestamp: workflow.completed_at || (s7 ? s7.event_timestamp : null),
      recordRef: workflow.delivery_assay_record_id || null,
      syncError: findSyncError(['delivery_assay'])
    }
  ];
}

module.exports = async (req, res) => {
  setCorsHeaders(res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  if (req.method === 'GET') {
    const auth = await authenticateAndAuthorize(req, res, 'admin-monitor');
    if (!auth.ok) return;

    const workflowId = getQueryParam(req, 'workflowId');
    if (workflowId) {
      if (!isValidUuid(workflowId)) {
        return res.status(400).json({ error: 'Invalid workflowId UUID.' });
      }

      const [{ data: wf, error: wfErr }, { data: events }, { data: outbox }] = await Promise.all([
        auth.mainClient.from('ssr_workflows').select('*').eq('id', workflowId).maybeSingle(),
        auth.mainClient.from('ssr_workflow_events').select('*').eq('workflow_id', workflowId).order('event_timestamp', { ascending: true }),
        auth.mainClient.from('ssr_sync_outbox').select('*').eq('workflow_id', workflowId).order('created_at', { ascending: false })
      ]);

      if (wfErr) return res.status(502).json({ error: wfErr.message });
      if (!wf) return res.status(404).json({ error: 'Workflow not found.' });

      return res.status(200).json({
        workflow: wf,
        timeline: buildSevenStageTimeline(wf, events || [], outbox || []),
        events: events || [],
        outbox: outbox || []
      });
    }

    const [{ data: workflows, error: listErr }, { data: outboxItems, error: outErr }] = await Promise.all([
      auth.mainClient.from('ssr_workflows').select('*').order('updated_at', { ascending: false }).limit(200),
      auth.mainClient.from('ssr_sync_outbox').select('*').in('status', ['PENDING', 'FAILED']).order('created_at', { ascending: false }).limit(100)
    ]);

    if (listErr) return res.status(502).json({ error: listErr.message });
    if (outErr) return res.status(502).json({ error: outErr.message });

    const all = workflows || [];
    const counts = {
      totalReceived: all.length,
      pendingCenterImage: all.filter((w) => w.workflow_status === 'PENDING_CENTER_IMAGE').length,
      imageVerified: all.filter((w) => w.workflow_status === 'IMAGE_VERIFIED').length,
      batchCreated: all.filter((w) => w.workflow_status === 'BATCH_CREATED').length,
      tagGenerated: all.filter((w) => w.workflow_status === 'TAG_GENERATED').length,
      billGenerated: all.filter((w) => w.workflow_status === 'BILL_GENERATED').length,
      pendingDelivery: all.filter((w) => w.workflow_status === 'PENDING_DELIVERY').length,
      deliveryVerified: all.filter((w) => w.workflow_status === 'DELIVERY_VERIFIED').length,
      completed: all.filter((w) => w.workflow_status === 'COMPLETED').length,
      syncFailures: (outboxItems || []).filter((o) => o.status === 'FAILED').length,
      syncPending: (outboxItems || []).filter((o) => o.status === 'PENDING').length
    };

    return res.status(200).json({
      counts,
      workflows: all,
      syncFailures: outboxItems || []
    });
  }

  if (req.method === 'POST') {
    const auth = await authenticateAndAuthorize(req, res, 'admin-retry-sync');
    if (!auth.ok) return;

    const body = req.body || {};
    const outboxId = sanitizeString(body.outboxId || body.id, 100);
    if (!outboxId) {
      return res.status(400).json({ error: 'Missing required field: outboxId' });
    }

    const result = await retryOutboxItem(
      auth.mainClient,
      outboxId,
      auth.profile.email || auth.user.id
    );

    if (!result.ok) {
      return res.status(result.statusCode || 502).json({
        ok: false,
        error: result.error,
        retryCount: result.retryCount
      });
    }

    return res.status(200).json({
      ok: true,
      alreadySynced: Boolean(result.alreadySynced),
      workflow: result.workflow || null,
      retryCount: result.retryCount
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
