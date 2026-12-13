import React, { useEffect, useState } from "react";
import api, { errMsg } from "../api";
import OpenClasses from "../components/OpenClasses";
import AttTable from "../components/AttTable";

const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function Attendance() {
  const [view, setView] = useState("monthly");
  const [month, setMonth] = useState(thisMonth());
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setErr("");
    api.get("/student/attendance/summary", { params: { month, year } })
      .then(r => setData(r.data))
      .catch(x => setErr(errMsg(x)));
  }, [month, year, tick]);

  const years = Array.from({ length: 5 }, (_, i) => String(new Date().getFullYear() - 3 + i));

  return (
    <>
      <h1>Attendance</h1>
      <h2 className="mt">Open now</h2>
      <div className="mt"><OpenClasses onChange={() => setTick(t => t + 1)} /></div>

      <h2 className="mt2">My record</h2>
      <div className="sub">
        <button type="button" className={"pill" + (view === "monthly" ? " on" : "")} onClick={() => setView("monthly")}>Monthly</button>
        <button type="button" className={"pill" + (view === "yearly" ? " on" : "")} onClick={() => setView("yearly")}>Yearly</button>
      </div>
      {err && <div className="alert err">{err}</div>}
      {view === "monthly" ? (
        <>
          <div className="field" style={{ maxWidth: 220 }}><label>Month</label><input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} /></div>
          {data && <AttTable data={data.monthly} />}
          {data?.monthly.days.length > 0 && (
            <>
              <h3 className="mt2">Day by day</h3>
              <div className="tablewrap mt">
                <table>
                  <thead><tr><th>Date</th><th>Subject</th><th>Status</th></tr></thead>
                  <tbody>
                    {data.monthly.days.map((d, i) => (
                      <tr key={i}>
                        <td>{d.date}</td>
                        <td>{d.subject}</td>
                        <td><span className={"badge " + (d.status === "present" ? "good" : "bad")}>{d.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <div className="field" style={{ maxWidth: 220 }}><label>Year</label><select value={year} onChange={e => setYear(e.target.value)}>{years.map(y => <option key={y}>{y}</option>)}</select></div>
          {data && (
            <>
              <AttTable data={data.yearly} />
              {data.yearly.overall.total > 0 && (
                <>
                  <h3 className="mt2">Month by month</h3>
                  <div className="months mt">
                    {data.yearly.months.map((m, i) => (
                      <div key={m.month}><span className="muted small">{MONTHS[i]}</span><b>{m.total ? m.percentage + "%" : "—"}</b><span className="small">{m.present}P · {m.absent}A</span></div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
