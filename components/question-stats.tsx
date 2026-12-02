import { numberedQuestionTitle, questionStats } from "@/lib/survey";

export function QuestionStats({stats,showText=false}:{stats:ReturnType<typeof questionStats>;showText?:boolean}) {
  return stats.map((stat,i) => <section className="panel content-panel stack" key={stat.question.id}>
    <h3>{numberedQuestionTitle(stat.question.title,i)}</h3>
    <small>有效作答 {stat.total} 份{stat.question.type==="multiple"?" · 占比以有效作答份数为分母":""}</small>
    {stat.options.map(option => {
      const ratio = stat.total ? option.count / stat.total * 100 : 0;
      return <div className="chart-row" key={option.id}><div className="spread"><span>{option.label}</span>
        <small>{option.count} 份 · {ratio.toFixed(1)}%</small></div><progress aria-label={option.label} max={100} value={ratio}/></div>;
    })}
    {showText && stat.texts.length > 0 && <details><summary>查看问答内容</summary>
      <ul className="open-answers">{stat.texts.slice(0,30).map((value,index)=><li key={index}>{value}</li>)}</ul>
      {stat.texts.length>30 && <p>此处显示前 30 条，完整内容可在答卷明细或导出文件查看。</p>}
    </details>}
  </section>);
}
