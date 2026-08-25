cmake_minimum_required(VERSION 3.20)
project(SovereignChessEngine VERSION 1.0.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

include_directories(engine/include)

set(SOURCES
    engine/src/bitboard.cpp
    engine/src/zobrist.cpp
    engine/src/position.cpp
    engine/src/movegen.cpp
    engine/src/evaluate.cpp
    engine/src/search.cpp
    engine/src/uci.cpp
    engine/src/main.cpp
)

add_executable(sovereign_engine ${SOURCES})

if (MSVC)
    target_compile_options(sovereign_engine PRIVATE /O2 /Oi /Ot /GL)
else()
    target_compile_options(sovereign_engine PRIVATE -O3 -march=native -flto)
endif()
