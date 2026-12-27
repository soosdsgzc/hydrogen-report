import { strToU8, zipSync } from "fflate";
import type { ExportDocxResult, ReportDetail } from "./api/types";
import { chapterHeading, parseChapterContent } from "./content";

const w = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const doc = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const pkg = "http://schemas.openxmlformats.org/package/2006/relationships";
const mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const xml = (text: string) => strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + text);
const escape = (text: string) => text
  .replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, "")
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function paragraph(text: string, style = "Normal") {
  return '<w:p><w:pPr><w:pStyle w:val="' + style + '"/></w:pPr><w:r><w:t xml:space="preserve">' +
    escape(text) + "</w:t></w:r></w:p>";
}

function style(name: string, size: number, color: string, before = 0, level?: number) {
  const heading = level !== undefined;
  const page = level === 0 ? "<w:pageBreakBefore/>" : "";
  const outline = heading ? '<w:outlineLvl w:val="' + level + '"/>' : "";
  const props = (heading ? "<w:keepNext/>" : "") + page +
    '<w:spacing w:before="' + before + '" w:after="160" w:line="380" w:lineRule="auto"/>' + outline;
  return '<w:style w:type="paragraph" w:styleId="' + name + '"' + (name === "Normal" ? ' w:default="1"' : "") +
    '><w:name w:val="' + name + '"/><w:qFormat/><w:pPr>' + props + '</w:pPr><w:rPr>' +
    '<w:rFonts w:ascii="Arial" w:eastAsia="微软雅黑" w:hAnsi="Arial"/>' + (size >= 26 ? "<w:b/>" : "") +
    '<w:color w:val="' + color + '"/><w:sz w:val="' + size + '"/></w:rPr></w:style>';
}

export function exportDocument(report: ReportDetail): ExportDocxResult {
  const info = report.project_info;
  const paragraphs = [
    paragraph("氢研    /    示例工作稿", "Kicker"),
    paragraph(report.name, "Title"),
    paragraph([info.location, info.tech_route, info.scale].filter(Boolean).join("    ·    ")),
    paragraph("仅演示报告编排与导出。正文来自本地模板，未核实项目数据，不作为工程、投资或审批依据。", "Note"),
    paragraph("目录", "Heading2"),
    ...report.chapters.map((chapter) => paragraph(chapterHeading(chapter))),
  ];
  for (const chapter of report.chapters) {
    paragraphs.push(paragraph(chapterHeading(chapter), "Heading1"));
    for (const block of parseChapterContent(chapter.content || "")) {
      if (block.type === "list") {
        block.items.forEach((item, i) => paragraphs.push(paragraph((block.ordered ? i + 1 + ". " : "• ") + item)));
      } else {
        paragraphs.push(paragraph(block.text, block.type === "heading" ? "Heading2" : "Normal"));
      }
    }
  }
  const data = zipSync({
    "[Content_Types].xml": xml('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="' + mime + '.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>'),
    "_rels/.rels": xml('<Relationships xmlns="' + pkg + '"><Relationship Id="rId1" Type="' + doc +
      '/officeDocument" Target="word/document.xml"/></Relationships>'),
    "word/_rels/document.xml.rels": xml('<Relationships xmlns="' + pkg + '"><Relationship Id="rId1" Type="' + doc +
      '/styles" Target="styles.xml"/><Relationship Id="rId2" Type="' + doc + '/footer" Target="footer1.xml"/></Relationships>'),
    "word/styles.xml": xml('<w:styles xmlns:w="' + w + '">' + [
      style("Normal", 22, "192C32"), style("Kicker", 24, "006962", 440), style("Title", 46, "004846", 320),
      style("Heading1", 36, "004846", 200, 0), style("Heading2", 28, "006962", 240, 1),
      style("Note", 20, "536870", 180),
    ].join("") + "</w:styles>"),
    "word/footer1.xml": xml('<w:ftr xmlns:w="' + w + '"><w:p><w:pPr><w:pStyle w:val="Note"/></w:pPr>' +
      '<w:r><w:t xml:space="preserve">氢研   /   示例工作稿                                        </w:t></w:r>' +
      '<w:fldSimple w:instr="PAGE"/></w:p></w:ftr>'),
    "word/document.xml": xml('<w:document xmlns:w="' + w + '" xmlns:r="' + doc + '"><w:body>' +
      paragraphs.join("") + '<w:sectPr><w:footerReference w:type="default" r:id="rId2"/>' +
      '<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1380" w:right="1440" w:bottom="1380" w:left="1440" ' +
      'w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>'),
  }, { level: 6 });
  const short = [...info.project_name.replace(/[\x00-\x1f\\/:*?"<>|\u202a-\u202e\u2066-\u2069]/g, "").trim()].slice(0, 48).join("");
  return {
    blob: new Blob([new Uint8Array(data)], { type: mime }),
    filename: (short || "氢研") + "·可研报告（示例）.docx",
  };
}
