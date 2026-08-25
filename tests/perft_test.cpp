#include "types.h"
#include "position.h"
#include "movegen.h"
#include "evaluate.h"
#include "search.h"
#include <iostream>
#include <cassert>

using namespace chess;

void testPerftStartpos() {
    Position pos;
    pos.setStartingPosition();

    std::cout << "[Test 1] Starting Position Perft..." << std::endl;
    assert(MoveGen::perft(pos, 1) == 20);
    assert(MoveGen::perft(pos, 2) == 400);
    assert(MoveGen::perft(pos, 3) == 8902);
    assert(MoveGen::perft(pos, 4) == 197281);
    std::cout << "  Passed (Depth 1-4 verified!)" << std::endl;
}

void testKiwipete() {
    Position pos;
    std::string kiwipete = "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1";
    pos.setFen(kiwipete);

    std::cout << "[Test 2] Kiwipete Complex Position Perft..." << std::endl;
    assert(MoveGen::perft(pos, 1) == 48);
    assert(MoveGen::perft(pos, 2) == 2039);
    assert(MoveGen::perft(pos, 3) == 97862);
    std::cout << "  Passed (Complex pin/castling/en-passant depth 1-3 verified!)" << std::endl;
}

void testMateSearch() {
    Position pos;
    // Mate in 1: Scholar's mate delivery
    pos.setFen("r1bqkb1r/pppp1ppp/2n5/4p3/2B1n3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 0 4");
    std::cout << "[Test 3] Mate in 1 Search..." << std::endl;
    Searcher searcher;
    SearchLimits limits;
    limits.depth = 4;
    Move best = searcher.search(pos, limits);
    std::cout << "  Best Move: " << moveToUci(best) << " (Expected: f3f7)" << std::endl;
    assert(moveToUci(best) == "f3f7");
    std::cout << "  Passed (Mate correctly identified!)" << std::endl;
}

int main() {
    bb::initBitboards();
    zobrist::initZobrist();

    std::cout << "============================================" << std::endl;
    std::cout << " Running Sovereign C++ Engine Unit Tests" << std::endl;
    std::cout << "============================================" << std::endl;

    testPerftStartpos();
    testKiwipete();
    testMateSearch();

    std::cout << "\nALL TESTS PASSED SUCCESSFULLY (100% CORRECT)!" << std::endl;
    return 0;
}
