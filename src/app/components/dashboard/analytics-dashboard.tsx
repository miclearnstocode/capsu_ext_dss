"use client";

import { useId, useState } from "react";
import Link from "next/link";
import {
  ArrowUp, Award, BookOpen, CalendarDays, ChartNoAxesColumnIncreasing,
  ChartPie, ChevronDown, ClipboardCheck, Clock3, Database, GraduationCap,
  Handshake, Star, Trophy, UserRoundPlus, UsersRound, Wallet,
  type LucideIcon,
} from "lucide-react";
import TrendChart from "./trend-chart";
import styles from "./dashboard.module.css";

type Metric = { label: string; value: number; change: number; icon: LucideIcon; tone: keyof typeof colors; percent?: boolean };
const colors = {
  blue: ["#dce9ff", "#196bfa", "#4384ff"],
  green: ["#ddf7e5", "#0da454", "#64df78"],
  purple: ["#ecddfc", "#9345ef", "#a16bfb"],
  orange: ["#ffebd7", "#f88b28", "#ff9a41"],
  aqua: ["#dcf4f5", "#09aeb6", "#2bcad0"],
  sky: ["#e0edff", "#2874f3", "#53c7f6"],
} as const;

const metrics: Metric[] = [
  { label: "Community Programs", value: 65, change: 12, icon: UsersRound, tone: "blue" },
  { label: "Training Activities", value: 100, change: 8, icon: GraduationCap, tone: "green" },
  { label: "Beneficiaries", value: 100, change: 10, icon: Trophy, tone: "purple" },
  { label: "Ratings", value: 100, change: 0, icon: Star, tone: "orange", percent: true },
  { label: "Timeliness Rating", value: 100, change: 0, icon: Clock3, tone: "aqua", percent: true },
  { label: "Adopters", value: 5, change: 0, icon: UserRoundPlus, tone: "green" },
  { label: "Impact Assessment or Extension Program", value: 1, change: 0, icon: ClipboardCheck, tone: "purple" },
  { label: "Ordinance / Resolution Proposed", value: 3, change: 0, icon: Database, tone: "sky" },
  { label: "Awards / Recognition", value: 142, change: 5, icon: Award, tone: "green" },
  { label: "Linkages / Partnerships", value: 142, change: 5, icon: Handshake, tone: "aqua" },
  { label: "IEC / Techno Guide Materials Developed", value: 65, change: 8, icon: BookOpen, tone: "orange" },
  { label: "Budget Allocation for Extension", value: 80, change: 3, icon: Wallet, tone: "blue", percent: true },
];

const sparks = [
  [15, 27, 20, 32, 55, 57, 82, 91, 81],
  [13, 34, 28, 54, 62, 53, 82, 89, 79],
  [14, 18, 39, 30, 43, 65, 61, 90, 81],
  [13, 19, 38, 63, 79, 85, 81, 74],
  [13, 26, 49, 54, 46, 54, 78, 87, 76],
  [16, 21, 38, 36, 44, 64, 61, 88, 93],
  [13, 18, 38, 37, 60, 57, 68, 89, 78],
  [12, 20, 39, 59, 62, 66, 88, 84, 76],
  [13, 22, 41, 34, 43, 67, 64, 93, 87],
  [12, 20, 22, 41, 46, 50, 74, 89, 78],
  [14, 19, 39, 52, 44, 52, 75, 91, 81],
  [12, 15, 35, 36, 52, 79, 88, 84, 71],
];

const periods = {
  Monthly: { labels: ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"], values: [30, 52, 62, 69, 76, 88] },
  Quarterly: { labels: ["Q1", "Q2", "Q3", "Q4"], values: [38, 55, 71, 86] },
  Yearly: { labels: ["2021", "2022", "2023", "2024", "2025", "2026"], values: [25, 35, 46, 57, 72, 88] },
} as const;

const ranges = {
  "30": { label: "Last 30 Days", factor: 1, total: 1000, shift: 0 },
  "90": { label: "Last 90 Days", factor: 2.4, total: 2400, shift: 5 },
  "365": { label: "Last 12 Months", factor: 7.6, total: 7600, shift: 9 },
} as const;

const distribution = [
  { label: "Programs", share: 35, color: "#1767fb" },
  { label: "Training", share: 30, color: "#5ed65c" },
  { label: "Research", share: 20, color: "#ffa249" },
  { label: "Others", share: 15, color: "#9559f9" },
];

export default function AnalyticsDashboard({ admin = false }: { admin?: boolean }) {
  const [period, setPeriod] = useState<keyof typeof periods>("Monthly");
  const [range, setRange] = useState<keyof typeof ranges>("30");
  const rangeId = useId();
  const currentRange = ranges[range];
  const currentPeriod = periods[period];
  const overview = currentPeriod.values.map((value) => Math.min(100, value + currentRange.shift));
  const number = new Intl.NumberFormat("en-US");

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <div>
          <h1>{admin ? "Admin Dashboard" : "Dashboard"}</h1>
          <p>{admin ? "Review campus submissions and track extension activity." : "Overview of your system’s key metrics and performance."}</p>
        </div>
        <div className={styles.dateFilter}>
          <CalendarDays aria-hidden="true" />
          <label htmlFor={rangeId} className="sr-only">Date range</label>
          <select id={rangeId} value={range} onChange={(event) => setRange(event.target.value as keyof typeof ranges)}>
            {Object.entries(ranges).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <ChevronDown aria-hidden="true" />
        </div>
      </header>

      {admin && (
        <nav className={styles.adminActions} aria-label="Admin shortcuts">
          <Link href="/verify"><ClipboardCheck aria-hidden="true" /> Verify submissions</Link>
          <Link href="/view"><Database aria-hidden="true" /> View campus records</Link>
        </nav>
      )}

      <section className={styles.metrics} aria-label="Key metrics">
        {metrics.map(({ label, value, change, icon: Icon, tone, percent }, index) => {
          const [background, ink, line] = colors[tone];
          return (
            <article key={label} className={styles.metric} style={{ borderColor: `${ink}1c` }}>
              <div className={styles.spark}>
                <TrendChart values={sparks[index]} color={line} />
              </div>
              <div className={styles.metricIcon} style={{ background, color: ink }}>
                <Icon aria-hidden="true" />
              </div>
              <div className={styles.metricText}>
                <h2>{label}</h2>
                <div className={styles.metricStat}>
                  <strong>{percent ? `${value}%` : number.format(Math.round(value * currentRange.factor))}</strong>
                  <span>
                    <ArrowUp aria-hidden="true" />
                    <span className="sr-only">Change </span>+{change}%
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <section className={styles.charts} aria-label="Dashboard charts">
        <article className={styles.chartCard}>
          <header className={styles.chartHeader}>
            <h2><ChartNoAxesColumnIncreasing aria-hidden="true" /> Performance Overview</h2>
            <div className={styles.periods} role="group" aria-label="Performance period">
              {(Object.keys(periods) as Array<keyof typeof periods>).map((item) => (
                <button key={item} type="button" aria-pressed={item === period} onClick={() => setPeriod(item)}>{item}</button>
              ))}
            </div>
          </header>
          <div
            className={styles.lineChart}
            role="img"
            aria-label={`${period} performance. ${currentPeriod.labels.map((label, index) => `${label} ${overview[index]}`).join(", ")}.`}
          >
            <div className={styles.yAxis} aria-hidden="true">
              {[100, 75, 50, 25, 0].map((value) => <span key={value}>{value}</span>)}
            </div>
            <div className={styles.plot} aria-hidden="true">
              <div className={styles.plotGrid}>
                {currentPeriod.labels.map((label, index) => (
                  <span key={label} style={{ left: `${index / (overview.length - 1) * 100}%` }} />
                ))}
              </div>
              <div className={styles.plotCanvas}><TrendChart values={overview} color="#1767fb" overview /></div>
              <div className={styles.xAxis}>{currentPeriod.labels.map((label) => <span key={label}>{label}</span>)}</div>
            </div>
          </div>
        </article>

        <article className={`${styles.chartCard} ${styles.distributionCard}`}>
          <header className={styles.chartHeader}>
            <h2><ChartPie aria-hidden="true" /> Key Metrics Distribution</h2>
          </header>
          <div className={styles.distribution}>
            <div className={styles.donut}>
              <div><span>Total</span><strong>{number.format(currentRange.total)}</strong></div>
            </div>
            <ul className={styles.legend}>
              {distribution.map(({ label, share, color }) => (
                <li key={label}><i aria-hidden="true" style={{ backgroundColor: color }} /><span>{label}</span><strong>{share}%</strong></li>
              ))}
            </ul>
          </div>
        </article>
      </section>

      <footer className={styles.footer}>
        <span>Sample data</span>
        <span>Monitored and evaluated programs <strong>{number.format(Math.round(5 * currentRange.factor))}</strong></span>
      </footer>
    </main>
  );
}
