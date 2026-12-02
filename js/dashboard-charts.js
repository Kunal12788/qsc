/**
 * SSR Bullion — Live Dashboard Chart.js Telemetry
 * Passively reads live counters from #view-dashboard & #admin-workflow-monitor-panel
 * so 100% of app.js state updates reflect automatically in rich interactive charts.
 */
(function () {
  'use strict';

  var pipelineChart = null;
  var purityChart = null;
  var syncTimer = null;

  function readInt(id) {
    var el = document.getElementById(id);
    if (!el) return 0;
    var n = parseInt(String(el.textContent || '').replace(/[^\d-]/g, ''), 10);
    return Number.isFinite(n) ? n : 0;
  }

  function readPurityCounts() {
    // Parse percentages/counts from the Assay Purity Breakdown DOM block cleanly
    var section = document.getElementById('dashboard-purity-card');
    if (!section) return [0, 0, 0];
    var texts = Array.prototype.map.call(section.querySelectorAll('[data-purity-count]'), function (el) {
      var m = String(el.textContent || '').match(/\((\d+)\s*pcs/i);
      return m ? parseInt(m[1], 10) : 0;
    });
    return texts.length === 3 ? texts : [0, 0, 0];
  }

  function ensureCharts() {
    if (!window.Chart) return;

    var pipeCanvas = document.getElementById('chart-workflow-pipeline');
    if (pipeCanvas && !pipelineChart) {
      var ctx1 = pipeCanvas.getContext('2d');
      pipelineChart = new window.Chart(ctx1, {
        type: 'bar',
        data: {
          labels: ['Pending Img', 'Img Verified', 'Batches', 'Tags Gen', 'Bills Gen', 'Pending Deliv', 'Completed'],
          datasets: [{
            label: 'Active Jobs',
            data: [0, 0, 0, 0, 0, 0, 0],
            backgroundColor: [
              'rgba(14, 165, 233, 0.85)',
              'rgba(20, 184, 166, 0.85)',
              'rgba(6, 182, 212, 0.85)',
              'rgba(99, 102, 241, 0.85)',
              'rgba(139, 92, 246, 0.85)',
              'rgba(217, 119, 6, 0.85)',
              'rgba(5, 150, 105, 0.90)'
            ],
            borderRadius: 8,
            borderSkipped: false,
            barPercentage: 0.62
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 420 },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0B101B',
              titleColor: '#F3D382',
              bodyColor: '#F8FAFC',
              borderColor: 'rgba(212, 168, 83, 0.4)',
              borderWidth: 1,
              padding: 10,
              cornerRadius: 10
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: '#64748B', font: { family: "'Inter', sans-serif", size: 11, weight: '600' } }
            },
            y: {
              beginAtZero: true,
              ticks: { precision: 0, color: '#64748B', font: { family: "'JetBrains Mono', monospace", size: 11 } },
              grid: { color: 'rgba(214, 211, 209, 0.45)', borderDash: [4, 4] }
            }
          }
        }
      });
    }

    var purityCanvas = document.getElementById('chart-purity-mix');
    if (purityCanvas && !purityChart) {
      var ctx2 = purityCanvas.getContext('2d');
      purityChart = new window.Chart(ctx2, {
        type: 'doughnut',
        data: {
          labels: ['22K 916 Gold', '18K 750 Gold', '24K 999 Fine'],
          datasets: [{
            data: [1, 0, 0],
            backgroundColor: ['#B68324', '#F3D382', '#0B101B'],
            borderColor: '#FFFFFF',
            borderWidth: 3,
            hoverOffset: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '68%',
          animation: { duration: 420 },
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                boxWidth: 10,
                boxHeight: 10,
                usePointStyle: true,
                pointStyle: 'circle',
                padding: 14,
                color: '#334155',
                font: { family: "'Inter', sans-serif", size: 11, weight: '600' }
              }
            },
            tooltip: {
              backgroundColor: '#0B101B',
              titleColor: '#F3D382',
              bodyColor: '#F8FAFC',
              borderColor: 'rgba(212, 168, 83, 0.4)',
              borderWidth: 1,
              padding: 10,
              cornerRadius: 10
            }
          }
        }
      });
    }
  }

  function refreshChartData() {
    document.querySelectorAll('[data-sync-from]').forEach(function (el) {
      var srcId = el.getAttribute('data-sync-from');
      var src = srcId ? document.getElementById(srcId) : null;
      if (src) el.textContent = src.textContent;
    });

    ensureCharts();
    if (pipelineChart) {
      var pipeData = [
        readInt('wf-cnt-pending-img'),
        readInt('wf-cnt-img-verified'),
        readInt('wf-cnt-batches'),
        readInt('wf-cnt-tags'),
        readInt('wf-cnt-bills'),
        readInt('wf-cnt-pending-deliv'),
        readInt('wf-cnt-completed')
      ];
      pipelineChart.data.datasets[0].data = pipeData;
      pipelineChart.update('none');
    }

    if (purityChart) {
      var mix = readPurityCounts();
      var sum = mix[0] + mix[1] + mix[2];
      if (sum > 0) {
        purityChart.data.datasets[0].data = mix;
        purityChart.data.datasets[0].backgroundColor = ['#B68324', '#F3D382', '#0B101B'];
      } else {
        purityChart.data.datasets[0].data = [1, 1, 1];
        purityChart.data.datasets[0].backgroundColor = ['#E8E1D3', '#F4F0E8', '#D5CCB9'];
      }
      purityChart.update('none');
    }
  }

  function scheduleSync() {
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(refreshChartData, 140);
  }

  function init() {
    refreshChartData();
    var target = document.getElementById('view-dashboard');
    if (target && window.MutationObserver) {
      new MutationObserver(scheduleSync).observe(target, {
        childList: true,
        subtree: true,
        characterData: true
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  window.addEventListener('load', refreshChartData);
})();
