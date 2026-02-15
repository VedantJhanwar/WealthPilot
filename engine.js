/**
 * WealthPilot — Adaptive Wealth Intelligence Engine
 * Core financial computation & projection system
 * 
 * DISCLAIMER: This is an educational simulation tool.
 * Not financial advice. Consult a certified financial advisor.
 */

class WealthEngine {
    constructor(inputs) {
        this.salary = Number(inputs.salary);
        this.increment = Number(inputs.increment) / 100;
        this.age = Number(inputs.age);
        this.riskProfile = inputs.riskProfile; // 'conservative', 'moderate', 'aggressive'
        this.expenses = Number(inputs.expenses);
        this.goals = inputs.goals || [];

        this.retirementAge = 60;
        this.lifeExpectancy = 85;
        this.yearsToRetirement = Math.max(0, this.retirementAge - this.age);
        this.projectionYears = Math.max(this.yearsToRetirement, 10);
        this.inflationBase = 0.06;

        // Scenario parameters: { incrementMultiplier, inflationMultiplier, returnMultiplier }
        this.scenarioParams = {
            conservative: { incrMult: 0.6, inflMult: 1.25, retMult: 0.80 },
            base: { incrMult: 1.0, inflMult: 1.00, retMult: 1.00 },
            optimistic: { incrMult: 1.4, inflMult: 0.80, retMult: 1.15 }
        };

        // Annual expected returns by asset class
        this.assetReturns = {
            equity: 0.12,
            debt: 0.07,
            hybrid: 0.09,
            gold: 0.08,
            cash: 0.04
        };

        // Base allocation templates by risk profile (%)
        this.allocationTemplates = {
            conservative: { equity: 15, debt: 45, hybrid: 25, gold: 10, cash: 5 },
            moderate: { equity: 40, debt: 25, hybrid: 20, gold: 10, cash: 5 },
            aggressive: { equity: 65, debt: 10, hybrid: 10, gold: 10, cash: 5 }
        };
    }

    /* ─── Public API ─── */

    computeAll() {
        const allocation = this._computeAllocation();
        const summary = this._computeSummary();
        const incomeProjection = this._projectIncome();
        const expenseProjection = this._projectExpenses();
        const netWorth = this._projectNetWorth(allocation);
        const sipPlan = this._computeSIPPlan(allocation);
        const retirement = this._computeRetirement(allocation);
        const emergencyFund = this._computeEmergencyFund();
        const goals = this._computeGoals(allocation);
        const behavioralRisks = this._detectBehavioralRisks(summary, allocation, retirement);
        const explanations = this._generateExplanations(summary, allocation, retirement, behavioralRisks);

        return {
            inputs: {
                salary: this.salary, increment: this.increment * 100,
                age: this.age, riskProfile: this.riskProfile,
                expenses: this.expenses, goals: this.goals
            },
            summary, incomeProjection, expenseProjection,
            netWorth, allocation, sipPlan, retirement,
            emergencyFund, goals, behavioralRisks, explanations
        };
    }

    runWhatIf(scenario) {
        // scenario: { type, param }
        // Returns { label, original, modified, impact }
        const original = this._projectNetWorth(this._computeAllocation());
        let modified, label, impactText;

        switch (scenario.type) {
            case 'jobLoss': {
                const months = Number(scenario.param) || 6;
                label = `Job loss for ${months} months`;
                modified = this._whatIfJobLoss(months);
                const finalDiff = original.base[original.base.length - 1] - modified.base[modified.base.length - 1];
                impactText = `Potential net worth reduction of ${this.formatLargeAmount(Math.abs(finalDiff))} over the projection period.`;
                break;
            }
            case 'emergencyExpense': {
                const amount = Number(scenario.param) || 500000;
                label = `Emergency expense of ${this.formatLargeAmount(amount)}`;
                modified = this._whatIfEmergency(amount);
                const finalDiff2 = original.base[original.base.length - 1] - modified.base[modified.base.length - 1];
                impactText = `One-time impact of ${this.formatLargeAmount(amount)}, compounding to ${this.formatLargeAmount(Math.abs(finalDiff2))} in lost growth.`;
                break;
            }
            case 'differentIncrement': {
                const newIncr = Number(scenario.param) || 5;
                label = `Annual increment changed to ${newIncr}%`;
                modified = this._whatIfDifferentIncrement(newIncr / 100);
                const finalDiff3 = modified.base[modified.base.length - 1] - original.base[original.base.length - 1];
                impactText = finalDiff3 >= 0
                    ? `Net worth increases by ${this.formatLargeAmount(finalDiff3)}.`
                    : `Net worth decreases by ${this.formatLargeAmount(Math.abs(finalDiff3))}.`;
                break;
            }
            case 'earlyRetirement': {
                const retAge = Number(scenario.param) || 50;
                label = `Retire at age ${retAge} instead of ${this.retirementAge}`;
                modified = this._whatIfEarlyRetirement(retAge);
                const origFinal = original.base[original.base.length - 1];
                const modFinal = modified.base[modified.base.length - 1];
                const diff = origFinal - modFinal;
                impactText = `Retiring ${this.retirementAge - retAge} years early reduces projected corpus by ${this.formatLargeAmount(Math.abs(diff))}.`;
                break;
            }
            case 'marketCrash': {
                const drop = Number(scenario.param) || 30;
                label = `Market correction of ${drop}% in year 3`;
                modified = this._whatIfMarketCrash(drop / 100);
                const finalDiff4 = original.base[original.base.length - 1] - modified.base[modified.base.length - 1];
                impactText = `Short-term portfolio drop of ${drop}%, resulting in ${this.formatLargeAmount(Math.abs(finalDiff4))} net impact after recovery.`;
                break;
            }
            default:
                return null;
        }

        return { label, original, modified, impactText };
    }

    /* ─── Summary ─── */

    _computeSummary() {
        const monthlySavings = this.salary - this.expenses;
        const savingsRate = this.salary > 0 ? (monthlySavings / this.salary) * 100 : 0;
        const annualIncome = this.salary * 12;
        const annualExpenses = this.expenses * 12;
        const expenseRatio = this.salary > 0 ? (this.expenses / this.salary) * 100 : 100;
        const investableMonthly = Math.max(0, monthlySavings);
        const healthScore = this._computeHealthScore(savingsRate, expenseRatio);

        return {
            monthlySavings, savingsRate: Math.round(savingsRate * 10) / 10,
            annualIncome, annualExpenses, expenseRatio: Math.round(expenseRatio * 10) / 10,
            investableMonthly, healthScore,
            yearsToRetirement: this.yearsToRetirement
        };
    }

    _computeHealthScore(savingsRate, expenseRatio) {
        let score = 0;

        // Savings rate (0-30 pts)
        if (savingsRate >= 40) score += 30;
        else if (savingsRate >= 30) score += 25;
        else if (savingsRate >= 20) score += 18;
        else if (savingsRate >= 10) score += 10;
        else score += 3;

        // Emergency fund feasibility (0-20 pts)
        const monthsToEmergency = this.expenses > 0 ? (this.salary - this.expenses) > 0 ? (this.expenses * 6) / (this.salary - this.expenses) : 999 : 0;
        if (monthsToEmergency <= 6) score += 20;
        else if (monthsToEmergency <= 12) score += 15;
        else if (monthsToEmergency <= 24) score += 8;
        else score += 2;

        // Age-appropriate investment capacity (0-25 pts)
        const yearsLeft = this.yearsToRetirement;
        if (yearsLeft >= 25 && savingsRate >= 20) score += 25;
        else if (yearsLeft >= 15 && savingsRate >= 25) score += 22;
        else if (yearsLeft >= 15) score += 15;
        else if (yearsLeft >= 5) score += 10;
        else score += 5;

        // Goal alignment (0-25 pts)
        if (this.goals.length > 0) {
            const totalGoalAmount = this.goals.reduce((s, g) => s + Number(g.amount), 0);
            const projectedSavings = (this.salary - this.expenses) * 12 * Math.min(...this.goals.map(g => Number(g.years)));
            const coverage = totalGoalAmount > 0 ? Math.min(projectedSavings / totalGoalAmount, 1) : 0;
            score += Math.round(coverage * 25);
        } else {
            score += 12; // Neutral if no goals set
        }

        return Math.min(100, Math.max(0, score));
    }

    /* ─── Projections ─── */

    _projectIncome() {
        const labels = [];
        const conservative = [], base = [], optimistic = [];
        for (let y = 0; y <= this.projectionYears; y++) {
            labels.push(`Age ${this.age + y}`);
            conservative.push(Math.round(this.salary * 12 * Math.pow(1 + this.increment * this.scenarioParams.conservative.incrMult, y)));
            base.push(Math.round(this.salary * 12 * Math.pow(1 + this.increment * this.scenarioParams.base.incrMult, y)));
            optimistic.push(Math.round(this.salary * 12 * Math.pow(1 + this.increment * this.scenarioParams.optimistic.incrMult, y)));
        }
        return { labels, conservative, base, optimistic };
    }

    _projectExpenses() {
        const labels = [];
        const conservative = [], base = [], optimistic = [];
        for (let y = 0; y <= this.projectionYears; y++) {
            labels.push(`Age ${this.age + y}`);
            conservative.push(Math.round(this.expenses * 12 * Math.pow(1 + this.inflationBase * this.scenarioParams.conservative.inflMult, y)));
            base.push(Math.round(this.expenses * 12 * Math.pow(1 + this.inflationBase * this.scenarioParams.base.inflMult, y)));
            optimistic.push(Math.round(this.expenses * 12 * Math.pow(1 + this.inflationBase * this.scenarioParams.optimistic.inflMult, y)));
        }
        return { labels, conservative, base, optimistic };
    }

    _projectNetWorth(allocation) {
        const labels = [];
        const conservative = [], base = [], optimistic = [];

        for (const scenario of ['conservative', 'base', 'optimistic']) {
            const sp = this.scenarioParams[scenario];
            const monthlyReturn = this._getWeightedReturn(allocation) * sp.retMult / 12;
            let corpus = 0;

            for (let y = 0; y <= this.projectionYears; y++) {
                labels.length <= y && labels.push(`Age ${this.age + y}`);
                const salaryAtYear = this.salary * Math.pow(1 + this.increment * sp.incrMult, y);
                const expensesAtYear = this.expenses * Math.pow(1 + this.inflationBase * sp.inflMult, y);
                const monthlySavings = Math.max(0, salaryAtYear - expensesAtYear);

                if (y === 0) {
                    corpus = monthlySavings * 12;
                } else {
                    for (let m = 0; m < 12; m++) {
                        corpus = corpus * (1 + monthlyReturn) + monthlySavings;
                    }
                }
                const arr = scenario === 'conservative' ? conservative : scenario === 'base' ? base : optimistic;
                arr.push(Math.round(corpus));
            }
        }
        return { labels, conservative, base, optimistic };
    }

    /* ─── Allocation ─── */

    _computeAllocation() {
        const base = { ...this.allocationTemplates[this.riskProfile] };
        return this._ageAdjust(base);
    }

    _ageAdjust(alloc) {
        // Gradually shift toward debt as age increases
        const ageShift = Math.max(0, this.age - 30) * 0.5; // 0.5% shift per year over 30
        if (ageShift > 0 && alloc.equity > 10) {
            const shift = Math.min(ageShift, alloc.equity - 10);
            alloc.equity = Math.round(alloc.equity - shift);
            alloc.debt = Math.round(alloc.debt + shift * 0.7);
            alloc.hybrid = Math.round(alloc.hybrid + shift * 0.3);
            // Normalize to 100
            const total = alloc.equity + alloc.debt + alloc.hybrid + alloc.gold + alloc.cash;
            if (total !== 100) {
                const diff = 100 - total;
                alloc.debt += diff;
            }
        }
        return alloc;
    }

    _getWeightedReturn(allocation) {
        return (
            (allocation.equity / 100) * this.assetReturns.equity +
            (allocation.debt / 100) * this.assetReturns.debt +
            (allocation.hybrid / 100) * this.assetReturns.hybrid +
            (allocation.gold / 100) * this.assetReturns.gold +
            (allocation.cash / 100) * this.assetReturns.cash
        );
    }

    /* ─── SIP Plan ─── */

    _computeSIPPlan(allocation) {
        const monthlySIP = Math.max(0, this.salary - this.expenses);
        const annualStepUp = this.increment * 100;
        const weightedReturn = this._getWeightedReturn(allocation);

        // Project SIP growth
        const yearlyData = [];
        let totalInvested = 0, totalCorpus = 0;
        let currentSIP = monthlySIP;

        for (let y = 1; y <= this.projectionYears; y++) {
            for (let m = 0; m < 12; m++) {
                totalInvested += currentSIP;
                totalCorpus = totalCorpus * (1 + weightedReturn / 12) + currentSIP;
            }
            yearlyData.push({
                year: y,
                age: this.age + y,
                monthlySIP: Math.round(currentSIP),
                totalInvested: Math.round(totalInvested),
                corpus: Math.round(totalCorpus),
                gains: Math.round(totalCorpus - totalInvested)
            });
            currentSIP *= (1 + this.increment); // step-up
        }

        // Allocation breakdown
        const byAssetClass = {};
        for (const [cls, pct] of Object.entries(allocation)) {
            byAssetClass[cls] = {
                percentage: pct,
                monthlySIP: Math.round(monthlySIP * pct / 100),
                projectedValue: Math.round(totalCorpus * pct / 100)
            };
        }

        return {
            monthlySIP: Math.round(monthlySIP),
            annualStepUp: Math.round(annualStepUp * 10) / 10,
            weightedReturn: Math.round(weightedReturn * 1000) / 10,
            projectedCorpus: Math.round(totalCorpus),
            totalInvested: Math.round(totalInvested),
            totalGains: Math.round(totalCorpus - totalInvested),
            byAssetClass,
            yearlyData
        };
    }

    /* ─── Retirement ─── */

    _computeRetirement(allocation) {
        if (this.yearsToRetirement <= 0) {
            return {
                targetCorpus: 0, projectedBase: 0, projectedConservative: 0,
                projectedOptimistic: 0, gap: 0, onTrack: true,
                monthlyAdditional: 0, retirementYears: this.lifeExpectancy - this.retirementAge,
                monthlyPension: 0
            };
        }
        // Target: 25x annual expenses at retirement, adjusted for inflation
        const expensesAtRetirement = this.expenses * 12 * Math.pow(1 + this.inflationBase, this.yearsToRetirement);
        const targetCorpus = expensesAtRetirement * 25;

        // Projected corpus from net worth projection
        const nw = this._projectNetWorth(allocation);
        const projectedBase = nw.base[nw.base.length - 1] || 0;
        const projectedConservative = nw.conservative[nw.conservative.length - 1] || 0;
        const projectedOptimistic = nw.optimistic[nw.optimistic.length - 1] || 0;

        const gap = Math.max(0, targetCorpus - projectedBase);
        const onTrack = projectedBase >= targetCorpus;

        // Monthly additional needed (simplified PMT equivalent)
        let monthlyAdditional = 0;
        if (gap > 0) {
            const r = this._getWeightedReturn(allocation) / 12;
            const n = this.yearsToRetirement * 12;
            if (r > 0) {
                monthlyAdditional = gap * r / (Math.pow(1 + r, n) - 1);
            } else {
                monthlyAdditional = gap / n;
            }
        }

        // Monthly pension from corpus (4% withdrawal rule)
        const monthlyPension = Math.round(projectedBase * 0.04 / 12);

        return {
            targetCorpus: Math.round(targetCorpus),
            projectedBase: Math.round(projectedBase),
            projectedConservative: Math.round(projectedConservative),
            projectedOptimistic: Math.round(projectedOptimistic),
            gap: Math.round(gap),
            onTrack,
            monthlyAdditional: Math.round(monthlyAdditional),
            retirementYears: this.lifeExpectancy - this.retirementAge,
            monthlyPension,
            expensesAtRetirement: Math.round(expensesAtRetirement)
        };
    }

    /* ─── Emergency Fund ─── */

    _computeEmergencyFund() {
        const recommended = { conservative: 9, moderate: 6, aggressive: 3 };
        const months = recommended[this.riskProfile] || 6;
        const target = this.expenses * months;
        const monthlySavings = Math.max(0, this.salary - this.expenses);
        const monthsToFund = monthlySavings > 0 ? Math.ceil(target / monthlySavings) : Infinity;

        return {
            targetMonths: months,
            targetAmount: Math.round(target),
            monthlySavings: Math.round(monthlySavings),
            monthsToFund,
            status: monthsToFund <= 12 ? 'achievable' : monthsToFund <= 24 ? 'moderate' : 'challenging'
        };
    }

    /* ─── Goals ─── */

    _computeGoals(allocation) {
        if (!this.goals.length) return [];
        const weightedReturn = this._getWeightedReturn(allocation);
        const monthlySavings = Math.max(0, this.salary - this.expenses);

        // Reserve 20% of savings for emergency fund buildup in year 1
        const investable = monthlySavings * 0.8;
        const totalGoalWeight = this.goals.reduce((s, g) => s + (1 / Math.max(1, Number(g.years))), 0);

        return this.goals.map(g => {
            const years = Number(g.years) || 5;
            const target = Number(g.amount) || 0;
            // Allocate proportionally (higher urgency = more allocation)
            const weight = (1 / Math.max(1, years)) / totalGoalWeight;
            const monthlySIPForGoal = investable * weight;
            // Project corpus for this goal
            let corpus = 0;
            const r = weightedReturn / 12;
            for (let m = 0; m < years * 12; m++) {
                corpus = corpus * (1 + r) + monthlySIPForGoal;
            }
            const funded = target > 0 ? Math.min(100, Math.round((corpus / target) * 100)) : 0;

            return {
                name: g.name,
                targetAmount: target,
                years,
                monthlySIP: Math.round(monthlySIPForGoal),
                projectedCorpus: Math.round(corpus),
                funded,
                onTrack: funded >= 80
            };
        });
    }

    /* ─── What-If Engines ─── */

    _whatIfJobLoss(months) {
        const allocation = this._computeAllocation();
        const labels = [];
        const conservative = [], base = [], optimistic = [];

        for (const scenario of ['conservative', 'base', 'optimistic']) {
            const sp = this.scenarioParams[scenario];
            const monthlyReturn = this._getWeightedReturn(allocation) * sp.retMult / 12;
            let corpus = 0;
            let monthCount = 0;

            for (let y = 0; y <= this.projectionYears; y++) {
                labels.length <= y && labels.push(`Age ${this.age + y}`);
                const salaryAtYear = this.salary * Math.pow(1 + this.increment * sp.incrMult, y);
                const expensesAtYear = this.expenses * Math.pow(1 + this.inflationBase * sp.inflMult, y);

                for (let m = 0; m < 12; m++) {
                    monthCount++;
                    if (monthCount <= months) {
                        // No income, still have expenses
                        corpus = corpus * (1 + monthlyReturn) - expensesAtYear / 12;
                    } else {
                        corpus = corpus * (1 + monthlyReturn) + Math.max(0, salaryAtYear / 12 - expensesAtYear / 12);
                    }
                }
                const arr = scenario === 'conservative' ? conservative : scenario === 'base' ? base : optimistic;
                arr.push(Math.round(Math.max(0, corpus)));
            }
        }
        return { labels, conservative, base, optimistic };
    }

    _whatIfEmergency(amount) {
        const allocation = this._computeAllocation();
        const labels = [];
        const conservative = [], base = [], optimistic = [];

        for (const scenario of ['conservative', 'base', 'optimistic']) {
            const sp = this.scenarioParams[scenario];
            const monthlyReturn = this._getWeightedReturn(allocation) * sp.retMult / 12;
            let corpus = 0;

            for (let y = 0; y <= this.projectionYears; y++) {
                labels.length <= y && labels.push(`Age ${this.age + y}`);
                const salaryAtYear = this.salary * Math.pow(1 + this.increment * sp.incrMult, y);
                const expensesAtYear = this.expenses * Math.pow(1 + this.inflationBase * sp.inflMult, y);
                const monthlySavings = Math.max(0, salaryAtYear / 12 - expensesAtYear / 12);

                for (let m = 0; m < 12; m++) {
                    corpus = corpus * (1 + monthlyReturn) + monthlySavings;
                }
                // Deduct emergency at end of year 1
                if (y === 1) corpus = Math.max(0, corpus - amount);
                const arr = scenario === 'conservative' ? conservative : scenario === 'base' ? base : optimistic;
                arr.push(Math.round(corpus));
            }
        }
        return { labels, conservative, base, optimistic };
    }

    _whatIfDifferentIncrement(newIncrement) {
        const allocation = this._computeAllocation();
        const labels = [];
        const conservative = [], base = [], optimistic = [];

        for (const scenario of ['conservative', 'base', 'optimistic']) {
            const sp = this.scenarioParams[scenario];
            const monthlyReturn = this._getWeightedReturn(allocation) * sp.retMult / 12;
            let corpus = 0;

            for (let y = 0; y <= this.projectionYears; y++) {
                labels.length <= y && labels.push(`Age ${this.age + y}`);
                const salaryAtYear = this.salary * Math.pow(1 + newIncrement * sp.incrMult, y);
                const expensesAtYear = this.expenses * Math.pow(1 + this.inflationBase * sp.inflMult, y);
                const monthlySavings = Math.max(0, salaryAtYear / 12 - expensesAtYear / 12);

                for (let m = 0; m < 12; m++) {
                    corpus = corpus * (1 + monthlyReturn) + monthlySavings;
                }
                const arr = scenario === 'conservative' ? conservative : scenario === 'base' ? base : optimistic;
                arr.push(Math.round(corpus));
            }
        }
        return { labels, conservative, base, optimistic };
    }

    _whatIfEarlyRetirement(retAge) {
        const allocation = this._computeAllocation();
        const yearsWorking = Math.max(0, retAge - this.age);
        const labels = [];
        const conservative = [], base = [], optimistic = [];

        for (const scenario of ['conservative', 'base', 'optimistic']) {
            const sp = this.scenarioParams[scenario];
            const monthlyReturn = this._getWeightedReturn(allocation) * sp.retMult / 12;
            let corpus = 0;

            for (let y = 0; y <= this.projectionYears; y++) {
                labels.length <= y && labels.push(`Age ${this.age + y}`);
                const salaryAtYear = this.salary * Math.pow(1 + this.increment * sp.incrMult, y);
                const expensesAtYear = this.expenses * Math.pow(1 + this.inflationBase * sp.inflMult, y);

                for (let m = 0; m < 12; m++) {
                    if (y < yearsWorking) {
                        corpus = corpus * (1 + monthlyReturn) + Math.max(0, salaryAtYear / 12 - expensesAtYear / 12);
                    } else {
                        // Retired: drawing expenses, only investment returns
                        corpus = corpus * (1 + monthlyReturn) - expensesAtYear / 12;
                    }
                }
                const arr = scenario === 'conservative' ? conservative : scenario === 'base' ? base : optimistic;
                arr.push(Math.round(Math.max(0, corpus)));
            }
        }
        return { labels, conservative, base, optimistic };
    }

    _whatIfMarketCrash(dropPct) {
        const allocation = this._computeAllocation();
        const labels = [];
        const conservative = [], base = [], optimistic = [];

        for (const scenario of ['conservative', 'base', 'optimistic']) {
            const sp = this.scenarioParams[scenario];
            const monthlyReturn = this._getWeightedReturn(allocation) * sp.retMult / 12;
            let corpus = 0;

            for (let y = 0; y <= this.projectionYears; y++) {
                labels.length <= y && labels.push(`Age ${this.age + y}`);
                const salaryAtYear = this.salary * Math.pow(1 + this.increment * sp.incrMult, y);
                const expensesAtYear = this.expenses * Math.pow(1 + this.inflationBase * sp.inflMult, y);
                const monthlySavings = Math.max(0, salaryAtYear / 12 - expensesAtYear / 12);

                for (let m = 0; m < 12; m++) {
                    corpus = corpus * (1 + monthlyReturn) + monthlySavings;
                }
                // Apply crash at year 3
                if (y === 3) {
                    const equityPortion = corpus * (allocation.equity / 100);
                    corpus -= equityPortion * dropPct;
                }
                const arr = scenario === 'conservative' ? conservative : scenario === 'base' ? base : optimistic;
                arr.push(Math.round(Math.max(0, corpus)));
            }
        }
        return { labels, conservative, base, optimistic };
    }

    /* ─── Behavioral Risk Detection ─── */

    _detectBehavioralRisks(summary, allocation, retirement) {
        const risks = [];

        // 1. Overspending risk
        if (summary.expenseRatio > 70) {
            risks.push({
                type: 'overspending', severity: 'high',
                icon: '🔴',
                title: 'High Expense Ratio',
                message: `You're spending ${summary.expenseRatio}% of your income. This leaves limited room for savings and investment.`,
                recommendation: 'Review discretionary expenses. Even a 5% reduction can compound significantly over decades.'
            });
        } else if (summary.expenseRatio > 55) {
            risks.push({
                type: 'overspending', severity: 'medium',
                icon: '🟡',
                title: 'Elevated Expense Ratio',
                message: `Your expense ratio of ${summary.expenseRatio}% is moderate but could limit wealth accumulation.`,
                recommendation: 'Consider automating savings — allocate investment before discretionary spending.'
            });
        }

        // 2. Concentration risk
        if (allocation.equity > 70) {
            risks.push({
                type: 'concentration', severity: 'medium',
                icon: '🟡',
                title: 'Equity Concentration Risk',
                message: `${allocation.equity}% in equity creates significant short-term volatility exposure.`,
                recommendation: 'Ensure you have sufficient time horizon and emotional tolerance for 30-40% drawdowns.'
            });
        }

        // 3. Sequence of returns risk (near-retirement)
        if (this.yearsToRetirement < 10 && allocation.equity > 40) {
            risks.push({
                type: 'sequenceRisk', severity: 'high',
                icon: '🔴',
                title: 'Sequence of Returns Risk',
                message: `With ${this.yearsToRetirement} years to retirement and ${allocation.equity}% in equity, a market downturn could significantly impact your corpus.`,
                recommendation: 'Consider a glide path strategy — gradually reducing equity exposure as retirement approaches.'
            });
        }

        // 4. Inflation erosion
        if (allocation.cash + allocation.debt > 65) {
            risks.push({
                type: 'inflationErosion', severity: 'medium',
                icon: '🟡',
                title: 'Inflation Erosion Risk',
                message: `${allocation.cash + allocation.debt}% in cash and debt instruments may not outpace long-term inflation.`,
                recommendation: 'Ensure your real (inflation-adjusted) returns remain positive over your investment horizon.'
            });
        }

        // 5. Retirement gap
        if (retirement.gap > 0 && !retirement.onTrack) {
            risks.push({
                type: 'retirementGap', severity: retirement.gap > retirement.targetCorpus * 0.3 ? 'high' : 'medium',
                icon: retirement.gap > retirement.targetCorpus * 0.3 ? '🔴' : '🟡',
                title: 'Retirement Corpus Gap',
                message: `Projected shortfall of ${this.formatLargeAmount(retirement.gap)} against target retirement corpus.`,
                recommendation: `Increasing monthly investment by ${this.formatCurrency(retirement.monthlyAdditional)} could help close this gap.`
            });
        }

        // 6. No goals defined
        if (this.goals.length === 0) {
            risks.push({
                type: 'noGoals', severity: 'low',
                icon: '🔵',
                title: 'No Financial Goals Set',
                message: 'Without specific goals, your planning lacks concrete milestones to track progress against.',
                recommendation: 'Define 2-3 key financial goals to give your investment strategy direction.'
            });
        }

        // 7. Lifestyle inflation risk
        if (this.increment > 0.08 && summary.savingsRate < 30) {
            risks.push({
                type: 'lifestyleInflation', severity: 'medium',
                icon: '🟡',
                title: 'Lifestyle Inflation Risk',
                message: `High expected increment (${(this.increment * 100).toFixed(0)}%) combined with moderate savings rate may indicate future lifestyle inflation.`,
                recommendation: 'Commit to saving at least 50% of every increment before adjusting lifestyle.'
            });
        }

        return risks;
    }

    /* ─── AI Explanation Layer ─── */

    _generateExplanations(summary, allocation, retirement, risks) {
        return {
            financialHealth: this._explainHealthScore(summary),
            allocationRationale: this._explainAllocation(allocation),
            retirementOutlook: this._explainRetirement(retirement),
            riskAnalysis: this._explainRisks(risks),
            tradeoffs: this._explainTradeoffs(summary, allocation)
        };
    }

    _explainHealthScore(summary) {
        const score = summary.healthScore;
        let assessment, detail;

        if (score >= 80) {
            assessment = 'Your financial structure is strong.';
            detail = `With a savings rate of ${summary.savingsRate}% and ${summary.yearsToRetirement} years of compounding ahead, you're positioned well for long-term wealth accumulation. Your financial discipline translates into approximately ${this.formatLargeAmount(summary.investableMonthly * 12)} of annual investable surplus.`;
        } else if (score >= 60) {
            assessment = 'Your financial foundation is solid but has room for optimization.';
            detail = `A ${summary.savingsRate}% savings rate provides a reasonable base. However, targeting a 30%+ savings rate would significantly accelerate your wealth trajectory. Every additional 5% saved today compounds into substantially more over ${summary.yearsToRetirement} years.`;
        } else if (score >= 40) {
            assessment = 'Your financial structure needs attention.';
            detail = `At ${summary.savingsRate}% savings rate, your current trajectory may not build sufficient long-term wealth. Focus on increasing the gap between income and expenses. The most impactful change is often reducing the two or three largest discretionary expense categories.`;
        } else {
            assessment = 'Your financial position requires immediate restructuring.';
            detail = `With a ${summary.savingsRate}% savings rate and ${this.formatCurrency(summary.monthlySavings)} monthly surplus, building an emergency fund alone would take considerable time. Prioritize creating positive cash flow before focusing on investment returns.`;
        }

        return { assessment, detail, score };
    }

    _explainAllocation(allocation) {
        const riskLabels = { conservative: 'capital preservation', moderate: 'growth with stability', aggressive: 'maximum growth' };
        const profile = riskLabels[this.riskProfile];

        let ageNote = '';
        if (this.age < 30) {
            ageNote = 'Your younger age provides a long compounding runway, making short-term volatility less impactful on final outcomes.';
        } else if (this.age < 45) {
            ageNote = 'At your current age, a balanced approach allows for meaningful growth while beginning to build stability.';
        } else {
            ageNote = 'With retirement approaching, the allocation has been adjusted to reduce sequence-of-returns risk while maintaining some growth exposure.';
        }

        return {
            summary: `Your allocation is optimized for ${profile}, adjusted for your age of ${this.age}.`,
            detail: `The ${allocation.equity}% equity allocation targets long-term capital appreciation. ${allocation.debt}% in debt instruments provides stability and regular income. ${allocation.hybrid}% in hybrid instruments offers a middle ground. ${allocation.gold}% in gold serves as an inflation hedge and portfolio diversifier. ${ageNote}`,
            expectedReturn: `Weighted expected return: ${(this._getWeightedReturn(allocation) * 100).toFixed(1)}% annually (pre-inflation). Real return after 6% inflation: approximately ${((this._getWeightedReturn(allocation) - 0.06) * 100).toFixed(1)}%.`
        };
    }

    _explainRetirement(retirement) {
        if (this.yearsToRetirement <= 0) {
            return { summary: 'You are at or past retirement age.', detail: 'Focus on capital preservation and systematic withdrawal strategy.', action: '' };
        }

        let summary, action;
        if (retirement.onTrack) {
            summary = `You're projected to accumulate ${this.formatLargeAmount(retirement.projectedBase)} against a target of ${this.formatLargeAmount(retirement.targetCorpus)}. You're on track.`;
            action = 'Consider creating an additional buffer for healthcare and lifestyle flexibility in retirement.';
        } else {
            summary = `There's a projected gap of ${this.formatLargeAmount(retirement.gap)} between your target corpus and projected accumulation.`;
            action = `To close this gap, consider increasing monthly investment by ${this.formatCurrency(retirement.monthlyAdditional)}, or extending working years, or optimizing your allocation for higher expected returns (with corresponding higher risk).`;
        }

        return {
            summary,
            detail: `Target corpus of ${this.formatLargeAmount(retirement.targetCorpus)} is based on 25x your projected annual expenses at age ${this.retirementAge} (${this.formatLargeAmount(retirement.expensesAtRetirement)}/year), adjusted for 6% annual inflation. This would support approximately ${this.formatCurrency(retirement.monthlyPension)}/month as passive income using a 4% withdrawal rate.`,
            action
        };
    }

    _explainRisks(risks) {
        if (risks.length === 0) {
            return { summary: 'No significant behavioral risks detected.', detail: 'Your financial structure appears well-balanced. Continue monitoring as circumstances change.' };
        }

        const highRisks = risks.filter(r => r.severity === 'high').length;
        const medRisks = risks.filter(r => r.severity === 'medium').length;

        let severity;
        if (highRisks >= 2) severity = 'Several critical areas need attention.';
        else if (highRisks === 1) severity = 'One critical area requires focus.';
        else if (medRisks >= 2) severity = 'Multiple areas could be optimized.';
        else severity = 'Minor areas for improvement identified.';

        return {
            summary: `${risks.length} behavioral risk${risks.length > 1 ? 's' : ''} detected. ${severity}`,
            detail: risks.map(r => `• ${r.title}: ${r.message}`).join('\n')
        };
    }

    _explainTradeoffs(summary, allocation) {
        const tradeoffs = [];

        tradeoffs.push({
            title: 'Risk vs. Return',
            explanation: `Your ${this.riskProfile} profile targets ~${(this._getWeightedReturn(allocation) * 100).toFixed(1)}% annual returns. A more aggressive allocation could push this to ~${((this._getWeightedReturn(allocation) + 0.02) * 100).toFixed(1)}%, but with 15-25% higher volatility. A more conservative approach yields ~${((this._getWeightedReturn(allocation) - 0.02) * 100).toFixed(1)}% with lower drawdown risk.`
        });

        tradeoffs.push({
            title: 'Liquidity vs. Growth',
            explanation: `${allocation.cash + allocation.debt}% of your allocation is in liquid/semi-liquid assets. Reducing this by 10% and moving to growth assets could increase 20-year wealth by 15-25%, but reduces your ability to handle unexpected expenses without selling growth assets at potentially unfavorable times.`
        });

        tradeoffs.push({
            title: 'Present vs. Future',
            explanation: `Every ₹1,000 saved monthly at your expected return rate grows to approximately ${this.formatLargeAmount(this._futureValueSIP(1000, this._getWeightedReturn(allocation) / 12, this.yearsToRetirement * 12))} over ${this.yearsToRetirement} years. This is the opportunity cost of current consumption.`
        });

        return tradeoffs;
    }

    /* ─── Helpers ─── */

    _futureValueSIP(monthly, monthlyRate, months) {
        if (monthlyRate === 0) return monthly * months;
        return monthly * ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate) * (1 + monthlyRate);
    }

    formatCurrency(n) {
        if (n === undefined || n === null || isNaN(n)) return '₹0';
        return '₹' + Math.round(n).toLocaleString('en-IN');
    }

    formatLargeAmount(n) {
        if (n === undefined || n === null || isNaN(n)) return '₹0';
        n = Math.round(n);
        if (n >= 10000000) return '₹' + (n / 10000000).toFixed(2) + ' Cr';
        if (n >= 100000) return '₹' + (n / 100000).toFixed(2) + ' L';
        return '₹' + n.toLocaleString('en-IN');
    }
}
