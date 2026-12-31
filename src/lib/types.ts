export type Ratio = "9:16" | "1:1" | "16:9";
export type TemplateId = "signal" | "studio" | "paper" | "neon";
export type WaveStyle = "bars" | "mirror" | "line" | "dots";
export type CaptionStyle = "karaoke" | "block" | "minimal";
export type Position = "top" | "middle" | "bottom";
export type ProjectStatus = "draft" | "rendering" | "ready" | "failed";

export interface CaptionSegment {
  id: string;
  start: number; // seconds, relative to the clip (after trim)
  end: number;
  text: string;
}

export interface Project {
  id: string;
  title: string;
  episode: string;
  createdAt: number;
  updatedAt: number;
  audioId: string; // IndexedDB key of the source audio blob
  audioName: string;
  duration: number; // full source duration (s)
  thumbPeaks: number[]; // 96 points 0..1 for cards
  trim: { start: number; end: number };
  template: TemplateId;
  ratio: Ratio;
  waveform: {
    style: WaveStyle;
    color: string;
    position: Position;
    barWidth: number; // px at 1080 width
    gap: number;
    sensitivity: number; // 0..100
    matchAccent: boolean;
  };
  captions: {
    enabled: boolean;
    style: CaptionStyle;
    size: number; // 60..140 %
    position: Position;
    transcript: string;
    segments: CaptionSegment[];
  };
  background: {
    type: "template" | "solid" | "gradient" | "image";
    color: string;
    color2: string;
    image?: string; // data URL
    blur: number;
  };
  brand: { showArtwork: boolean; showHandle: boolean; showProgress: boolean };
  status: ProjectStatus;
  exports: { id: string; ratio: Ratio; createdAt: number; size: number; mime: string }[];
}

export interface BrandKit {
  showName: string;
  handle: string;
  artwork?: string; // data URL
  color: string;
  font: "DM Sans" | "Georgia" | "DM Mono";
  captionStyle: CaptionStyle;
}
