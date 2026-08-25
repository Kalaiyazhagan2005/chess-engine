import { PIECE_NB, SQUARE_NB } from './types.js';

export const PieceSquare = Array.from({ length: PIECE_NB }, () => new Array(SQUARE_NB).fill(0n));
export let Side = 0n;
export const Castling = new Array(16).fill(0n);
export const EnPassant = new Array(8).fill(0n);

let initialized = false;

function splitmix64(stateObj) {
    stateObj.state = (stateObj.state + 0x9E3779B97F4A7C15n) & 0xFFFFFFFFFFFFFFFFn;
    let z = stateObj.state;
    z = ((z ^ (z >> 30n)) * 0xBF58476D1CE4E5B9n) & 0xFFFFFFFFFFFFFFFFn;
    z = ((z ^ (z >> 27n)) * 0x94D049BB133111EBn) & 0xFFFFFFFFFFFFFFFFn;
    return (z ^ (z >> 31n)) & 0xFFFFFFFFFFFFFFFFn;
}

export function initZobrist() {
    if (initialized) return;
    initialized = true;

    const stateObj = { state: 0x1834927491028475n };

    for (let p = 0; p < PIECE_NB; p++) {
        for (let sq = 0; sq < SQUARE_NB; sq++) {
            PieceSquare[p][sq] = splitmix64(stateObj);
        }
    }

    Side = splitmix64(stateObj);

    for (let i = 0; i < 16; i++) {
        Castling[i] = splitmix64(stateObj);
    }

    for (let f = 0; f < 8; f++) {
        EnPassant[f] = splitmix64(stateObj);
    }
}

initZobrist();
