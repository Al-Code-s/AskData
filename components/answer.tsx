"use client";
import { useRef, useState } from "react";
import { Check, Send } from "lucide-react";
import { Answers, Draft, numberedQuestionTitle } from "@/lib/survey";
import { action, Feedback, useAction } from "./client";

export function Answer({draft,slug,versionId,preview=false}:{draft:Draft;slug?:string;versionId?:string;preview?:boolean}) {
  const [answers,setAnswers] = useState<Answers>({});
  const [done,setDone] = useState(false);
  const requestId = useRef("");
  const task = useAction();
  if (done) return <div className="panel empty"><span className="icon-tile"><Check size={28}/></span><h2>答卷提交成功</h2><p>感谢你的参与。</p></div>;
  const answered = Object.values(answers).filter(value => value.length > 0).length;
  return <form className="answer-form stack" onSubmit={e=>{
    e.preventDefault();
    if(preview) return;
    task.run(async()=>{
      requestId.current ||= crypto.randomUUID?.() ?? uuid();
      await action("submit",{slug,versionId,requestId:requestId.current,answers});
      setDone(true);
    });
  }}>
    <div className="panel answer-heading"><span className="tag">论文问卷调查</span><h1>{draft.title || "未命名问卷"}</h1>{draft.description && <p>{draft.description}</p>}
      <div className="progress-label">已填写 {answered} / {draft.questions.length} 题</div><progress aria-label="填写进度" max={draft.questions.length || 1} value={answered}/></div>
    {draft.questions.map((q,i)=><fieldset key={q.id} className="panel answer-question">
      <div className="question-label"><span>{q.type==="multiple"?"多选":q.type==="single"?"单选":"问答"}</span>{q.required && <span className="required">必填</span>}</div>
      <h2 id={"label-"+q.id}>{numberedQuestionTitle(q.title,i)}</h2>
      {q.type==="text" ? <textarea aria-labelledby={"label-"+q.id} rows={4} maxLength={1000} required={q.required} placeholder="请填写你的回答"
        value={typeof answers[q.id]==="string"?answers[q.id]:""} onChange={e=>{const value=e.target.value;setAnswers(a=>({...a,[q.id]:value}));}}/> :
        <div className="answer-options">{q.options.map(o=>{
          const value = answers[q.id];
          const checked = Array.isArray(value)?value.includes(o.id):value===o.id;
          return <label className={"answer-option"+(checked?" chosen":"")} key={o.id}><input type={q.type==="single"?"radio":"checkbox"}
            name={q.id} checked={checked} required={q.type==="single" && q.required}
            onChange={e=>{
              const isChecked = e.target.checked;
              setAnswers(a=>{
                if(q.type==="single") return {...a,[q.id]:o.id};
                const current = a[q.id];
                const previous = Array.isArray(current) ? current : [];
                return {...a,[q.id]:isChecked ? [...previous,o.id] : previous.filter(v=>v!==o.id)};
              });
            }}/><span>{o.label || "未填写选项"}</span></label>;
        })}</div>}
    </fieldset>)}
    <Feedback {...task}/>
    {!preview && <button className="button primary answer-submit" disabled={task.busy}><Send size={17}/> {task.busy?"提交中…":"提交答卷"}</button>}
  </form>;
}

function uuid() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
}
export const newId = () => crypto.randomUUID?.() ?? uuid();
