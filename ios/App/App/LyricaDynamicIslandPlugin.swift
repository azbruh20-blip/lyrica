import Foundation
import Capacitor
import ActivityKit

@objc(LyricaDynamicIslandPlugin)
public class LyricaDynamicIslandPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LyricaDynamicIslandPlugin"
    public let jsName = "LyricaDynamicIsland"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]

    private var currentActivityId: String?

    @objc func update(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *), ActivityAuthorizationInfo().areActivitiesEnabled else {
            call.resolve(["supported": false])
            return
        }
        let state = LyricaActivityAttributes.ContentState(
            title: call.getString("title") ?? "Lyrica",
            artist: call.getString("artist") ?? "",
            lyric: call.getString("lyric") ?? "",
            nextLyric: call.getString("nextLyric") ?? "",
            playing: call.getBool("playing") ?? true,
            progress: call.getDouble("progress") ?? 0
        )
        Task {
            if let existing = Activity<LyricaActivityAttributes>.activities.first {
                await existing.update(ActivityContent(state: state, staleDate: nil))
                call.resolve(["updated": true, "id": existing.id])
            } else {
                do {
                    let act = try Activity.request(
                        attributes: LyricaActivityAttributes(source: "Lyrica"),
                        content: ActivityContent(state: state, staleDate: nil),
                        pushType: nil
                    )
                    self.currentActivityId = act.id
                    call.resolve(["started": true, "id": act.id])
                } catch {
                    call.resolve(["error": error.localizedDescription])
                }
            }
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else { call.resolve(); return }
        Task {
            for act in Activity<LyricaActivityAttributes>.activities {
                await act.end(nil, dismissalPolicy: .immediate)
            }
            call.resolve(["stopped": true])
        }
    }
}
