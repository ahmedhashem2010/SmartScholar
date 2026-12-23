"use client";

import { useState } from "react";
import {
  AlertCircle, AlertTriangle, CheckCircle2, ChevronDown, HelpCircle,
  Link2, Mail, MapPin, Phone, Quote, Sparkles, User,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import type { Area, Check, Verdict } from "@/lib/cv-audit/types";
import type { AuditResult as Audit } from "@/lib/cv-audit/types";

const VERDICT: Record<Verdict, { label: [string, string]; icon: typeof CheckCircle2; tone: string }> = {
  good: { label: ["يبدو جيداً", "Looks good"], icon: CheckCircle2, tone: "text-success" },
  stronger: { label: ["يمكن أن يكون أقوى", "Could be stronger"], icon: AlertTriangle, tone: "text-warning" },
  attention: { label: ["يحتاج انتباه", "Needs attention"], icon: AlertCircle, tone: "text-danger" },
  not_checked: { label: ["تعذّر الفحص", "Could not check"], icon: HelpCircle, tone: "text-default-500" },
};

function CheckRow({ check }: { check: Check }) {
  const { pick, num } = useLanguage();
  const meta = VERDICT[check.verdict];
  const Icon = meta.icon;

  return (
    <div className="border-t border-divider px-5 py-4 first:border-t-0 sm:px-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", meta.tone)} aria-hidden />
          <div>
            <p className={cn("text-sm font-medium", meta.tone)}>{pick(meta.label[0], meta.label[1])}</p>
            <p className="mt-0.5 text-sm font-semibold text-foreground">{check.label}</p>
          </div>
        </div>
        <span className="shrink-0 text-xs font-semibold tabular-nums text-default-500">
          {check.earned === null
            ? pick("غير محسوب", "Not scored")
            : `${num(check.earned)}/${num(check.points)}`}
        </span>
      </div>

      <p className="mt-2 text-sm leading-relaxed text-default-600">
        <span className="font-medium text-foreground">{pick("ما وجدناه: ", "What we found: ")}</span>
        {check.found}
      </p>

      {check.todo ? (
        <p className="mt-1.5 text-sm leading-relaxed text-default-600">
          <span className="font-medium text-foreground">{pick("ما يجب فعله: ", "What to do: ")}</span>
          {check.todo}
        </p>
      ) : null}

      {check.why ? (
        <p className="mt-1.5 text-sm leading-relaxed text-default-500">
          <span className="font-medium">{pick("لماذا تعذّر الفحص: ", "Why we could not check: ")}</span>
          {check.why}
        </p>
      ) : null}

      {check.evidence ? (
        <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-content2 px-2.5 py-1.5 text-xs leading-relaxed text-default-600" dir="ltr">
          <Quote className="mt-0.5 h-3 w-3 shrink-0 text-default-400" aria-hidden />
          <span className="line-clamp-3">{check.evidence}</span>
        </p>
      ) : null}
    </div>
  );
}

function AreaCard({ area, defaultOpen }: { area: Area; defaultOpen: boolean }) {
  const { pick, num } = useLanguage();
  const [open, setOpen] = useState(defaultOpen);
  const share = area.available === 0 ? 0 : (area.earned / area.available) * 100;

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-5 py-4 text-start transition-colors hover:bg-content2 sm:px-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <ChevronDown className={cn("mt-1 h-4 w-4 shrink-0 text-default-500 transition-transform", open && "rotate-180")} aria-hidden />
            <div>
              <p className="text-base font-semibold text-foreground">{area.label}</p>
              <p className="mt-0.5 text-sm text-default-500">{area.hint}</p>
            </div>
          </div>
          <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
            {num(area.earned)}/{num(area.available)}
            {area.available < area.max ? (
              <span className="ms-1 text-xs font-normal text-default-500">
                {pick(`من ${num(area.max)}`, `of ${num(area.max)}`)}
              </span>
            ) : null}
          </span>
        </div>
        <div className="mt-3">
          <ProgressBar
            value={share}
            max={100}
            color={share >= 80 ? "success" : share >= 50 ? "primary" : "warning"}
            animated={false}
          />
        </div>
        {area.available < area.max ? (
          <p className="mt-2 text-xs text-default-500">
            {pick(
              `${num(area.max - area.available)} نقاط لم تُفحص، فخرجت من النتيجة بدل أن تُحسب صفراً.`,
              `${num(area.max - area.available)} points could not be checked and were left out of the score rather than counted as zero.`
            )}
          </p>
        ) : null}
      </button>
      {open ? <div>{area.checks.map((c) => <CheckRow key={c.id} check={c} />)}</div> : null}
    </Card>
  );
}

function ReadChip({ found, label, icon: Icon }: { found: boolean; label: string; icon: typeof User }) {
  const { pick } = useLanguage();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        found ? "bg-success-50 text-success-700" : "bg-content2 text-default-500"
      )}
    >
      <Icon className="h-3 w-3" aria-hidden />
      {label}
      <span className="font-normal">{found ? pick("موجود", "found") : pick("غير موجود", "missing")}</span>
    </span>
  );
}

export function AuditResultView({ result }: { result: Audit }) {
  const { pick, num } = useLanguage();
  const [showText, setShowText] = useState(false);
  const { score, available, total, counts, read, facts } = result;

  const headline = pick(
    `${num(counts.good)} من ${num(counts.good + counts.stronger + counts.attention + counts.notChecked)} معياراً تبدو جيدة، و${num(counts.stronger)} يمكن أن تكون أقوى، و${num(counts.attention)} تحتاج انتباه${counts.notChecked ? `، و${num(counts.notChecked)} تعذّر فحصها` : ""}.`,
    `${counts.good} of ${counts.good + counts.stronger + counts.attention + counts.notChecked} criteria look good, ${counts.stronger} could be stronger, ${counts.attention} need attention${counts.notChecked ? `, and ${counts.notChecked} could not be checked` : ""}.`
  );

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Score */}
      <Card className="gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-default-500">{pick("النتيجة", "Score")}</p>
            <p className="mt-1 flex items-baseline gap-1.5">
              <span className="text-5xl font-bold tabular-nums text-foreground">{num(score)}</span>
              <span className="text-xl font-semibold text-default-500">/ {num(available)}</span>
            </p>
            {available < total ? (
              <p className="mt-1 text-xs text-default-500">
                {pick(
                  `${num(available)} من ${num(total)} نقطة أمكن فحصها.`,
                  `${num(available)} of ${num(total)} points could be checked.`
                )}
              </p>
            ) : null}
          </div>
          <p className="max-w-md text-sm leading-relaxed text-default-600">{headline}</p>
        </div>
        <ProgressBar
          value={available === 0 ? 0 : (score / available) * 100}
          max={100}
          size="lg"
          color={score / Math.max(1, available) >= 0.8 ? "success" : score / Math.max(1, available) >= 0.5 ? "primary" : "warning"}
          animated={false}
        />
        {result.parse.note ? (
          <p className="rounded-xl bg-warning-50 px-3 py-2 text-sm text-warning-700">{result.parse.note}</p>
        ) : null}
      </Card>

      {/* What the score means */}
      <Card className="gap-2">
        <p className="text-base font-semibold text-foreground">{pick("ماذا تعني هذه النتيجة", "What this score means")}</p>
        <ul className="list-disc space-y-1.5 ps-5 text-sm leading-relaxed text-default-600">
          <li>{pick("الفحص ينظر في وضوح تقديم سيرتك لتجربتك. ليس تقييماً لك، ولا يتوقع نتيجة التوظيف.", "This audit reviews how clearly your CV presents your experience. It is not a grade of you and does not predict hiring results.")}</li>
          <li>{pick("«تعذّر الفحص» تعني أن الفحص لم يحصل على ما يكفي. هذا البند خرج من النتيجة.", "\"Could not check\" means the audit did not receive enough information. That item was left out of the score.")}</li>
          <li>{pick("قارن ما قرأناه بما في ملفك الأصلي قبل تنفيذ أي توصية.", "Compare what we could read with your original file before following a recommendation.")}</li>
        </ul>
      </Card>

      {/* Areas */}
      <div className="space-y-3">
        <h2 className="text-xl font-semibold text-foreground">{pick("تفصيل النتيجة", "Score breakdown")}</h2>
        <p className="text-sm text-default-500">
          {pick("افتح أي محور لترى ما وجده الفحص وما يجب فعله.", "Open an area to see what the audit found and what to do.")}
        </p>
        {result.areas.map((area, i) => (
          <AreaCard key={area.id} area={area} defaultOpen={i === 0} />
        ))}
      </div>

      {/* What we could read */}
      <Card className="gap-4">
        <div>
          <p className="text-base font-semibold text-foreground">{pick("ما قرأناه من سيرتك", "What we could read from your CV")}</p>
          <p className="mt-1 text-sm text-default-500">
            {pick("قارن هذا بملفك الأصلي. إن كان شيء مفقوداً هنا، فقد يكون التنسيق هو السبب.", "Compare this with your original file. If something is missing here, the layout may be why.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ReadChip found={read.name} label={pick("الاسم", "Name")} icon={User} />
          <ReadChip found={read.email} label={pick("البريد", "Email")} icon={Mail} />
          <ReadChip found={read.phone} label={pick("الهاتف", "Phone")} icon={Phone} />
          <ReadChip found={read.location} label={pick("الموقع", "Location")} icon={MapPin} />
          <ReadChip found={read.links > 0} label={pick("روابط", "Links")} icon={Link2} />
        </div>
        <p className="text-sm text-default-600">
          {pick(
            `${num(read.experience)} خبرة · ${num(read.projects)} مشروع · ${num(read.education)} تعليم · ${num(read.skills)} مهارة · ${num(read.links)} رابط`,
            `${num(read.experience)} experience · ${num(read.projects)} projects · ${num(read.education)} education · ${num(read.skills)} skills · ${num(read.links)} links`
          )}
        </p>
        {read.notes.length ? (
          <ul className="space-y-1.5">
            {read.notes.map((note) => (
              <li key={note} className="flex items-start gap-2 text-sm leading-relaxed text-default-600">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
                {note}
              </li>
            ))}
          </ul>
        ) : null}
        <div>
          <button
            type="button"
            onClick={() => setShowText((v) => !v)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary"
          >
            <ChevronDown className={cn("h-4 w-4 transition-transform", showText && "rotate-180")} aria-hidden />
            {pick("أظهر النص الذي قرأناه", "Show the text we could read")}
          </button>
          {showText ? (
            <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-xl bg-content2 p-4 text-xs leading-relaxed text-default-600" dir="ltr">
              {result.text || pick("(لا يوجد نص)", "(no text)")}
            </pre>
          ) : null}
        </div>
      </Card>

      {/* Three changes */}
      {result.topChanges.length ? (
        <Card className="gap-4 border-primary-200 bg-primary-50">
          <div>
            <p className="text-base font-semibold text-foreground">{pick("ابدأ بهذه التغييرات الثلاثة", "Start with these 3 changes")}</p>
            <p className="mt-1 text-sm text-default-600">{headline}</p>
          </div>
          <ol className="space-y-4">
            {result.topChanges.map((change, i) => (
              <li key={change.checkId} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  {num(i + 1)}
                </span>
                <div>
                  <p className="text-sm font-medium leading-relaxed text-foreground">{change.title}</p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    <span className="rounded-full bg-background px-2 py-0.5 text-xs font-medium text-primary-700">
                      {pick(`زيادة محتملة: حتى +${num(change.gain)}`, `Potential score increase: up to +${num(change.gain)}`)}
                    </span>
                    <span className="rounded-full bg-background px-2 py-0.5 text-xs text-default-600">{change.effort}</span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-default-600">
                    <span className="font-medium text-foreground">{pick("لماذا اقترحناها: ", "Why this was suggested: ")}</span>
                    {change.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <p className="text-xs text-default-500">
            {pick("التغييرات في النتيجة تقديرات لهذا الفحص. ليست نتيجة توظيف.", "Score changes are estimates for this audit. They are not a hiring result.")}
          </p>
        </Card>
      ) : null}

      {/* Model notes */}
      {result.ai.status === "ok" && result.ai.notes.length ? (
        <Card className="gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" aria-hidden />
            <p className="text-base font-semibold text-foreground">{pick("قراءة ثانية للصياغة", "A second read on how it is written")}</p>
          </div>
          <p className="text-sm text-default-500">
            {pick(
              "هذه ملاحظات على الأسلوب والحكم، لا تُغيّر النتيجة. الاسم والبريد والهاتف والروابط أُزيلت قبل الإرسال.",
              "These are notes on tone and judgement. They do not change the score. The name, email, phone and links were removed before sending."
            )}
          </p>
          <ul className="space-y-3">
            {result.ai.notes.map((note) => {
              const Icon = note.verdict === "attention" ? AlertCircle : AlertTriangle;
              return (
                <li key={`${note.area}-${note.title}`} className="flex gap-2">
                  <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", note.verdict === "attention" ? "text-danger" : "text-warning")} aria-hidden />
                  <div>
                    <p className="text-sm font-medium text-foreground">{note.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-default-600">{note.detail}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      <p className="text-xs leading-relaxed text-default-500">
        {pick(
          `فُحص ${num(facts.words)} كلمة. الفحص لا يقيّم جودة الكتابة ولا قوة تجربتك ولا صحة كل ادعاء — هذه تحتاج قارئاً بشرياً.`,
          `${num(facts.words)} words were read. The audit does not judge writing quality, whether your experience is strong enough, or whether every claim is true — those need a human reader.`
        )}
      </p>
    </div>
  );
}
