import {
    WHITE, BLACK, makeSquare, squareFile, squareRank
} from './types.js';

export const FILE_A_BB = 0x0101010101010101n;
export const FILE_B_BB = 0x0202020202020202n;
export const FILE_C_BB = 0x0404040404040404n;
export const FILE_D_BB = 0x0808080808080808n;
export const FILE_E_BB = 0x1010101010101010n;
export const FILE_F_BB = 0x2020202020202020n;
export const FILE_G_BB = 0x4040404040404040n;
export const FILE_H_BB = 0x8080808080808080n;

export const ALL_SQUARES = 0xFFFFFFFFFFFFFFFFn;

export function squareBb(sq) {
    return 1n << BigInt(sq);
}

export function popcount(b) {
    let count = 0;
    let temp = b;
    while (temp > 0n) {
        temp &= temp - 1n;
        count++;
    }
    return count;
}

export function lsb(b) {
    if (b === 0n) return 64;
    let count = 0;
    let temp = b;
    while ((temp & 1n) === 0n) {
        temp >>= 1n;
        count++;
    }
    return count;
}

export function popLsb(obj) {
    const s = lsb(obj.b);
    obj.b &= obj.b - 1n;
    return s;
}

export const RayAttacks = Array.from({ length: 8 }, () => new Array(64).fill(0n));
export const KnightAttacks = new Array(64).fill(0n);
export const KingAttacks = new Array(64).fill(0n);
export const PawnAttacks = [new Array(64).fill(0n), new Array(64).fill(0n)];

let initialized = false;

export function initBitboards() {
    if (initialized) return;
    initialized = true;

    const dirFile = [0, 0, 1, -1, 1, -1, 1, -1];
    const dirRank = [1, -1, 0, 0, 1, 1, -1, -1];

    for (let sq = 0; sq < 64; sq++) {
        const f = squareFile(sq);
        const r = squareRank(sq);

        // Rays
        for (let d = 0; d < 8; d++) {
            let ray = 0n;
            let curF = f + dirFile[d];
            let curR = r + dirRank[d];
            while (curF >= 0 && curF < 8 && curR >= 0 && curR < 8) {
                ray |= squareBb(makeSquare(curF, curR));
                curF += dirFile[d];
                curR += dirRank[d];
            }
            RayAttacks[d][sq] = ray;
        }

        // Knight attacks
        let knight = 0n;
        const kdf = [1, 2, 2, 1, -1, -2, -2, -1];
        const kdr = [2, 1, -1, -2, -2, -1, 1, 2];
        for (let i = 0; i < 8; i++) {
            const curF = f + kdf[i];
            const curR = r + kdr[i];
            if (curF >= 0 && curF < 8 && curR >= 0 && curR < 8) {
                knight |= squareBb(makeSquare(curF, curR));
            }
        }
        KnightAttacks[sq] = knight;

        // King attacks
        let king = 0n;
        const kingDf = [0, 1, 1, 1, 0, -1, -1, -1];
        const kingDr = [1, 1, 0, -1, -1, -1, 0, 1];
        for (let i = 0; i < 8; i++) {
            const curF = f + kingDf[i];
            const curR = r + kingDr[i];
            if (curF >= 0 && curF < 8 && curR >= 0 && curR < 8) {
                king |= squareBb(makeSquare(curF, curR));
            }
        }
        KingAttacks[sq] = king;

        // Pawn attacks
        let wPawn = 0n;
        if (f > 0 && r < 7) wPawn |= squareBb(makeSquare(f - 1, r + 1));
        if (f < 7 && r < 7) wPawn |= squareBb(makeSquare(f + 1, r + 1));
        PawnAttacks[WHITE][sq] = wPawn;

        let bPawn = 0n;
        if (f > 0 && r > 0) bPawn |= squareBb(makeSquare(f - 1, r - 1));
        if (f < 7 && r > 0) bPawn |= squareBb(makeSquare(f + 1, r - 1));
        PawnAttacks[BLACK][sq] = bPawn;
    }
}

function msb(b) {
    if (b === 0n) return -1;
    let s = 63;
    let mask = 1n << 63n;
    while ((b & mask) === 0n) {
        mask >>= 1n;
        s--;
    }
    return s;
}

export function bishopAttacks(sq, occupied) {
    let attacks = 0n;
    // NE
    let ray = RayAttacks[4][sq];
    attacks |= ray;
    if ((ray & occupied) !== 0n) {
        const blocker = lsb(ray & occupied);
        attacks &= ~RayAttacks[4][blocker];
    }
    // NW
    ray = RayAttacks[5][sq];
    attacks |= ray;
    if ((ray & occupied) !== 0n) {
        const blocker = lsb(ray & occupied);
        attacks &= ~RayAttacks[5][blocker];
    }
    // SE
    ray = RayAttacks[6][sq];
    attacks |= ray;
    if ((ray & occupied) !== 0n) {
        const blocker = msb(ray & occupied);
        attacks &= ~RayAttacks[6][blocker];
    }
    // SW
    ray = RayAttacks[7][sq];
    attacks |= ray;
    if ((ray & occupied) !== 0n) {
        const blocker = msb(ray & occupied);
        attacks &= ~RayAttacks[7][blocker];
    }
    return attacks;
}

export function rookAttacks(sq, occupied) {
    let attacks = 0n;
    // N
    let ray = RayAttacks[0][sq];
    attacks |= ray;
    if ((ray & occupied) !== 0n) {
        const blocker = lsb(ray & occupied);
        attacks &= ~RayAttacks[0][blocker];
    }
    // S
    ray = RayAttacks[1][sq];
    attacks |= ray;
    if ((ray & occupied) !== 0n) {
        const blocker = msb(ray & occupied);
        attacks &= ~RayAttacks[1][blocker];
    }
    // E
    ray = RayAttacks[2][sq];
    attacks |= ray;
    if ((ray & occupied) !== 0n) {
        const blocker = lsb(ray & occupied);
        attacks &= ~RayAttacks[2][blocker];
    }
    // W
    ray = RayAttacks[3][sq];
    attacks |= ray;
    if ((ray & occupied) !== 0n) {
        const blocker = msb(ray & occupied);
        attacks &= ~RayAttacks[3][blocker];
    }
    return attacks;
}

export function queenAttacks(sq, occupied) {
    return bishopAttacks(sq, occupied) | rookAttacks(sq, occupied);
}

initBitboards();
