import { z } from "zod";

export const M3UEntrySchema = z.object({
  name: z.string(),
  url: z.string().url(),
  tvgId: z.string().optional(),
  tvgName: z.string().optional(),
  tvgLogo: z.string().url().optional(),
  tvgShift: z.string().optional(),
  groupTitle: z.string().optional(),
  tvgChno: z.string().optional(),
  tvgRec: z.string().optional(),
  radio: z.boolean().optional(),
  httpReferrer: z.string().optional(),
  userAgent: z.string().optional(),
  attributes: z.record(z.string()).optional(),
});

export type M3UEntry = z.infer<typeof M3UEntrySchema>;

export const IPTVChannelSchema = z.object({
  id: z.string(),
  name: z.string(),
  group: z.string().optional(),
  logo: z.string().url().optional(),
  tvgId: z.string().optional(),
  tvgName: z.string().optional(),
  tvgLogo: z.string().url().optional(),
  tvgShift: z.string().optional(),
  isLive: z.boolean(),
  streamUrl: z.string().url(),
  referrer: z.string().optional(),
  userAgent: z.string().optional(),
  sourceId: z.string().optional(),
  sortOrder: z.number().optional(),
});

export type IPTVChannel = z.infer<typeof IPTVChannelSchema>;

export const EPGEventSchema = z.object({
  id: z.string(),
  channelId: z.string(),
  title: z.string(),
  description: z.string().optional(),
  start: z.number(),
  end: z.number(),
  category: z.string().optional(),
  icon: z.string().url().optional(),
  season: z.number().optional(),
  episode: z.number().optional(),
});

export type EPGEvent = z.infer<typeof EPGEventSchema>;

export const XMLTVChannelSchema = z.object({
  id: z.string(),
  displayName: z.array(z.object({
    lang: z.string().optional(),
    value: z.string(),
  })),
  icon: z.array(z.object({
    src: z.string().url(),
    width: z.string().optional(),
    height: z.string().optional(),
  })).optional(),
  url: z.string().optional(),
});

export type XMLTVChannel = z.infer<typeof XMLTVChannelSchema>;

export const XMLTVProgrammeSchema = z.object({
  channel: z.string(),
  start: z.string(),
  stop: z.string(),
  title: z.array(z.object({
    lang: z.string().optional(),
    value: z.string(),
  })),
  desc: z.array(z.object({
    lang: z.string().optional(),
    value: z.string(),
  })).optional(),
  category: z.array(z.object({
    lang: z.string().optional(),
    value: z.string(),
  })).optional(),
  icon: z.array(z.object({
    src: z.string().url(),
  })).optional(),
  "episode-num": z.array(z.object({
    system: z.string().optional(),
    value: z.string(),
  })).optional(),
  /** Decoded from `episode-num system="xmltv_ns"`; 1-based like the rest of the app. */
  season: z.number().optional(),
  episode: z.number().optional(),
  "video-present": z.string().optional(),
  "audio-present": z.string().optional(),
  "previously-shown": z.string().optional(),
  "new": z.string().optional(),
  "subtitles": z.string().optional(),
  "rating": z.array(z.object({
    system: z.string().optional(),
    value: z.string(),
  })).optional(),
  "star-rating": z.array(z.object({
    value: z.string(),
  })).optional(),
});

export type XMLTVProgramme = z.infer<typeof XMLTVProgrammeSchema>;

export const XtreamCategorySchema = z.object({
  category_id: z.string(),
  category_name: z.string(),
  parent_id: z.number().optional(),
});

export type XtreamCategory = z.infer<typeof XtreamCategorySchema>;

export const XtreamStreamSchema = z.object({
  num: z.number(),
  name: z.string(),
  stream_type: z.string(),
  stream_id: z.number(),
  stream_icon: z.string().optional(),
  epg_channel_id: z.string().optional(),
  added: z.string().optional(),
  is_adult: z.number().optional(),
  category_id: z.string().optional(),
  custom_sid: z.string().optional(),
  tv_archive: z.number().optional(),
  tv_archive_duration: z.number().optional(),
  direct_source: z.string().optional(),
  tv_archive_server: z.number().optional(),
  duration: z.string().optional(),
  duration_secs: z.number().optional(),
});

export type XtreamStream = z.infer<typeof XtreamStreamSchema>;

export const XtreamEPGSchema = z.object({
  channel_id: z.string(),
  start: z.number(),
  stop: z.number(),
  title: z.string(),
  description: z.string().optional(),
  icon: z.string().optional(),
  category: z.string().optional(),
});

export type XtreamEPG = z.infer<typeof XtreamEPGSchema>;

export const IPTVSourceSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(["m3u", "xtream"]),
  url: z.string().url(),
  username: z.string().optional(),
  password: z.string().optional(),
  epgUrl: z.string().url().optional(),
  isEnabled: z.boolean(),
  isGlobal: z.boolean(),
  lastSync: z.number().optional(),
  channelCount: z.number(),
});

export type IPTVSource = z.infer<typeof IPTVSourceSchema>;

export interface ParsedM3U {
  channels: IPTVChannel[];
  groups: string[];
  errors: string[];
}

export interface ParsedEPG {
  channels: XMLTVChannel[];
  programmes: XMLTVProgramme[];
  errors: string[];
}