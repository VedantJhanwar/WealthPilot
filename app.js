/**
 * WealthPilot — Application Controller
 * Manages UI state, chart rendering, and user interactions
 */

(function () {
    'use strict';

    /* ─── State ─── */
    let currentStep = 1;
    const TOTAL_STEPS = 4;
    let selectedRisk = 'moderate';
    let engineResults = null;
    let engine = null;
    const chartInstances = {};

    /* ─── Chart.js Global Defaults ─── */
    Chart.defaults.color = '#6b7280';
    Chart.defaults.borderColor = 'rgba(255,255,255,0.025)';
    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.font.size = 11;
    Chart.defaults.plugins.legend.display = false;
    Chart.defaults.animation.duration = 1200;
    Chart.defaults.animation.easing = 'easeOutQuart';

    /* ─── DOM References ─── */
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    /* ═══════════════════════════════════
       WIZARD LOGIC
       ═══════════════════════════════════ */

    function initWizard() {
        // Identity card selection (Step 3)
        $$('.identity-card').forEach(card => {
            card.addEventListener('click', () => {
                $$('.identity-card').forEach(c => c.classList.remove('selected'));
                card.classList.add('selected');
                const risk = card.dataset.risk;
                // Map 'growth' to 'moderate' for the engine
                selectedRisk = risk === 'growth' ? 'moderate' : risk;
            });
        });

        // Gut check reactions (Step 3)
        document.addEventListener('click', (e) => {
            const react = e.target.closest('.scenario-react');
            if (react) {
                $$('.scenario-react').forEach(r => r.classList.remove('selected'));
                react.classList.add('selected');
            }
        });

        // Add goal
        $('#addGoalBtn').addEventListener('click', addGoalRow);

        // Remove goal (delegated from card-based layout)
        $('#goalsList').addEventListener('click', (e) => {
            if (e.target.classList.contains('btn-remove-goal')) {
                const cards = $$('.goal-card-input');
                if (cards.length > 1) {
                    e.target.closest('.goal-card-input').remove();
                    renumberGoalCards();
                }
            }
        });

        // Custom stepper buttons (delegated)
        document.addEventListener('click', (e) => {
            const btn = e.target.closest('.btn-step');
            if (!btn) return;

            const stepper = btn.closest('.input-stepper');
            const input = stepper.querySelector('input[type="number"]');
            const step = Number(btn.dataset.step) || 1000;
            const min = Number(input.min) || 0;
            const max = input.max ? Number(input.max) : Infinity;
            let val = Number(input.value) || 0;

            if (btn.classList.contains('btn-step-plus')) {
                val = Math.min(max, val + step);
            } else {
                val = Math.max(min, val - step);
            }
            input.value = val;
            input.dispatchEvent(new Event('input', { bubbles: true }));

            // Pulse animation on button
            btn.classList.add('pulse');
            setTimeout(() => btn.classList.remove('pulse'), 350);

            // Flash animation on value
            input.classList.remove('value-flash');
            void input.offsetWidth; // reflow to restart animation
            input.classList.add('value-flash');
            setTimeout(() => input.classList.remove('value-flash'), 300);
        });

        // Navigation
        $('#btnNext').addEventListener('click', nextStep);
        $('#btnPrev').addEventListener('click', prevStep);
    }

    function renumberGoalCards() {
        $$('.goal-card-input').forEach((card, i) => {
            const num = card.querySelector('.goal-card-number');
            if (num) num.textContent = i + 1;
        });
    }

    function addGoalRow() {
        const count = $$('.goal-card-input').length + 1;
        const card = document.createElement('div');
        card.className = 'goal-card-input';
        card.innerHTML = `
          <div class="goal-card-header">
            <span class="goal-card-number">${count}</span>
            <button class="btn-remove-goal" title="Remove goal">×</button>
          </div>
          <div class="form-group">
            <label>Goal Name</label>
            <input type="text" class="goal-name" placeholder="e.g. New Car">
          </div>
          <div class="goal-card-row">
            <div class="form-group">
              <label>Target Amount (₹)</label>
              <div class="input-stepper">
                <button type="button" class="btn-step btn-step-minus" data-step="1000">−</button>
                <input type="number" class="goal-amount" placeholder="e.g. 500000" min="0" step="1000">
                <button type="button" class="btn-step btn-step-plus" data-step="1000">+</button>
              </div>
            </div>
            <div class="form-group">
              <label>Timeline (Years)</label>
              <div class="input-stepper">
                <button type="button" class="btn-step btn-step-minus" data-step="1">−</button>
                <input type="number" class="goal-years" value="3" min="1" max="50" step="1">
                <button type="button" class="btn-step btn-step-plus" data-step="1">+</button>
              </div>
            </div>
          </div>
        `;
        $('#goalsList').appendChild(card);
    }

    function nextStep() {
        if (currentStep === TOTAL_STEPS) {
            generateDashboard();
            return;
        }
        currentStep++;
        updateWizardUI();
    }

    function prevStep() {
        if (currentStep <= 1) return;
        currentStep--;
        updateWizardUI();
    }

    function updateWizardUI() {
        // Steps
        $$('.wizard-step').forEach(s => s.classList.remove('active'));
        $(`.wizard-step[data-step="${currentStep}"]`).classList.add('active');

        // Dots
        $$('.step-dot').forEach(dot => {
            const s = Number(dot.dataset.step);
            dot.classList.remove('active', 'completed');
            if (s === currentStep) dot.classList.add('active');
            else if (s < currentStep) dot.classList.add('completed');
        });

        // Lines
        $$('.step-line').forEach(line => {
            const l = Number(line.dataset.line);
            line.classList.toggle('completed', l < currentStep);
        });

        // Buttons
        $('#btnPrev').style.visibility = currentStep === 1 ? 'hidden' : 'visible';
        $('#btnNext').textContent = currentStep === TOTAL_STEPS ? 'Generate Blueprint →' : 'Continue →';
    }

    /* ═══════════════════════════════════
       PROCESSING ANIMATION
       ═══════════════════════════════════ */

    async function showProcessing() {
        $('#wizardOverlay').style.display = 'none';
        const screen = $('#processingScreen');
        screen.style.display = 'flex';
        const bar = $('#processingBarFill');
        const text = $('#processingText');

        const stages = [
            { pct: 15, msg: 'Analyzing financial structure...' },
            { pct: 35, msg: 'Building projection models...' },
            { pct: 55, msg: 'Running multi-scenario simulations...' },
            { pct: 75, msg: 'Computing optimal allocation...' },
            { pct: 90, msg: 'Generating AI insights...' },
            { pct: 100, msg: 'Ready' }
        ];

        for (const stage of stages) {
            bar.style.width = stage.pct + '%';
            text.textContent = stage.msg;
            await sleep(500 + Math.random() * 300);
        }

        await sleep(400);
        screen.style.display = 'none';
        $('#dashboard').style.display = 'block';
    }

    function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

    /* ═══════════════════════════════════
       GENERATE DASHBOARD
       ═══════════════════════════════════ */

    async function generateDashboard() {
        // Collect inputs
        const inputs = {
            salary: Number($('#inputSalary').value) || 100000,
            increment: Number($('#inputIncrement').value) || 10,
            age: Number($('#inputAge').value) || 28,
            riskProfile: selectedRisk,
            expenses: Number($('#inputExpenses').value) || 45000,
            goals: collectGoals()
        };

        // Processing animation
        await showProcessing();

        // Run engine
        engine = new WealthEngine(inputs);
        engineResults = engine.computeAll();

        // Render all sections
        renderProfileBadge(inputs.riskProfile);
        renderSummary(engineResults.summary, engineResults.emergencyFund);
        renderIncomeExpenseCharts(engineResults.incomeProjection, engineResults.expenseProjection);
        renderNetWorthChart(engineResults.netWorth);
        renderAllocation(engineResults.allocation);
        renderSIPPlan(engineResults.sipPlan);
        renderRetirement(engineResults.retirement);
        renderGoals(engineResults.goals);
        initWhatIf();
        renderRisks(engineResults.behavioralRisks);
        renderExplanations(engineResults.explanations);

        // Reconfigure button
        $('#reconfigureBtn').addEventListener('click', () => {
            $('#dashboard').style.display = 'none';
            $('#wizardOverlay').style.display = 'flex';
            currentStep = 1;
            updateWizardUI();
            destroyAllCharts();
        });
    }

    function collectGoals() {
        return Array.from($$('.goal-card-input')).map(card => ({
            name: card.querySelector('.goal-name').value || 'Goal',
            amount: Number(card.querySelector('.goal-amount').value) || 0,
            years: Number(card.querySelector('.goal-years').value) || 5
        })).filter(g => g.amount > 0);
    }

    function destroyAllCharts() {
        Object.values(chartInstances).forEach(c => c && c.destroy());
        Object.keys(chartInstances).forEach(k => delete chartInstances[k]);
    }

    /* ═══════════════════════════════════
       RENDERING: Summary
       ═══════════════════════════════════ */

    function renderProfileBadge(profile) {
        const badge = $('#profileBadge');
        badge.textContent = profile;
        badge.className = `profile-badge ${profile}`;
    }

    function renderSummary(summary, emergency) {
        const grid = $('#summaryGrid');
        const fmt = (n) => engine.formatCurrency(n);
        const scoreColor = summary.healthScore >= 70 ? 'positive' : summary.healthScore >= 45 ? 'neutral' : 'negative';

        grid.innerHTML = `
      <div class="metric-card">
        <div class="metric-icon">💰</div>
        <div class="metric-value ${summary.monthlySavings >= 0 ? 'positive' : 'negative'}">${fmt(summary.monthlySavings)}</div>
        <div class="metric-label">Monthly Savings</div>
        <div class="metric-sub">${summary.savingsRate}% of income</div>
      </div>
      <div class="metric-card">
        <div class="metric-icon">📊</div>
        <div class="metric-value neutral">${fmt(summary.investableMonthly)}</div>
        <div class="metric-label">Investable Surplus / mo</div>
        <div class="metric-sub">${fmt(summary.investableMonthly * 12)} / year</div>
      </div>
      <div class="metric-card">
        <div class="metric-icon">🏦</div>
        <div class="metric-value neutral">${fmt(summary.annualIncome)}</div>
        <div class="metric-label">Annual Income</div>
        <div class="metric-sub">${fmt(summary.annualExpenses)} annual expenses</div>
      </div>
      <div class="metric-card">
        <div class="metric-icon">🛡️</div>
        <div class="metric-value neutral">${fmt(emergency.targetAmount)}</div>
        <div class="metric-label">Emergency Fund Target</div>
        <div class="metric-sub">${emergency.targetMonths} months of expenses · ${emergency.monthsToFund === Infinity ? '∞' : emergency.monthsToFund} months to build</div>
      </div>
      <div class="metric-card">
        <div class="metric-icon">⏳</div>
        <div class="metric-value neutral">${summary.yearsToRetirement}</div>
        <div class="metric-label">Years to Retirement</div>
        <div class="metric-sub">Target age: 60</div>
      </div>
      <div class="metric-card">
        <div class="metric-icon">❤️</div>
        <div class="health-score-ring">
          <svg viewBox="0 0 36 36">
            <circle class="ring-bg" cx="18" cy="18" r="15.9" stroke-dasharray="100 100" stroke-dashoffset="0"></circle>
            <circle class="ring-fill" cx="18" cy="18" r="15.9" stroke-dasharray="${summary.healthScore} ${100 - summary.healthScore}" stroke-dashoffset="0"></circle>
          </svg>
          <span class="health-score-number ${scoreColor}">${summary.healthScore}</span>
        </div>
        <div class="metric-label">Financial Health Score</div>
      </div>
    `;
    }

    /* ═══════════════════════════════════
       RENDERING: Charts
       ═══════════════════════════════════ */

    function getChartColors() {
        return {
            conservative: '#ff9f43',
            base: '#00e5a0',
            optimistic: '#5b7fff',
            modified: '#a78bfa'
        };
    }

    function createLineDatasets(data, colors) {
        return [
            {
                label: 'Conservative',
                data: data.conservative,
                borderColor: colors.conservative,
                backgroundColor: colors.conservative + '18',
                fill: false,
                tension: 0.35,
                pointRadius: 0,
                pointHoverRadius: 4,
                borderWidth: 2
            },
            {
                label: 'Base Case',
                data: data.base,
                borderColor: colors.base,
                backgroundColor: colors.base + '22',
                fill: false,
                tension: 0.35,
                pointRadius: 0,
                pointHoverRadius: 4,
                borderWidth: 2.5
            },
            {
                label: 'Optimistic',
                data: data.optimistic,
                borderColor: colors.optimistic,
                backgroundColor: colors.optimistic + '18',
                fill: false,
                tension: 0.35,
                pointRadius: 0,
                pointHoverRadius: 4,
                borderWidth: 2
            }
        ];
    }

    function lineChartOptions(yCallback) {
        return {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: {
                        maxTicksLimit: 8,
                        font: { size: 10 }
                    }
                },
                y: {
                    grid: { color: 'rgba(255,255,255,0.02)' },
                    ticks: {
                        callback: yCallback || ((v) => fmtShort(v)),
                        font: { size: 10 }
                    }
                }
            },
            plugins: {
                tooltip: {
                    backgroundColor: 'rgba(2,3,4,0.95)',
                    titleColor: '#e2e4ea',
                    bodyColor: '#6b7280',
                    borderColor: 'rgba(255,255,255,0.06)',
                    borderWidth: 1,
                    padding: 12,
                    cornerRadius: 6,
                    callbacks: {
                        label: (ctx) => `${ctx.dataset.label}: ${fmtFull(ctx.raw)}`
                    }
                }
            }
        };
    }

    function fmtShort(n) {
        if (n >= 10000000) return '₹' + (n / 10000000).toFixed(1) + 'Cr';
        if (n >= 100000) return '₹' + (n / 100000).toFixed(1) + 'L';
        if (n >= 1000) return '₹' + (n / 1000).toFixed(0) + 'K';
        return '₹' + n;
    }

    function fmtFull(n) {
        return '₹' + Math.round(n).toLocaleString('en-IN');
    }

    function renderIncomeExpenseCharts(income, expense) {
        const colors = getChartColors();

        // Filter labels for readability (show every 5 years)
        const labels = income.labels;

        chartInstances.income = new Chart($('#chartIncome'), {
            type: 'line',
            data: { labels, datasets: createLineDatasets(income, colors) },
            options: lineChartOptions()
        });

        chartInstances.expense = new Chart($('#chartExpense'), {
            type: 'line',
            data: { labels, datasets: createLineDatasets(expense, colors) },
            options: lineChartOptions()
        });
    }

    function renderNetWorthChart(netWorth) {
        const colors = getChartColors();
        chartInstances.netWorth = new Chart($('#chartNetWorth'), {
            type: 'line',
            data: {
                labels: netWorth.labels,
                datasets: [
                    ...createLineDatasets(netWorth, colors).map((ds, i) => ({
                        ...ds,
                        fill: i === 1 ? { target: 'origin', above: 'rgba(0, 229, 160, 0.06)' } : false
                    }))
                ]
            },
            options: lineChartOptions()
        });
    }

    /* ═══════════════════════════════════
       RENDERING: Allocation
       ═══════════════════════════════════ */

    function renderAllocation(allocation) {
        const colorMap = {
            equity: '#dc2626', debt: '#ffffff', hybrid: '#9ca3af', gold: '#fbbf24', cash: '#6b7280'
        };
        const returnMap = { equity: '~12%', debt: '~7%', hybrid: '~9%', gold: '~8%', cash: '~4%' };
        const labelMap = {
            equity: 'Equity', debt: 'Debt / Fixed Income', hybrid: 'Hybrid / Balanced',
            gold: 'Gold / Commodities', cash: 'Cash / Liquid'
        };

        const entries = Object.entries(allocation).filter(([_, v]) => v > 0);
        const labels = entries.map(([k]) => labelMap[k] || k);
        const values = entries.map(([_, v]) => v);
        const colors = entries.map(([k]) => colorMap[k]);

        chartInstances.allocation = new Chart($('#chartAllocation'), {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{
                    data: values,
                    backgroundColor: colors,
                    borderColor: 'rgba(0,0,0,0.9)',
                    borderWidth: 2,
                    hoverBorderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                cutout: '70%',
                plugins: {
                    tooltip: {
                        backgroundColor: 'rgba(2,3,4,0.95)',
                        titleColor: '#e2e4ea',
                        bodyColor: '#6b7280',
                        borderColor: 'rgba(255,255,255,0.06)',
                        borderWidth: 1,
                        padding: 12,
                        cornerRadius: 6,
                        callbacks: {
                            label: (ctx) => `${ctx.label}: ${ctx.raw}%`
                        }
                    }
                }
            }
        });

        // Details
        const details = $('#allocationDetails');
        details.innerHTML = entries.map(([k, v]) => `
      <div class="alloc-bar">
        <div class="alloc-color" style="background:${colorMap[k]}"></div>
        <div class="alloc-info">
          <div class="alloc-name">${labelMap[k]}</div>
          <div class="alloc-meta">Expected return: ${returnMap[k]}</div>
        </div>
        <div class="alloc-pct" style="color:${colorMap[k]}">${v}%</div>
        <div class="alloc-bar-track">
          <div class="alloc-bar-fill" style="width:${v}%;background:${colorMap[k]}"></div>
        </div>
      </div>
    `).join('');
    }

    /* ═══════════════════════════════════
       RENDERING: SIP Plan
       ═══════════════════════════════════ */

    function renderSIPPlan(sip) {
        // Summary metrics
        $('#sipSummary').innerHTML = `
      <div class="sip-metric"><div class="sip-val">${engine.formatCurrency(sip.monthlySIP)}</div><div class="sip-label">Starting Monthly SIP</div></div>
      <div class="sip-metric"><div class="sip-val">${sip.annualStepUp}%</div><div class="sip-label">Annual Step-Up</div></div>
      <div class="sip-metric"><div class="sip-val">${engine.formatLargeAmount(sip.projectedCorpus)}</div><div class="sip-label">Projected Corpus</div></div>
      <div class="sip-metric"><div class="sip-val">${engine.formatLargeAmount(sip.totalGains)}</div><div class="sip-label">Estimated Gains</div></div>
      <div class="sip-metric"><div class="sip-val">${sip.weightedReturn}%</div><div class="sip-label">Weighted Expected Return</div></div>
    `;

        // Chart: invested vs corpus
        const labels = sip.yearlyData.map(d => `Yr ${d.year}`);
        const invested = sip.yearlyData.map(d => d.totalInvested);
        const corpus = sip.yearlyData.map(d => d.corpus);

        chartInstances.sipGrowth = new Chart($('#chartSipGrowth'), {
            type: 'line',
            data: {
                labels,
                datasets: [
                    {
                        label: 'Total Invested',
                        data: invested,
                        borderColor: '#8892a6',
                        backgroundColor: 'rgba(136,146,166,0.08)',
                        fill: true,
                        tension: 0.3,
                        pointRadius: 0,
                        borderWidth: 1.5,
                        borderDash: [4, 4]
                    },
                    {
                        label: 'Corpus Value',
                        data: corpus,
                        borderColor: '#00e5a0',
                        backgroundColor: 'rgba(0,229,160,0.08)',
                        fill: true,
                        tension: 0.3,
                        pointRadius: 0,
                        borderWidth: 2
                    }
                ]
            },
            options: {
                ...lineChartOptions(),
                plugins: {
                    ...lineChartOptions().plugins,
                    legend: { display: false }
                }
            }
        });

        // Table (show select years)
        const tbody = $('#sipTable').querySelector('tbody');
        const showYears = sip.yearlyData.filter((_, i) => i < 5 || (i + 1) % 5 === 0);
        tbody.innerHTML = showYears.map(d => `
      <tr>
        <td>Year ${d.year} (Age ${d.age})</td>
        <td>${engine.formatCurrency(d.monthlySIP)}</td>
        <td>${engine.formatLargeAmount(d.totalInvested)}</td>
        <td>${engine.formatLargeAmount(d.corpus)}</td>
        <td class="gains">+${engine.formatLargeAmount(d.gains)}</td>
      </tr>
    `).join('');
    }

    /* ═══════════════════════════════════
       RENDERING: Retirement
       ═══════════════════════════════════ */

    function renderRetirement(ret) {
        const statusClass = ret.onTrack ? 'positive' : 'negative';
        const statusText = ret.onTrack ? '✓ On Track' : '⚠ Gap Exists';

        $('#retirementMetrics').innerHTML = `
      <div class="sip-metric"><div class="sip-val">${engine.formatLargeAmount(ret.targetCorpus)}</div><div class="sip-label">Target Corpus (25x Rule)</div></div>
      <div class="sip-metric"><div class="sip-val">${engine.formatLargeAmount(ret.projectedBase)}</div><div class="sip-label">Projected (Base Case)</div></div>
      <div class="sip-metric"><div class="sip-val ${statusClass}" style="color:${ret.onTrack ? 'var(--success)' : 'var(--danger)'}">${statusText}</div><div class="sip-label">${ret.onTrack ? 'Surplus: ' + engine.formatLargeAmount(ret.projectedBase - ret.targetCorpus) : 'Gap: ' + engine.formatLargeAmount(ret.gap)}</div></div>
      <div class="sip-metric"><div class="sip-val">${engine.formatCurrency(ret.monthlyPension)}</div><div class="sip-label">Projected Monthly Income (4% rule)</div></div>
      <div class="sip-metric"><div class="sip-val">${ret.retirementYears} yrs</div><div class="sip-label">Retirement Runway</div></div>
    `;

        if (ret.targetCorpus > 0) {
            const nw = engineResults.netWorth;
            const targetLine = nw.labels.map(() => ret.targetCorpus);

            chartInstances.retirement = new Chart($('#chartRetirement'), {
                type: 'line',
                data: {
                    labels: nw.labels,
                    datasets: [
                        ...createLineDatasets(nw, getChartColors()),
                        {
                            label: 'Target Corpus',
                            data: targetLine,
                            borderColor: '#ff5757',
                            borderWidth: 2,
                            borderDash: [8, 4],
                            pointRadius: 0,
                            fill: false,
                            tension: 0
                        }
                    ]
                },
                options: lineChartOptions()
            });
        }
    }

    /* ═══════════════════════════════════
       RENDERING: Goals
       ═══════════════════════════════════ */

    function renderGoals(goals) {
        const grid = $('#goalsGrid');
        if (!goals.length) {
            grid.innerHTML = '<div class="glass-card" style="text-align:center;color:var(--text-muted);">No financial goals defined. Reconfigure to add goals.</div>';
            return;
        }

        grid.innerHTML = goals.map(g => {
            const barClass = g.funded >= 80 ? 'on-track' : g.funded >= 50 ? 'at-risk' : 'behind';
            return `
        <div class="goal-card">
          <div class="goal-header">
            <div class="goal-name">${g.name}</div>
            <div class="goal-timeline">${g.years} year${g.years > 1 ? 's' : ''}</div>
          </div>
          <div class="goal-progress-bar">
            <div class="goal-progress-fill ${barClass}" style="width:${Math.min(100, g.funded)}%"></div>
          </div>
          <div class="goal-stats">
            <span>Target: ${engine.formatLargeAmount(g.targetAmount)}</span>
            <span class="goal-pct">${g.funded}% funded</span>
          </div>
          <div class="goal-stats" style="margin-top:6px">
            <span>SIP: ${engine.formatCurrency(g.monthlySIP)}/mo</span>
            <span>Projected: ${engine.formatLargeAmount(g.projectedCorpus)}</span>
          </div>
        </div>
      `;
        }).join('');
    }

    /* ═══════════════════════════════════
       RENDERING: What-If Simulator
       ═══════════════════════════════════ */

    function initWhatIf() {
        const scenarioSelect = $('#whatifScenario');
        const paramInput = $('#whatifParam');
        const paramLabel = $('#whatifParamLabel');

        const paramMeta = {
            jobLoss: { label: 'Duration (months)', default: 6 },
            emergencyExpense: { label: 'Expense Amount (₹)', default: 500000 },
            differentIncrement: { label: 'New Increment (%)', default: 5 },
            earlyRetirement: { label: 'Retirement Age', default: 50 },
            marketCrash: { label: 'Market Drop (%)', default: 30 }
        };

        scenarioSelect.addEventListener('change', () => {
            const meta = paramMeta[scenarioSelect.value];
            paramLabel.textContent = meta.label;
            paramInput.value = meta.default;
        });

        $('#whatifRun').addEventListener('click', runWhatIfSimulation);

        // Initial what-if chart placeholder
        runWhatIfSimulation();
    }

    function runWhatIfSimulation() {
        const scenario = {
            type: $('#whatifScenario').value,
            param: $('#whatifParam').value
        };

        const result = engine.runWhatIf(scenario);
        if (!result) return;

        // Destroy old chart
        if (chartInstances.whatif) chartInstances.whatif.destroy();

        const colors = getChartColors();
        chartInstances.whatif = new Chart($('#chartWhatIf'), {
            type: 'line',
            data: {
                labels: result.original.labels,
                datasets: [
                    {
                        label: 'Original Plan (Base)',
                        data: result.original.base,
                        borderColor: colors.base,
                        backgroundColor: 'transparent',
                        tension: 0.35,
                        pointRadius: 0,
                        borderWidth: 2
                    },
                    {
                        label: 'Modified Scenario (Base)',
                        data: result.modified.base,
                        borderColor: colors.modified,
                        backgroundColor: 'rgba(167,139,250,0.08)',
                        fill: true,
                        tension: 0.35,
                        pointRadius: 0,
                        borderWidth: 2.5,
                        borderDash: [6, 3]
                    }
                ]
            },
            options: {
                ...lineChartOptions(),
                plugins: {
                    ...lineChartOptions().plugins,
                    legend: {
                        display: true,
                        labels: {
                            color: '#8892a6',
                            usePointStyle: true,
                            pointStyle: 'line',
                            padding: 20,
                            font: { size: 11 }
                        }
                    }
                }
            }
        });

        // Impact text
        const impact = $('#whatifImpact');
        impact.style.display = 'block';
        impact.innerHTML = `<strong>${result.label}</strong><br>${result.impactText}`;
    }

    /* ═══════════════════════════════════
       RENDERING: Risks & AI
       ═══════════════════════════════════ */

    function renderRisks(risks) {
        const grid = $('#risksGrid');
        if (!risks.length) {
            grid.innerHTML = `
      <div class="risk-alert-empty">
        <div class="risk-alert-check">✓</div>
        <div class="risk-alert-empty-title">No significant risks detected</div>
        <div class="risk-alert-empty-desc">Your financial structure appears well-balanced. Keep monitoring as your situation evolves.</div>
      </div>`;
            return;
        }

        const severityOrder = { critical: 0, warning: 1, info: 2 };
        const sorted = [...risks].sort((a, b) => (severityOrder[a.severity] || 2) - (severityOrder[b.severity] || 2));

        grid.innerHTML = `
      <div class="risk-alert-count">${sorted.length} risk${sorted.length !== 1 ? 's' : ''} identified</div>
      ${sorted.map((r, i) => `
      <div class="risk-alert risk-alert-${r.severity}">
        <div class="risk-alert-left">
          <div class="risk-alert-num">${String(i + 1).padStart(2, '0')}</div>
          <div class="risk-alert-severity-bar"></div>
        </div>
        <div class="risk-alert-body">
          <div class="risk-alert-top">
            <span class="risk-alert-icon">${r.icon}</span>
            <span class="risk-alert-badge ${r.severity}">${r.severity}</span>
          </div>
          <div class="risk-alert-title">${r.title}</div>
          <div class="risk-alert-msg">${r.message}</div>
          <div class="risk-alert-rec">
            <span class="risk-alert-rec-label">→ Recommendation</span>
            ${r.recommendation}
          </div>
        </div>
      </div>`).join('')}`;
    }

    function renderExplanations(exp) {
        const grid = $('#explanationGrid');

        const icons = ['❤️', '📊', '🏖️', '⚡'];
        const sections = [
            {
                icon: icons[0],
                title: 'Financial Health',
                assessment: exp.financialHealth.assessment,
                body: exp.financialHealth.detail
            },
            {
                icon: icons[1],
                title: 'Allocation Rationale',
                assessment: exp.allocationRationale.summary,
                body: exp.allocationRationale.detail,
                footer: exp.allocationRationale.expectedReturn
            },
            {
                icon: icons[2],
                title: 'Retirement Outlook',
                assessment: exp.retirementOutlook.summary,
                body: exp.retirementOutlook.detail,
                action: exp.retirementOutlook.action
            },
            {
                icon: icons[3],
                title: 'Risk Analysis',
                assessment: exp.riskAnalysis.summary,
                body: exp.riskAnalysis.detail.replace(/\n/g, '<br>')
            }
        ];

        grid.innerHTML = sections.map(s => `
      <div class="analysis-panel">
        <div class="analysis-panel-header">
          <span class="analysis-panel-icon">${s.icon}</span>
          <span class="analysis-panel-title">${s.title}</span>
        </div>
        <div class="analysis-panel-assessment">${s.assessment}</div>
        <div class="analysis-panel-body">${s.body}</div>
        ${s.footer ? `<div class="analysis-panel-footer">${s.footer}</div>` : ''}
        ${s.action ? `<div class="analysis-panel-action">💡 ${s.action}</div>` : ''}
      </div>`).join('');

        // Trade-offs
        const tGrid = $('#tradeoffsGrid');
        tGrid.innerHTML = exp.tradeoffs.map(t => `
      <div class="tradeoff-card">
        <div class="tradeoff-card-title">${t.title}</div>
        <div class="tradeoff-card-body">${t.explanation}</div>
      </div>`).join('');
    }

    /* ═══════════════════════════════════
       SCROLL SPY (Dashboard Nav)
       ═══════════════════════════════════ */
    function initScrollSpy() {
        const sections = document.querySelectorAll('.dashboard-main .section');
        const navLinks = document.querySelectorAll('.nav-link');

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const id = entry.target.getAttribute('id');
                    navLinks.forEach(link => {
                        link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
                    });
                }
            });
        }, { threshold: 0.2, rootMargin: "-20% 0px -60% 0px" });

        sections.forEach(section => observer.observe(section));
    }

    /* ═══════════════════════════════════
       INIT
       ═══════════════════════════════════ */

    document.addEventListener('DOMContentLoaded', () => {
        initWizard();
        // Initialize scroll spy when dashboard is generated (conceptually), 
        // but since it's hidden initially, we can just attach it. 
        // Better to call it after dashboard generation, but calling it here is safe 
        // as long as elements exist (they do, just hidden).
        // Actually, elements are in DOM.
        initScrollSpy();
    });

})();
