cmake_minimum_required (VERSION 3.20)

set(basename "shellui")
project(${basename} C CXX ASM)

onion_module_prologue(C_STANDARD 11 CXX_STANDARD 20)

set(D_CWD "${CMAKE_CURRENT_SOURCE_DIR}")
onion_output_dirs()
set(D_SRC ${D_CWD}/src)

find_package(Python3 REQUIRED COMPONENTS Interpreter)

set(I18N_DIR "${D_CWD}/../i18n")
set(I18N_GENERATED_DIR "${CMAKE_CURRENT_BINARY_DIR}/generated")
set(I18N_CATALOG "${I18N_GENERATED_DIR}/toolbox_i18n_catalog.inc")
file(GLOB I18N_LOCALE_JSON CONFIGURE_DEPENDS "${I18N_DIR}/*.json")
add_custom_command(
	OUTPUT "${I18N_CATALOG}"
	COMMAND "${Python3_EXECUTABLE}" "${I18N_DIR}/generate_catalog.py"
		--locales-dir "${I18N_DIR}"
		--catalog toolbox
		--output "${I18N_CATALOG}"
	DEPENDS
		"${I18N_DIR}/generate_catalog.py"
		${I18N_LOCALE_JSON}
	COMMENT "Generating toolbox i18n catalog"
	VERBATIM
)
add_custom_target(shellui_i18n_catalog DEPENDS "${I18N_CATALOG}")

file(GLOB SrcFiles CONFIGURE_DEPENDS ${D_SRC}/*.c ${D_SRC}/*.cpp ${D_SRC}/../include/*.h ${D_SRC}/../include/*.hpp ${D_SRC}/*.s ${ONIONHEN_THIRD_PARTY_DIR}/cjson/*.cpp ${ONIONHEN_THIRD_PARTY_DIR}/cjson/*.hpp)
set(CMAKE_C_FLAGS "${ONION_PS5_TARGET_FLAGS} ")
set(CMAKE_C_FLAGS "${CMAKE_C_FLAGS} -Wno-nested-anon-types -Wno-gnu-anonymous-struct -Wno-zero-length-array -Wno-keyword-macro -fPIC -fPIE -march=znver2 -Wall -Werror -fstack-protector-all -ffunction-sections -fdata-sections")
set(CMAKE_CXX_FLAGS "${CMAKE_C_FLAGS} -gfull -gdwarf-2 -pedantic -pedantic-errors")
set(CMAKE_C_FLAGS_RELEASE "-Os -DNDEBUG")
set(CMAKE_CXX_FLAGS_RELEASE "-Os -DNDEBUG")

set(_shellui_incs
	"${D_CWD}/include"
	"${I18N_GENERATED_DIR}"
	"${ONIONHEN_THIRD_PARTY_DIR}/cjson"
	"${ONIONHEN_THIRD_PARTY_DIR}/sha1"
	"${PROJECT_ROOT}/libonion_ipc/include"
	"${PROJECT_ROOT}/libonion_settings/include"
	"${PROJECT_ROOT}/libonion_detour/include"
	"${PROJECT_ROOT}/libonion_proc/include"
	"${PROJECT_ROOT}/libonion_platform/include"
	"${PROJECT_ROOT}/libonion_fps/include"
	"${PROJECT_ROOT}/libonion_plugin_ui/include"
	"${PROJECT_ROOT}/libonion_plugin_bridge/include"
	"${PROJECT_ROOT}/include"
)
# The module injected into ShellUI, embedded in the Folio payload.
add_executable(folio_shellui)
set_target_properties(folio_shellui PROPERTIES OUTPUT_NAME "folio_shellui.elf")
target_compile_options(folio_shellui PUBLIC
	$<$<COMPILE_LANGUAGE:C>:${C_DEFS} ${C_FLAGS}>
	$<$<COMPILE_LANGUAGE:CXX>:${CXX_DEFS} ${CXX_FLAGS}>
	$<$<COMPILE_LANGUAGE:ASM>:${ASM_FLAGS}>
)
target_compile_definitions(folio_shellui PRIVATE FOLIO=1)
# FOLIO_DIAG=ON: the diagnostic module/payload (Folio-diag.elf, see folio_brand.hpp)
option(FOLIO_DIAG "Folio diagnostic build" OFF)
if(FOLIO_DIAG)
	target_compile_definitions(folio_shellui PRIVATE FOLIO_DIAG=1)
endif()
target_link_options(folio_shellui PRIVATE "-Wl,--gc-sections" "-Wl,--icf=safe")
target_sources(folio_shellui PRIVATE ${SrcFiles})
# every KERNEL_DLSYM pointer must be defined in the module (see
# source/folio/check_dlsym.py); otherwise the build stops here
find_program(FOLIO_LLVM_NM NAMES llvm-nm HINTS "${PS5_PAYLOAD_SDK}/bin" /usr/lib/llvm-18/bin)
add_custom_command(TARGET folio_shellui PRE_LINK
	COMMAND "${Python3_EXECUTABLE}" "${D_CWD}/../folio/check_dlsym.py" "${FOLIO_LLVM_NM}"
		"${D_SRC}/prx.cpp" -- "$<TARGET_OBJECTS:folio_shellui>"
	COMMAND_EXPAND_LISTS
	VERBATIM)
add_dependencies(folio_shellui shellui_i18n_catalog onion_version onion_ipc onion_settings onion_detour onion_proc onion_platform onion_ready onion_plugin_ui onion_plugin_bridge)
onion_target_debug_define(folio_shellui)
target_include_directories(folio_shellui PRIVATE ${_shellui_incs})
target_link_directories(folio_shellui PUBLIC "${ONIONHEN_PS5_STUB_DIR}")
target_link_libraries(folio_shellui PUBLIC onion_payload onion_detour onion_proc onion_platform onion_ipc onion_settings onion_ready onion_plugin_ui onion_plugin_bridge SceRegMgr SceSystemService SceUserService SceNetCtl)
# folder mosaics (folio_mosaic.cpp): zlib of the SDK's homebrew libs
target_link_libraries(folio_shellui PUBLIC "${PS5_PAYLOAD_SDK}/target/user/homebrew/lib/libz.a")
# zlib.h for the PNG reader that inflates a piece at a time, only there
set_source_files_properties(src/folio_mosaic.cpp src/folio_install.cpp PROPERTIES
  COMPILE_OPTIONS "-isystem${PS5_PAYLOAD_SDK}/target/user/homebrew/include")
# SteamGridDB for the editor's Tiles tab (folio_sgdb.cpp): the homebrew
# libcurl + OpenSSL and its CA bundle (built in with .incbin), as util's
# cheat catalog uses them; only the Folio module has the real code
set(FOLIO_CURL_ROOT "${PS5_PAYLOAD_SDK}/target/user/homebrew")
set(FOLIO_SGDB_CA_BUNDLE "${FOLIO_CURL_ROOT}/etc/ca-bundle.crt")
set_source_files_properties(src/folio_sgdb.cpp PROPERTIES
  COMPILE_OPTIONS "-isystem${FOLIO_CURL_ROOT}/include"
  OBJECT_DEPENDS "${FOLIO_SGDB_CA_BUNDLE}")
# Folio' own updates (folio_update.cpp): OpenSSL for SHA-256 and the
# Ed25519 signature of update/latest.json
set_source_files_properties(src/folio_update.cpp PROPERTIES
  COMPILE_OPTIONS "-isystem${FOLIO_CURL_ROOT}/include")
target_compile_definitions(folio_shellui PRIVATE CURL_STATICLIB FOLIO_SGDB_CA_BUNDLE="${FOLIO_SGDB_CA_BUNDLE}")
target_link_libraries(folio_shellui PUBLIC
  "${FOLIO_CURL_ROOT}/lib/libcurl.a" "${FOLIO_CURL_ROOT}/lib/libpsl.a" "${FOLIO_CURL_ROOT}/lib/libssl.a"
  "${FOLIO_CURL_ROOT}/lib/libcrypto.a" "${FOLIO_CURL_ROOT}/lib/libzstd.a" "${FOLIO_CURL_ROOT}/lib/libiconv.a"
  "${FOLIO_CURL_ROOT}/lib/libz.a")
onion_strip_debug(folio_shellui)
