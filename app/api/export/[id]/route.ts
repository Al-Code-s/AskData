import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import ExcelJS from "exceljs";
import { Document, HeadingLevel, Packer, Paragraph } from "docx";
import { authenticate, InputError } from "@/lib/security";
import { respond } from "@/lib/http";
import { owned } from "@/lib/records";
import { reportVersions, variables } from "@/lib/report";
import { formatDate, questionStats } from "@/lib/survey";

export const runtime = "nodejs";

async function spss(payload:unknown) {
  const folder = await mkdtemp(path.join(tmpdir(),"askdata-"));
  try {
    const file = path.join(folder,"data.sav");
    await new Promise<void>((resolve,reject) => {
      const processHandle = spawn(process.env.SPSS_PYTHON || "python",[path.join(process.cwd(),"scripts","spss.py"),file],{
        windowsHide:true,timeout:40_000,stdio:["pipe","ignore","ignore"]
      });
      processHandle.on("error",reject);
      processHandle.on("close", code => code === 0 ? resolve() : reject(new Error("SPSS")));
      processHandle.stdin.on("error",reject);
      processHandle.stdin.end(JSON.stringify(payload));
    });
    return await readFile(file);
  } catch {
    throw new InputError("SPSS 导出失败，请检查服务端 Python 和 pyreadstat 配置",503);
  } finally { await rm(folder,{recursive:true,force:true}); }
}

export async function GET(request:Request, {params}:{params:Promise<{id:string}>}) {
  try {
    const user = await authenticate();
    const survey = await owned((await params).id,user.id);
    const query = new URL(request.url).searchParams;
    const format = query.get("format");
    const versions = await reportVersions(survey.id);
    const version = query.has("version") ? versions.find(v => v.id === query.get("version")) : versions[0];
    if (!version) throw new InputError("找不到可导出的问卷版本",404);
    const {draft,rows} = version;
    const fields = variables(draft);
    const values = rows.map(r => [r.id,r.createdAt.toISOString(),Number(r.generated),...fields.map(f => f.value(r.answers))]);
    const headers = ["RESPONSE_ID","SUBMITTED_AT","GENERATED",...fields.map(f => f.name)];
    let bytes: ArrayBuffer | Buffer;
    let type: string;
    if (format === "xlsx") {
      const workbook = new ExcelJS.Workbook();
      const data = workbook.addWorksheet("答卷");
      data.addRow(headers);
      values.forEach(row => data.addRow(row));
      const dictionary = workbook.addWorksheet("变量说明");
      dictionary.addRow(["变量","含义","编码"]);
      dictionary.addRows([
        ["RESPONSE_ID","答卷编号",""],["SUBMITTED_AT","提交时间（UTC）",""],["GENERATED","答卷来源","0=受访者；1=系统生成"],
        ...fields.map(f => [f.name,f.label,Object.entries(f.labels ?? {}).map(([code,label]) => code+"="+label).join("；")])
      ]);
      for (const sheet of [data,dictionary]) {
        sheet.getRow(1).font = {bold:true};
        sheet.views = [{state:"frozen",ySplit:1}];
        sheet.columns.forEach(column => {column.width=24;});
      }
      dictionary.getColumn(2).width=50;
      dictionary.getColumn(3).width=50;
      bytes = await workbook.xlsx.writeBuffer();
      type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    } else if (format === "docx") {
      const children = [
        new Paragraph({text:draft.title,heading:HeadingLevel.TITLE}),
        new Paragraph(`问卷版本 ${version.number}｜答卷 ${rows.length} 份｜系统生成 ${rows.filter(r => r.generated).length} 份`),
        new Paragraph("导出时间 " + formatDate(new Date()))
      ];
      questionStats(draft,rows).forEach((stat,i) => {
        children.push(new Paragraph({text:`${i+1}. ${stat.question.title}`,heading:HeadingLevel.HEADING_1}));
        children.push(new Paragraph(`有效作答人数 ${stat.total}`));
        stat.options.forEach(o => children.push(new Paragraph(`${o.label}：${o.count} 人（${stat.total ? (o.count/stat.total*100).toFixed(1) : "0.0"}%）`)));
        stat.texts.forEach(t => children.push(new Paragraph(t)));
      });
      bytes = await Packer.toBuffer(new Document({sections:[{children}]}));
      type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    } else if (format === "sav") {
      if (!rows.length) throw new InputError("该问卷版本暂无答卷，收到第一份答卷后可导出 SPSS",422);
      bytes = await spss({headers,values,fields:fields.map(({name,label,labels}) => ({name,label,labels}))});
      type = "application/octet-stream";
    } else throw new InputError("请选择有效的导出格式");
    const fileName = encodeURIComponent(draft.title.replace(/[\r\n]/g," ") + "-V" + version.number + "." + format);
    return new Response(new Uint8Array(bytes),{headers:{
      "Content-Type":type,"Content-Disposition":"attachment; filename*=UTF-8''"+fileName,"Cache-Control":"private, no-store"
    }});
  } catch (error) { return respond(error); }
}
