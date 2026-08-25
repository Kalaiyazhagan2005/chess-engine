#!/bin/sh
set -e
export PATH="./w64devkit/bin:$PATH"

echo "Compiling bitboard.cpp..."
g++ -std=c++20 -O3 -Iengine/include -c engine/src/bitboard.cpp -o engine/src/bitboard.o

echo "Compiling zobrist.cpp..."
g++ -std=c++20 -O3 -Iengine/include -c engine/src/zobrist.cpp -o engine/src/zobrist.o

echo "Compiling position.cpp..."
g++ -std=c++20 -O3 -Iengine/include -c engine/src/position.cpp -o engine/src/position.o

echo "Compiling movegen.cpp..."
g++ -std=c++20 -O3 -Iengine/include -c engine/src/movegen.cpp -o engine/src/movegen.o

echo "Compiling evaluate.cpp..."
g++ -std=c++20 -O3 -Iengine/include -c engine/src/evaluate.cpp -o engine/src/evaluate.o

echo "Compiling search.cpp..."
g++ -std=c++20 -O3 -Iengine/include -c engine/src/search.cpp -o engine/src/search.o

echo "Compiling uci.cpp..."
g++ -std=c++20 -O3 -Iengine/include -c engine/src/uci.cpp -o engine/src/uci.o

echo "Compiling main.cpp..."
g++ -std=c++20 -O3 -Iengine/include -c engine/src/main.cpp -o engine/src/main.o

echo "Linking sovereign_engine.exe..."
g++ -O3 \
    engine/src/bitboard.o \
    engine/src/zobrist.o \
    engine/src/position.o \
    engine/src/movegen.o \
    engine/src/evaluate.o \
    engine/src/search.o \
    engine/src/uci.o \
    engine/src/main.o \
    -o sovereign_engine.exe

echo "[BUILD SUCCESS] sovereign_engine.exe created!"
