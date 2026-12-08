import UIKit
import MediaPlayer
import Capacitor
#if canImport(ActivityKit)
import ActivityKit
#endif

#if canImport(ActivityKit)
@available(iOS 16.2, *)
public struct LyricaActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        public var title: String
        public var artist: String
        public var lyric: String
        public var nextLyric: String
        public var playing: Bool
        public var progress: Double

        public init(title: String, artist: String, lyric: String, nextLyric: String = "", playing: Bool = true, progress: Double = 0) {
            self.title = title
            self.artist = artist
            self.lyric = lyric
            self.nextLyric = nextLyric
            self.playing = playing
            self.progress = progress
        }
    }

    public var source: String
    public init(source: String = "Lyrica") {
        self.source = source
    }
}
#endif

@objc(LyricaDynamicIslandPlugin)
public class LyricaDynamicIslandPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LyricaDynamicIslandPlugin"
    public let jsName = "LyricaDynamicIsland"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]

    @objc func update(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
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
                    call.resolve(["started": true, "id": act.id])
                } catch {
                    call.resolve(["error": error.localizedDescription])
                }
            }
        }
        #else
        call.resolve(["supported": false])
        #endif
    }

    @objc func stop(_ call: CAPPluginCall) {
        #if canImport(ActivityKit)
        guard #available(iOS 16.2, *) else { call.resolve(); return }
        Task {
            for act in Activity<LyricaActivityAttributes>.activities {
                await act.end(nil, dismissalPolicy: .immediate)
            }
            call.resolve(["stopped": true])
        }
        #else
        call.resolve()
        #endif
    }
}

@objc(LyricaMediaSyncPlugin)
public class LyricaMediaSyncPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LyricaMediaSyncPlugin"
    public let jsName = "LyricaMediaSync"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getNowPlaying", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "control", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openNotificationSettings", returnType: CAPPluginReturnPromise)
    ]

    private var requestedAuth = false
    private var lastArtKey = ""
    private var lastArtDataUrl: String?

    @objc func getNowPlaying(_ call: CAPPluginCall) {
        let status = MPMediaLibrary.authorizationStatus()
        if status == .notDetermined && !requestedAuth {
            requestedAuth = true
            MPMediaLibrary.requestAuthorization { _ in }
        }

        if status != .authorized {
            call.resolve([
                "track": NSNull(),
                "spotifyRunning": false,
                "musicRunning": false,
                "permissionError": status == .denied || status == .restricted ? "Apple Music" : ""
            ])
            return
        }

        let player = MPMusicPlayerController.systemMusicPlayer
        guard let item = player.nowPlayingItem, let title = item.title, !title.isEmpty else {
            call.resolve([
                "track": NSNull(),
                "spotifyRunning": false,
                "musicRunning": true,
                "permissionError": ""
            ])
            return
        }

        let artist = item.artist ?? item.albumArtist ?? ""
        let album = item.albumTitle ?? ""
        let dur = item.playbackDuration > 0 ? item.playbackDuration : 200.0
        let pos = max(0, player.currentPlaybackTime.isNaN ? 0 : player.currentPlaybackTime)
        let isPlaying = player.playbackState == .playing

        let artKey = "\(title)|\(artist)"
        if artKey != lastArtKey {
            lastArtKey = artKey
            lastArtDataUrl = nil
            if let img = item.artwork?.image(at: CGSize(width: 240, height: 240)),
               let jpg = img.jpegData(compressionQuality: 0.78) {
                lastArtDataUrl = "data:image/jpeg;base64,\(jpg.base64EncodedString())"
            }
        }

        var track: [String: Any] = [
            "source": "Apple Music",
            "title": title,
            "artist": artist,
            "album": album,
            "duration": dur,
            "position": pos,
            "playing": isPlaying,
            "t": Int(Date().timeIntervalSince1970 * 1000)
        ]
        if let art = lastArtDataUrl {
            track["art"] = art
        }

        call.resolve([
            "track": track,
            "spotifyRunning": false,
            "musicRunning": true,
            "permissionError": ""
        ])
    }

    @objc func control(_ call: CAPPluginCall) {
        let action = call.getString("action") ?? ""
        let target = call.getString("target") ?? ""
        let value = call.getDouble("value") ?? 0

        if action == "open" {
            let urlStr = target.lowercased().contains("spotify") ? "spotify://" : "music://"
            DispatchQueue.main.async {
                if let url = URL(string: urlStr) {
                    UIApplication.shared.open(url, options: [:], completionHandler: nil)
                }
            }
            call.resolve(["ok": true])
            return
        }

        let player = MPMusicPlayerController.systemMusicPlayer
        switch action {
        case "playpause":
            if player.playbackState == .playing { player.pause() } else { player.play() }
        case "next":
            player.skipToNextItem()
        case "prev":
            player.skipToPreviousItem()
        case "seek":
            player.currentPlaybackTime = max(0, value)
        default:
            break
        }
        call.resolve(["ok": true])
    }

    @objc func openNotificationSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let url = URL(string: UIApplication.openSettingsURLString) {
                UIApplication.shared.open(url, options: [:], completionHandler: nil)
            }
        }
        call.resolve()
    }
}

@objc(LyricaBridgeViewController)
class LyricaBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(LyricaMediaSyncPlugin())
        bridge?.registerPluginInstance(LyricaDynamicIslandPlugin())
    }
}

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        return true
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }
}
