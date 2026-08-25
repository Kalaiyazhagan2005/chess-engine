@echo off
set "PATH=%~dp0w64devkit\bin;%PATH%"
cd /d "%~dp0"

echo [1/8] Compiling bitboard.cpp...
g++.exe -std=c++20 -O3 -I"engine/include" -c "engine/src/bitboard.cpp" -o "bitboard.o"

echo [2/8] Compiling zobrist.cpp...
g++.exe -std=c++20 -O3 -I"engine/include" -c "engine/src/zobrist.cpp" -o "zobrist.o"

echo [3/8] Compiling position.cpp...
g++.exe -std=c++20 -O3 -I"engine/include" -c "engine/src/position.cpp" -o "position.o"

echo [4/8] Compiling movegen.cpp...
g++.exe -std=c++20 -O3 -I"engine/include" -c "engine/src/movegen.cpp" -o "movegen.o"

echo [5/8] Compiling evaluate.cpp...
g++.exe -std=c++20 -O3 -I"engine/include" -c "engine/src/evaluate.cpp" -o "evaluate.o"

echo [6/8] Compiling search.cpp...
g++.exe -std=c++20 -O3 -I"engine/include" -c "engine/src/search.cpp" -o "search.o"

echo [7/8] Compiling uci.cpp...
g++.exe -std=c++20 -O3 -I"engine/include" -c "engine/src/uci.cpp" -o "uci.o"

echo [8/8] Compiling main.cpp...
g++.exe -std=c++20 -O3 -I"engine/include" -c "engine/src/main.cpp" -o "main.o"

echo Linking sovereign_engine.exe...
g++.exe -O3 bitboard.o zobrist.o position.o movegen.o evaluate.o search.o uci.o main.o -o "sovereign_engine.exe"

if exist "sovereign_engine.exe" (
    echo ========================================================
    echo  [BUILD SUCCESS] sovereign_engine.exe compiled cleanly!
    echo ========================================================
) else (
    echo [BUILD FAILED] sovereign_engine.exe was not created.
)
