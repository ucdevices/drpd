#include "../lib/app/current_report.hpp"

#include <cassert>
#include <limits>

int main() {
    using T76::DRPD::CurrentReport;
    CurrentReport report;
    assert(report.update(true, 0, 0.01f, 0) == 0.01f);
    assert(report.update(true, 0.799f, -0.02f, 249999) == -0.02f);
    assert(report.update(true, 0.799f, -0.02f, 250000) == 0);
    assert(report.update(true, 0, 0.01f, 250001) == 0);

    auto verifyRelease = [](bool unattached, float volts, float amps) {
        CurrentReport filter;
        filter.update(true, 0, 0.01f, 1);
        assert(filter.update(true, 0, 0.01f, 250001) == 0);
        assert(filter.update(unattached, volts, amps, 250002) == amps);
        assert(filter.update(true, 0, 0.01f, 250003) == 0.01f);
        assert(filter.update(true, 0, 0.01f, 500002) == 0.01f);
        assert(filter.update(true, 0, 0.01f, 500003) == 0);
    };
    verifyRelease(false, 0, 0.01f);
    verifyRelease(true, 0.800f, 0.01f);
    verifyRelease(true, 5, 0.01f);
    verifyRelease(true, 0, 0.030f);
    verifyRelease(true, 0, -0.030f);
    verifyRelease(true, std::numeric_limits<float>::quiet_NaN(), 0.01f);
}
