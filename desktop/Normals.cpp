#include <cmath>
#include <cstdint>
#include <algorithm>

// Horizontal bands share immutable source pixels and write disjoint rows.
extern "C" __declspec(dllexport) void __cdecl NormalRows(
    const uint16_t *src, uint8_t *rgb, int width, int height,
    int first, int end, float strength, int directX) {
    const auto channel = [](float x) {
        return static_cast<uint8_t>(std::clamp(128.f + 127.5f * x, 0.f, 255.f));
    };
    const float scale = strength / 65535.f;
    for (int y = first; y < end; ++y) {
        const auto row = src + y * width;
        const auto top = src + (y == 0 ? height - 1 : y - 1) * width;
        const auto bottom = src + (y + 1 == height ? 0 : y + 1) * width;
        auto out = rgb + 3 * y * width;
        for (int x = 0; x < width; ++x) {
            const float dx = scale * (row[x ? x - 1 : width - 1] -
                                      row[x + 1 == width ? 0 : x + 1]);
            const float dy = scale * (bottom[x] - top[x]) * (directX ? -1.f : 1.f);
            const float z = 1.f / std::sqrt(1.f + dx * dx + dy * dy);
            *out++ = channel(dx * z);
            *out++ = channel(dy * z);
            *out++ = channel(z);
        }
    }
}
