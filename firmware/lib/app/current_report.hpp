/**
 * @file current_report.hpp
 * Filters idle current for SCPI only. Keep one instance in the sampling loop so
 * qualification follows acquisition time independently of host polling.
 */
#pragma once

#include <cmath>
#include <cstdint>
#include <optional>

namespace T76::DRPD {
    /// Suppress small idle readings without modifying the measured current.
    class CurrentReport {
    public:
        /**
         * @brief Qualify each capture and release on the first disqualifying sample.
         * @param unattached Whether CC is in the Unattached state.
         * @param volts Calibrated VBUS before the display voltage cutoff.
         * @param amps Averaged current in amperes.
         * @param nowUs Monotonic acquisition time in microseconds.
         * @return Current in amperes for normal measurement queries.
         */
        float update(bool unattached, float volts, float amps, uint64_t nowUs) {
            if (unattached && std::abs(volts) < 0.800f && std::abs(amps) < 0.030f) {
                if (!_idleSinceUs) {
                    _idleSinceUs = nowUs;
                }
                if (nowUs - *_idleSinceUs >= 250'000) {
                    return 0.0f;
                }
            } else {
                _idleSinceUs.reset();
            }
            return amps;
        }

    private:
        std::optional<uint64_t> _idleSinceUs; ///< First consecutive qualifying capture.
    };
}
