/** 演示版的工作台、报告及任务状态。 */

export type ProjectInfo = {
  project_name: string;
  client: string;
  tech_route: string;
  scale: string;
  location: string;
};

export type ReportOut = {
  id: string;
  name: string;
  status: string;
  created_at: string;
  updated_at: string;
  project_info: ProjectInfo;
};

export type OutlineChapter = {
  title: string;
  subtitles: string[];
};

export type Outline = {
  chapters: OutlineChapter[];
};

export type ChapterOut = {
  id: string;
  seq: number;
  title: string;
  subtitles: string[];
  status: string;
  content: string | null;
  failure_reason: string | null;
};

export type ReportDetail = ReportOut & {
  requirement_text: string;
  outline: Outline | null;
  outline_edited: boolean;
  chapters: ChapterOut[];
};

export type OutlineStreamDone = {
  outline: Outline;
  quality_notes: string[];
  attempt: number;
  report: {
    id: string;
    name: string;
    status: string;
  };
};

export type ChaptersTask = {
  report_id: string;
  mode: string;
  seqs: number[];
};

export type ExportDocxResult = {
  blob: Blob;
  filename: string;
};
