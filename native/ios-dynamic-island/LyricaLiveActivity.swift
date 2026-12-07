import ActivityKit
import SwiftUI
import WidgetKit

/// Rotating 3D Vinyl Record Disk View for iPhone Dynamic Island & Lock Screen Live Activity
@available(iOS 16.2, *)
struct RotatingVinylDiskView: View {
    let size: CGFloat
    let playing: Bool

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: !playing)) { timeline in
            let angle = playing ? timeline.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 4.0) * 90.0 : 0
            ZStack {
                Circle()
                    .fill(
                        AngularGradient(
                            gradient: Gradient(colors: [.cyan, .purple, .pink, .orange, .cyan]),
                            center: .center
                        )
                    )
                    .frame(width: size + 4, height: size + 4)
                    .blur(radius: size * 0.14)
                    .opacity(0.65)

                Circle()
                    .fill(
                        RadialGradient(
                            colors: [Color(red: 0.12, green: 0.13, blue: 0.18), Color.black],
                            center: .center,
                            startRadius: size * 0.08,
                            endRadius: size * 0.5
                        )
                    )
                    .frame(width: size, height: size)
                    .overlay(
                        Circle()
                            .strokeBorder(
                                AngularGradient(
                                    colors: [.white.opacity(0.35), .clear, .cyan.opacity(0.35), .pink.opacity(0.28), .clear],
                                    center: .center
                                ),
                                lineWidth: max(1.2, size * 0.06)
                            )
                    )
                    .overlay(
                        Circle()
                            .strokeBorder(.white.opacity(0.14), lineWidth: 0.75)
                            .padding(size * 0.14)
                    )
                    .overlay(
                        Circle()
                            .fill(
                                LinearGradient(
                                    colors: [.cyan, .purple, .pink],
                                    startPoint: .topLeading,
                                    endPoint: .bottomTrailing
                                )
                            )
                            .frame(width: size * 0.42, height: size * 0.42)
                    )
                    .overlay(
                        Circle()
                            .fill(Color.black)
                            .frame(width: size * 0.14, height: size * 0.14)
                    )
                    .rotationEffect(.degrees(angle))
            }
        }
        .frame(width: size, height: size)
    }
}

@available(iOS 16.2, *)
struct WaveformBarsView: View {
    let playing: Bool
    var body: some View {
        HStack(spacing: 2.5) {
            ForEach(0..<4, id: \.self) { i in
                Capsule()
                    .fill(LinearGradient(colors: [.cyan, .purple, .pink], startPoint: .top, endPoint: .bottom))
                    .frame(width: 2.5, height: playing ? CGFloat([10, 16, 12, 15][i]) : 5)
            }
        }
    }
}

@available(iOS 16.2, *)
struct LyricaLiveActivityWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: LyricaActivityAttributes.self) { context in
            // Lock Screen / Banner Live Activity
            HStack(spacing: 14) {
                RotatingVinylDiskView(size: 46, playing: context.state.playing)
                VStack(alignment: .leading, spacing: 3) {
                    Text(context.state.lyric.isEmpty ? context.state.title : context.state.lyric)
                        .font(.system(size: 15, weight: .bold, design: .rounded))
                        .foregroundStyle(.white)
                        .lineLimit(2)
                    Text("\(context.state.title) · \(context.state.artist)")
                        .font(.caption)
                        .foregroundStyle(.white.opacity(0.65))
                        .lineLimit(1)
                }
                Spacer(minLength: 4)
                WaveformBarsView(playing: context.state.playing)
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .activityBackgroundTint(Color(red: 0.05, green: 0.06, blue: 0.11).opacity(0.9))
            .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    RotatingVinylDiskView(size: 44, playing: context.state.playing)
                        .padding(.leading, 4)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    WaveformBarsView(playing: context.state.playing)
                        .padding(.trailing, 6)
                }
                DynamicIslandExpandedRegion(.center) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(context.state.title)
                            .font(.system(size: 14, weight: .bold))
                            .foregroundStyle(.white)
                            .lineLimit(1)
                        Text(context.state.artist)
                            .font(.system(size: 11, weight: .medium))
                            .foregroundStyle(.white.opacity(0.65))
                            .lineLimit(1)
                    }
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(spacing: 6) {
                        Text(context.state.lyric.isEmpty ? "Listening live with Lyrica…" : context.state.lyric)
                            .font(.system(size: 16, weight: .bold, design: .rounded))
                            .foregroundStyle(.white)
                            .multilineTextAlignment(.center)
                            .lineLimit(2)
                        if !context.state.nextLyric.isEmpty {
                            Text(context.state.nextLyric)
                                .font(.system(size: 12, weight: .medium))
                                .foregroundStyle(.white.opacity(0.48))
                                .lineLimit(1)
                        }
                    }
                    .padding(.top, 4)
                }
            } compactLeading: {
                RotatingVinylDiskView(size: 22, playing: context.state.playing)
            } compactTrailing: {
                WaveformBarsView(playing: context.state.playing)
            } minimal: {
                RotatingVinylDiskView(size: 20, playing: context.state.playing)
            }
        }
    }
}
