# Sovereign Chess Engine

A high-performance, tournament-grade bitboard Chess Engine written in modern C++20 with a Universal Chess Interface (UCI) implementation and a web application for real-time play, analysis, and position inspection.

---

## Engine Architecture

### 1. Board Representation & Bitboards
- **64-bit Bitboards**: Every piece type and color is tracked as an individual 64-bit unsigned integer (`uint64_t`), allowing bitwise parallel operations for occupancy, piece presence, and square sets.
- **Precomputed Attack Lookups**:
  - Knight jumps and King steps are precomputed into lookup arrays.
  - Pawn pushes, single/double steps, diagonal captures, and en-passant masks are mapped by square and color.
  - Sliding pieces (Bishops, Rooks, Queens) calculate ray attacks on the fly using precomputed directional rays with blocker bitscan masks (`_BitScanForward64` / `std::countr_zero`).
- **Zobrist Hashing**: 64-bit deterministic SplitMix hash keys for every square-piece pair, active side to move, castling permission state (16 permutations), and en-passant target files. State keys update incrementally during move execution and unmaking.

### 2. Move Generation & Rules Compliance
- **Pseudo-Legal Generation**: Fast generation of candidate moves for all piece types.
- **Legal Filtering**: Validates that candidate moves do not leave the friendly king in check, handling pinned pieces and king exposures.
- **Complete Special Rules**:
  - **Castling**: Kingside (`O-O`) and Queenside (`O-O-O`) validation ensuring the king and rook have not moved, transit squares are empty, and the king does not pass through or land on attacked squares.
  - **En Passant**: Accurate tracking of double-pawn advance squares and diagonal en-passant capture resolution.
  - **Pawn Promotion**: Generation of all promotion targets (Queen, Rook, Bishop, Knight).
  - **Threefold Repetition**: Constant-time history key comparison detecting identical board configurations.
  - **50-Move Rule**: Draw detection when 100 half-moves elapse without a capture or pawn advance.
  - **Insufficient Material**: Automatic draw detection for K vs K, K+N vs K, K+B vs K, and K+B vs K+B on same-colored squares.
  - **Game State Resolution**: Distinct classification of Checkmate and Stalemate.

### 3. Search Engine
- **Alpha-Beta Pruning**: Minimax framework with fail-soft bounds to eliminate suboptimal branches early.
- **Iterative Deepening**: Progressive depth searches (1 to 64) allowing accurate move ordering from previous iterations and responsive time management.
- **Move Ordering Pipeline**:
  1. Principal Variation (PV) / Transposition Table Best Move
  2. MVV-LVA (Most Valuable Victim - Least Valuable Attacker) capture scoring
  3. Killer Move Heuristic (two killer moves recorded per ply)
  4. History Heuristic table (`history[color][from][to]`)
  5. Quiet Moves
- **Quiescence Search**: Extends search on tactical captures to resolve volatile positions and prevent the horizon effect. Includes delta pruning to bypass futile captures.
- **Null Move Pruning**: Skips a turn at depths >= 3 in non-tactical positions with non-pawn material to test if the position remains above beta, achieving massive depth reductions.
- **Late Move Reductions (LMR)**: Reductions on quiet moves searched late in the move ordering list, re-searching at full depth only upon improving alpha.
- **Transposition Table (TT)**: 32MB default hash table storing exact evaluations, upper bounds, lower bounds, search depths, and best moves, with root-relative mate distance adjustments.

### 4. Evaluation Function
- **Tapered Phase Evaluation**: Dynamically interpolates between Midgame (MG) and Endgame (EG) based on total non-pawn piece material.
- **Piece-Square Tables (PST)**: PeSTO-derived positional tables for all 6 piece types, mirrored vertically for Black.
- **Pawn Structure Evaluation**:
  - Doubled pawn penalties
  - Isolated pawn penalties
  - Passed pawn bonuses scaling with rank advance
- **King Safety**: Evaluates king shelter pawns and open/semi-open file exposures in the midgame; rewards king centralization in the endgame.
- **Mobility**: Safe square counts for minor and major pieces.
- **Bishop Pair Bonus**: Dedicated positional bonus when retaining both light and dark squared bishops.

---

## Web Application & User Interface

- **Design System**: Natural cream, deep umber, charcoal olive, warm chestnut, and sand tones designed for long analysis sessions.
- **Interactive Chessboard**:
  - Drag-and-drop and click-to-move piece controls.
  - Legal destination indicator dots and capture rings.
  - In-check alert highlights and last-move tracking.
  - Fullscreen mode for distraction-free tournament play.
  - Perspective flipping (White/Black viewpoint).
- **Live Analysis Dashboard**:
  - Dynamic advantage evaluation bar (+/- score and mate distance).
  - Real-time engine telemetry: search depth, node count, nodes per second (NPS), and Principal Variation (PV) string.
- **Match Controls**:
  - Player vs AI (White or Black).
  - Pass & Play (Local 2-Player).
  - AI vs AI (Self-play engine demonstration).
  - Configurable engine strength (Casual, Club Player, Expert, Master).
- **Notation & Position Management**:
  - Interactive Standard Algebraic Notation (SAN) move log with jump-to-move history navigation.
  - FEN import, export, and live position loading.
  - PGN game record generation with copy-to-clipboard and `.pgn` file download.
  - Synthesized Web Audio sound effects for moves, captures, checks, and game terminations.

---

## Installation & Running

### Prerequisites
- Node.js (v18 or newer)
- C++ Compiler (GCC 13+, Clang 16+, or MSVC 2022 supporting C++20)

### 1. Start the Web Application
```bash
# Install dependencies
npm install

# Start the server and engine bridge
npm start
```
Open `http://localhost:3000` in your web browser.

### 2. Compile the Native C++ Engine

#### On Windows (MinGW / GCC / Clang):
```bash
# Build standalone native executable
./build.bat
```
Output: `sovereign_engine.exe`

#### On Linux / macOS:
```bash
g++ -std=c++20 -O3 -Iengine/include \
    engine/src/bitboard.cpp \
    engine/src/zobrist.cpp \
    engine/src/position.cpp \
    engine/src/movegen.cpp \
    engine/src/evaluate.cpp \
    engine/src/search.cpp \
    engine/src/uci.cpp \
    engine/src/main.cpp \
    -o sovereign_engine
```

### 3. Run Unit Tests & Perft Suite
```bash
# Compile and execute test runner
g++ -std=c++20 -O3 -Iengine/include \
    engine/src/bitboard.cpp engine/src/zobrist.cpp engine/src/position.cpp \
    engine/src/movegen.cpp engine/src/evaluate.cpp engine/src/search.cpp \
    tests/perft_test.cpp -o tests/test_runner.exe

./tests/test_runner.exe
```

---

## Universal Chess Interface (UCI) Commands

The engine binary can be used with any standard chess GUI (Arena, Cutechess, Banksia, Lichess bot) or directly via command line:

```
uci                          # Handshake and engine identification
isready                      # Verify engine ready state
ucinewgame                   # Reset transposition table and game state
position startpos            # Set initial board setup
position startpos moves e2e4 # Set board after move sequence
position fen <FEN_STRING>    # Set arbitrary FEN position
go depth 6                   # Search to fixed depth
go movetime 1000             # Search for fixed time in milliseconds
go perft 4                   # Run perft move generator test to depth 4
eval                         # Display static evaluation breakdown
d                            # Print ASCII representation of the board
quit                         # Terminate engine process
```

---

## License

This project is open-source under the MIT License.
