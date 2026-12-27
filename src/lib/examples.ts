import type { Outline, OutlineChapter, ProjectInfo, ReportDetail, ChapterOut } from "./api/types";

// 原型用虚构项目展示不同的处理进度，不读取任何生产记录。
const presets: [string, string, string, string, string, number, number][] = [
  ["erdos", "鄂尔多斯风光制氢一体化示范项目", "内蒙古 · 鄂尔多斯", "碱性电解水制氢", "年产绿氢 1 万吨", 6, 21],
  ["zhangjiakou", "张家口绿氢制备示范项目", "河北 · 张家口", "PEM 电解水制氢", "年产绿氢 5000 吨", 0, 20],
  ["baotou", "包头风光储氢一体化项目", "内蒙古 · 包头", "风光制氢与储氢", "年产绿氢 8000 吨", 3, 18],
  ["dongying", "东营综合加氢站建设项目", "山东 · 东营", "综合加氢站", "日加氢能力 1000 公斤", 9, 16],
];

export function projectFrom(text: string): ProjectInfo {
  const label = (name: string) => text.match(new RegExp("(?:" + name + ")[：:]\\s*([^，。；,;\\n]{1,60})"))?.[1]?.trim();
  const city = text.match(/鄂尔多斯|东营|张家口|包头/)?.[0] || "";
  const location = label("地点|项目所在地") || text.match(/(?:拟在|选址于|位于|在)([^，。；,;\n]{2,22}?)(?=建设|新建|规划|拟建|开展|，|。|$)/)?.[1] || city;
  const place = location.replace(/^(内蒙古|山东|河北)(省|自治区)?(?=.)/, "$1 · ");
  const explicit = label("项目名称|项目名");
  const name = explicit || text.match(/(?:新建|建设|拟建|规划)([^，。；,;\n]{2,38})/)?.[1];
  const topic = /加氢站/.test(text) ? "综合加氢站" : /储运|配送/.test(text) ? "绿氢储运中心" : "绿氢制备项目";
  const route = label("技术路线|工艺") || text.match(/(?:采用|工艺为)([^，。；,;\n]{2,42})/)?.[1]?.replace(/工艺$/, "")
    || text.match(/PEM\s*电解水制氢|碱性电解水制氢|风光制氢|综合加氢站|储运|光伏制氢|电解水制氢/i)?.[0] || "";
  const scale = label("建设规模|规模") || text.match(/(?:年产(?:绿氢|氢气|氢)?|日加氢能力|日配送能力|日供氢|日产氢?|年供氢|年制氢)\s*[\d,.]+\s*万?\s*(?:吨|公斤|千克|kg|t)/i)?.[0] || "";
  const short = name || (text.includes("氢") ? topic : text.split(/[，。；,;\n]/)[0].slice(0, 24) || "示例项目");
  return {
    project_name: (!explicit && city && !short.includes(city) ? city : "") + short,
    client: label("客户|委托单位") || "",
    tech_route: route,
    scale,
    location: place,
  };
}

const titles = [
  "第一章 总论", "第二章 项目背景及必要性", "第三章 市场分析与预测",
  "第四章 建设方案与技术方案", "第五章 环境保护与安全生产", "第六章 投资估算与资金筹措",
  "第七章 财务评价", "第八章 风险分析与对策", "第九章 结论与建议",
];

function focus(info: ProjectInfo) {
  const kind = info.project_name + info.tech_route;
  if (/加氢站/.test(kind)) return ["车队补能需求", "站点与车辆服务范围", "逐日车辆到站记录和补能需求清单"];
  if (/储运|配送/.test(kind)) return ["收发两端交付需求", "储运节点与交付边界", "供需两端的交接记录和运输台账"];
  return ["下游用户与用氢需求", "制氢单元与供电边界", "分时供电记录和下游用氢计划"];
}

export function template(info: ProjectInfo): Outline {
  const [market, scope] = focus(info);
  const subtitles = [
    ["项目概况", "编制依据", "研究结论"],
    ["建设背景", "现有条件", "待解决的问题"],
    [market, "意向与签约量", "情景假设"],
    [scope, "技术路线", "外部配套条件"],
    ["环境资料清单", "专项审查进度", "待核实事项"],
    ["估算范围", "报价与依据", "资金来源"],
    ["测算边界", "收入与成本口径", "敏感因素"],
    ["需求变化", "进度偏差", "跟踪计划"],
    ["阶段性结论", "待补材料", "下一步安排"],
  ];
  return { chapters: titles.map((title, i) => ({ title, subtitles: subtitles[i] })) };
}

export function body(info: ProjectInfo, chapter: OutlineChapter, seq: number): string {
  const [market, scope, evidence] = focus(info);
  const place = info.location.replace(" · ", "") || "拟建区域";
  const size = info.scale || "规模待补充";
  const route = info.tech_route || "技术路线待补充";
  const copy = [
    [
      info.project_name + "拟在" + place + "开展。需求中记录的方案为" + route + "，" + size + "。",
      "当前底稿仅使用演示需求和已确认的大纲。每件补充材料都要留下提供人、日期和适用范围，以便下一次复核。",
      "本轮先明确哪些信息可追溯。供需数据、工程条件和专项意见仍待补齐，项目可行性尚待论证。",
    ],
    [
      "项目组希望了解" + place + "的供给条件能否与实际使用场景衔接。先按月份整理" + evidence + "。",
      "把现有设施、计划新增设施和需要第三方提供的条件分开登记。缺少书面依据的条件单独标为待核实。",
      "请需求方选一个有代表性的月份，说明现有方式在哪个环节遇到困难，再对照拟建方案的覆盖范围。",
    ],
    [
      "本节关注" + market + "。项目描述中的“" + size + "”属于拟建规模，实际需求需要另行取证。",
      "按用户汇总已签合同、意向记录和访谈反馈。对同一用户的多次询价，标记对应关系，避免重复统计。",
      "分别整理按期交付与延期交付两种情景。列明差异来自哪些记录，未确认的需求不填入已签约栏。",
    ],
    [
      "以" + scope + "为本轮讨论范围。请各方在同一张系统边界图上标明交接位置、负责单位与待补资料。",
      "需求中选择了“" + route + "”。将方案说明、设计条件及备选路线的资料按版本归档，留给专业人员复核。",
      "对照外部条件清单，注明已取得的书面确认及仍在沟通的接口。示例不提供工程设计参数。",
    ],
    [
      "本章预留专项文件索引。每项记录需能对应具体文档、编制单位、版本和审查日期。",
      "环境与安全相关结论由具备相应资质的专业人员出具。演示报告没有录入任何专项批复。",
      "由项目负责人汇总缺少的意见、负责单位和反馈日期，收到正式文件后再更新状态。",
    ],
    [
      "先注明估算包含哪些工作，哪些已由配套方承担。范围与第四章的交接边界逐项对应。",
      "分列报价来源、日期、币种、计量单位和有效期。示例没有设备报价，相关金额留空。",
      "将资金意向、已签文件和需要补证的事项分别归档，保留各自确认日期。",
    ],
    [
      "本章只列出需要核对的资料。建设周期、投运时间与实际交付量需使用相同的统计期间。",
      "把第三章的需求清单与第六章的报价逐项对照。核对合同的计量单位、结算周期及资料版本。",
      "标出需求变化和延期交付影响的表格。缺少真实数据时保留空项，本示例不计算收益指标。",
    ],
    [
      "当意向用户推迟用氢计划，记录受影响的交付月份、对应材料及最近确认日期。",
      "对照里程碑清单，把计划与实际完成时间放在同一行，并说明偏差会影响哪些后续章节。",
      "为每个待核问题安排一位跟进人，注明需要的文件、反馈日期和关闭条件。",
    ],
    [
      "本次编制已将“" + info.project_name + "”的需求整理成九章工作稿。资料尚不完备，暂不作可行性判断。",
      "优先补齐" + evidence + "，再核对工程范围、询价文件及专项审查意见。",
      "复核时按来源逐条勾选。材料发生变化时先更新对应章节，保留修改记录，再提交下一轮讨论。",
    ],
  ][seq - 1];
  const headings = chapter.subtitles.length ? chapter.subtitles : ["本章说明"];
  const original = template(info).chapters[seq - 1].subtitles;
  // 章节内排序时，跟着小标题移动已有示例段落。自定义标题留出补充说明。
  return headings.map((heading) => {
    const i = original.findIndex((name) => heading === name || heading.startsWith(name));
    const content = i >= 0 ? copy[i] : "请补充“" + heading + "”对应的依据、负责单位与核对日期。";
    return "## " + heading + "\n\n" + content;
  }).join("\n\n");
}

export function chaptersOf(id: string, outline: Outline, info: ProjectInfo, count = 0): ChapterOut[] {
  return outline.chapters.map((chapter, i) => ({
    ...structuredClone(chapter), id: id + "-" + (i + 1), seq: i + 1,
    status: i < count ? "已完成" : "未开始",
    content: i < count ? body(info, chapter, i + 1) : null, failure_reason: null,
  }));
}

export function examples(): ReportDetail[] {
  return presets.map(([id, project_name, location, tech_route, scale, count, day]) => {
    const info = { project_name, location, tech_route, scale, client: "示例委托方" };
    const outline = template(info);
    const date = "2026-12-" + day + "T04:00:00.000Z";
    return {
      id, name: project_name + "可行性研究报告", created_at: date, updated_at: date,
      status: count === 9 ? "内容已生成" : count ? "内容生成中" : "大纲待确认",
      project_info: info, outline, outline_edited: false,
      requirement_text: "拟在" + location.replace(" · ", "") + "开展" + project_name + "，采用" + tech_route + "，" + scale + "。",
      chapters: count ? chaptersOf(id, outline, info, count) : [],
    };
  });
}
