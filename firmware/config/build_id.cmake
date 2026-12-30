# Refresh on every build, including builds without a CMake reconfigure.
set(DRPD_BUILD_ID "unknown")
find_package(Git QUIET)
if(Git_FOUND AND EXISTS "${CMAKE_CURRENT_LIST_DIR}/../../.git")
    execute_process(COMMAND "${GIT_EXECUTABLE}" rev-parse --short=8 HEAD
        OUTPUT_VARIABLE revision OUTPUT_STRIP_TRAILING_WHITESPACE
        RESULT_VARIABLE revision_result ERROR_QUIET)
    execute_process(COMMAND "${GIT_EXECUTABLE}" status --porcelain --untracked-files=normal
                    --ignore-submodules=none -- .
        OUTPUT_VARIABLE changes RESULT_VARIABLE status_result ERROR_QUIET)
    if(revision_result EQUAL 0 AND status_result EQUAL 0)
        set(DRPD_BUILD_ID "${revision}")
        if(NOT changes STREQUAL "")
            string(APPEND DRPD_BUILD_ID "-dirty")
        endif()
    endif()
endif()
configure_file("${CMAKE_CURRENT_LIST_DIR}/build_id.hpp.in" "${OUTPUT_HEADER}" @ONLY)
