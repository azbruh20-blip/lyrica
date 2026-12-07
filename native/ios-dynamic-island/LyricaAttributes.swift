import ActivityKit
import Foundation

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
