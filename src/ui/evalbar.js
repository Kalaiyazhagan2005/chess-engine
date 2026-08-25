export class EvalBar {
    constructor(containerEl) {
        this.container = containerEl;
        this.render();
    }

    render() {
        this.container.innerHTML = `
            <div class="eval-bar-wrapper">
                <div class="eval-bar-fill" id="evalBarFill" style="height: 50%;"></div>
                <div class="eval-bar-score" id="evalBarScore">0.0</div>
            </div>
        `;
        this.fillEl = this.container.querySelector('#evalBarFill');
        this.scoreEl = this.container.querySelector('#evalBarScore');
    }

    update(scoreCp, isFlipped = false) {
        // Convert centipawns to winning probability / bar percentage
        // Sigmoid mapping: 50% + 50% * (2 / (1 + exp(-0.004 * cp)) - 1)
        let percent = 50;
        let displayText = "0.0";

        if (Math.abs(scoreCp) > 28000) {
            // Mate score
            const mateDistance = 30000 - Math.abs(scoreCp);
            const mateMoves = Math.ceil(mateDistance / 2);
            if (scoreCp > 0) {
                displayText = `M${mateMoves}`;
                percent = 99;
            } else {
                displayText = `-M${mateMoves}`;
                percent = 1;
            }
        } else {
            const pawns = (scoreCp / 100.0).toFixed(1);
            displayText = scoreCp > 0 ? `+${pawns}` : pawns;
            
            // Non-linear compression for evaluation bar
            // +5 pawns -> ~90%, -5 pawns -> ~10%
            const winProb = 1 / (1 + Math.exp(-scoreCp / 400));
            percent = Math.min(99, Math.max(1, winProb * 100));
        }

        const effectivePercent = isFlipped ? (100 - percent) : percent;
        this.fillEl.style.height = `${effectivePercent}%`;
        this.scoreEl.textContent = displayText;

        if (percent > 50) {
            this.scoreEl.style.color = '#51442e'; // Dark brown on cream/white
        } else {
            this.scoreEl.style.color = '#f0e3c6'; // Cream on dark fill
        }
    }
}
