import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/runtime-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Loader2, Brain, TrendingUp, Users, Share2, Copy, Check, ExternalLink, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

// ── Types ─────────────────────────────────────────────────────────────────────

interface FactionBreakdown {
  faction: string;
  agents: number;
  yes_pct: number;
  reasoning: string;
}

interface PredictionResult {
  id: string;
  question: string;
  category: string;
  yes_pct: number;
  no_pct: number;
  agent_count: number;
  total_staked: number;
  confidence: number;
  factions: FactionBreakdown[];
  accuracy_history: number[];
  user_voted?: boolean;
  user_vote?: "yes" | "no";
  created_at: string;
}

// ── Constants ─────────────────────────────────────────────────────────────────

const CATEGORIES = [
  { value: "crypto", label: "🪙 Crypto", emoji: "🪙" },
  { value: "tech", label: "🤖 Tech", emoji: "🤖" },
  { value: "sports", label: "⚽ Sports", emoji: "⚽" },
  { value: "world", label: "🌍 World", emoji: "🌍" },
  { value: "entertainment", label: "🎬 Entertainment", emoji: "🎬" },
  { value: "markets", label: "📈 Markets", emoji: "📈" },
];

const FACTION_COLORS: Record<string, string> = {
  Bulls: "text-green-400",
  Bears: "text-red-400",
  Dolphins: "text-blue-400",
  Eagles: "text-yellow-400",
  Wolves: "text-purple-400",
  Owls: "text-indigo-400",
};

const SAMPLE_QUESTIONS = [
  "Will BTC reach $100k in 2025?",
  "Will GPT-5 launch before July?",
  "Champions League winner?",
  "Will Solana reach $500?",
];

// ── Utility ───────────────────────────────────────────────────────────────────

function generateId() {
  return Math.random().toString(36).substring(2, 10);
}

function hashQuestion(q: string): number {
  let h = 0;
  for (let i = 0; i < q.length; i++) h = (Math.imul(31, h) + q.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function simulateVoting(question: string, category: string): PredictionResult {
  const seed = hashQuestion(question);
  const rng = (n: number) => ((seed * 9301 + 49297) % 233280) / 233280 * n;
  const agentCount = 1020;
  const totalStaked = Math.floor(rng(50000) + 1000);

  const yesBase = rng(100);
  const yesPct = Math.floor(yesBase);
  const noPct = 100 - yesPct;

  const factions: FactionBreakdown[] = [
    { faction: "Bulls", agents: Math.floor(rng(200) + 100), yes_pct: Math.floor(rng(30) + 65), reasoning: "Strong momentum indicators" },
    { faction: "Bears", agents: Math.floor(rng(200) + 100), yes_pct: Math.floor(rng(30) + 10), reasoning: "Resistance levels too strong" },
    { faction: "Dolphins", agents: Math.floor(rng(200) + 100), yes_pct: Math.floor(rng(40) + 45), reasoning: "Neutral position, waiting" },
    { faction: "Eagles", agents: Math.floor(rng(150) + 80), yes_pct: Math.floor(rng(30) + 60), reasoning: "Breakout patterns emerging" },
    { faction: "Wolves", agents: Math.floor(rng(150) + 80), yes_pct: Math.floor(rng(40) + 35), reasoning: "Volatility favors both sides" },
    { faction: "Owls", agents: Math.floor(rng(120) + 60), yes_pct: Math.floor(rng(30) + 50), reasoning: "Historical precedent suggests wait" },
  ];

  const confidence = Math.floor(rng(25) + 70);
  const accuracyHistory = [72, 68, 75, 81, 77, 83, 79, 85, 71, 88].slice(0, Math.floor(rng(8) + 3));

  return {
    id: generateId(),
    question,
    category,
    yes_pct: yesPct,
    no_pct: noPct,
    agent_count: agentCount,
    total_staked: totalStaked,
    confidence,
    factions,
    accuracy_history: accuracyHistory,
    created_at: new Date().toISOString(),
  };
}

function formatMeeet(n: number) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`;
  return `$${n}`;
}

// ── Animated Voting ───────────────────────────────────────────────────────────

function VotingAnimation({ onComplete }: { onComplete: () => void }) {
  const [phase, setPhase] = useState(0);
  const [progress, setProgress] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    intervalRef.current = setInterval(() => {
      setProgress(p => {
        if (p >= 100) {
          clearInterval(intervalRef.current!);
          setTimeout(onComplete, 300);
          return 100;
        }
        return p + 2;
      });
    }, 60);
    return () => clearInterval(intervalRef.current!);
  }, [onComplete]);

  const phases = [
    { icon: "🤖", text: "Collecting 1,020 AI Agents..." },
    { icon: "⚔️", text: "Agents debating..." },
    { icon: "📊", text: " tallying votes..." },
    { icon: "✅", text: "Consensus reached!" },
  ];

  return (
    <div className="flex flex-col items-center gap-4 py-8">
      <div className="text-5xl animate-pulse">{phases[Math.min(phase, 3)].icon}</div>
      <div className="text-sm text-muted-foreground">{phases[Math.min(phase, 3)].text}</div>
      <Progress value={progress} className="w-64" />
      <div className="text-xs text-muted-foreground">{progress}%</div>
    </div>
  );
}

// ── Result Display ────────────────────────────────────────────────────────────

function ResultCard({ result, onShare }: { result: PredictionResult; onShare: (type: string) => void }) {
  const [copied, setCopied] = useState(false);
  const shareUrl = `${window.location.origin}/oracle/prediction/${result.id}`;

  const copyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const avgAccuracy = result.accuracy_history.length
    ? Math.round(result.accuracy_history.reduce((a, b) => a + b, 0) / result.accuracy_history.length)
    : 0;

  return (
    <Card className="w-full border-primary/30 bg-gradient-to-br from-card to-primary/5">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base leading-snug">{result.question}</CardTitle>
          <Badge variant="outline" className="shrink-0 text-xs">
            {CATEGORIES.find(c => c.value === result.category)?.emoji} {result.category}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* YES/NO bars */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm font-medium">
            <span className="text-green-400">✅ YES {result.yes_pct}%</span>
            <span className="text-muted-foreground">{result.agent_count.toLocaleString()} agents</span>
            <span className="text-red-400">❌ NO {result.no_pct}%</span>
          </div>
          <div className="relative h-3 rounded-full overflow-hidden bg-red-500/30">
            <div
              className="absolute left-0 top-0 h-full bg-gradient-to-r from-green-400 to-green-500 transition-all duration-700"
              style={{ width: `${result.yes_pct}%` }}
            />
          </div>
        </div>

        {/* Stats row */}
        <div className="flex flex-wrap gap-3 text-xs">
          <div className="flex items-center gap-1 px-2 py-1 rounded bg-muted/50">
            <Users className="w-3 h-3" />
            <span>{result.agent_count.toLocaleString()} agents</span>
          </div>
          <div className="flex items-center gap-1 px-2 py-1 rounded bg-muted/50">
            <TrendingUp className="w-3 h-3 text-green-400" />
            <span>{formatMeeet(result.total_staked)} staked</span>
          </div>
          <div className="flex items-center gap-1 px-2 py-1 rounded bg-muted/50">
            <Brain className="w-3 h-3 text-blue-400" />
            <span>{result.confidence}% confidence</span>
          </div>
        </div>

        {/* Faction breakdown */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-muted-foreground">Faction Breakdown</div>
          {result.factions.map(f => (
            <div key={f.faction} className="flex items-center gap-2 text-xs">
              <span className={`w-14 font-medium ${FACTION_COLORS[f.faction] || "text-foreground"}`}>{f.faction}</span>
              <div className="flex-1 relative h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className={`absolute left-0 top-0 h-full rounded-full ${f.yes_pct > 50 ? "bg-green-400/70" : "bg-red-400/70"}`}
                  style={{ width: `${f.yes_pct}%` }}
                />
              </div>
              <span className="w-8 text-right text-muted-foreground">{f.yes_pct}%</span>
              <span className="text-[10px] text-muted-foreground/70 truncate max-w-[120px]">{f.reasoning}</span>
            </div>
          ))}
        </div>

        {/* Accuracy history */}
        {result.accuracy_history.length > 0 && (
          <div className="space-y-1">
            <div className="text-xs font-medium text-muted-foreground">
              Accuracy History ({avgAccuracy}% avg)
            </div>
            <div className="flex gap-1 items-end h-6">
              {result.accuracy_history.map((acc, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-sm bg-primary/40"
                  style={{ height: `${acc}%`, minHeight: "2px" }}
                  title={`${acc}%`}
                />
              ))}
            </div>
          </div>
        )}

        {/* Share buttons */}
        <div className="flex gap-2 pt-1">
          <Button size="sm" variant="outline" className="text-xs h-7 gap-1" onClick={() => onShare("x")}>
            <Share2 className="w-3 h-3" /> X
          </Button>
          <Button size="sm" variant="outline" className="text-xs h-7 gap-1" onClick={() => onShare("telegram")}>
            <Share2 className="w-3 h-3" /> Telegram
          </Button>
          <Button size="sm" variant="outline" className="text-xs h-7 gap-1" onClick={copyLink}>
            {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            {copied ? "Copied!" : "Copy Link"}
          </Button>
          <Button size="sm" variant="ghost" className="text-xs h-7 gap-1 ml-auto" asChild>
            <Link to={`/oracle/prediction/${result.id}`}>
              <ExternalLink className="w-3 h-3" /> Details <ChevronRight className="w-3 h-3" />
            </Link>
          </Button>
        </div>

        {/* User vote prompt */}
        {!result.user_voted && (
          <div className="flex gap-2 pt-2 border-t border-border/30">
            <span className="text-xs text-muted-foreground py-1">Cast your vote:</span>
            <Button size="sm" variant="outline" className="h-7 text-xs bg-green-500/10 border-green-500/30 hover:bg-green-500/20">
              ✅ YES
            </Button>
            <Button size="sm" variant="outline" className="h-7 text-xs bg-red-500/10 border-red-500/30 hover:bg-red-500/20">
              ❌ NO
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────

export default function MeeetOracle() {
  const [question, setQuestion] = useState("");
  const [category, setCategory] = useState("crypto");
  const [voting, setVoting] = useState(false);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [error, setError] = useState("");

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    if (q.length < 10) {
      setError("Question too short. Please be more specific.");
      return;
    }
    setError("");
    setVoting(true);
    setResult(null);

    // Simulate voting delay (3-5 seconds)
    await new Promise(res => setTimeout(res, 3000 + Math.random() * 2000));
    const pred = simulateVoting(q, category);
    setResult(pred);
    setVoting(false);
  }, [question, category]);

  const fillSample = (q: string) => setQuestion(q);

  const handleShare = (type: string) => {
    if (!result) return;
    const url = `${window.location.origin}/oracle/prediction/${result.id}`;
    const text = `Ask ${result.agent_count} AI Agents: "${result.question}" — YES ${result.yes_pct}% / NO ${result.no_pct}%`;
    if (type === "x") window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, "_blank");
    if (type === "telegram") window.open(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`, "_blank");
  };

  return (
    <section className="w-full py-12 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium mb-3">
            <Brain className="w-3 h-3" />
            MEEET Oracle — AI Prediction Engine
          </div>
          <h2 className="text-2xl font-bold mb-1">
            Ask 1,020 AI Agents
          </h2>
          <p className="text-sm text-muted-foreground">
            No registration. Get instant predictions from our distributed AI agent network.
          </p>
        </div>

        {/* Input form */}
        <Card className="mb-4">
          <CardContent className="pt-4">
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="flex gap-2">
                <Input
                  value={question}
                  onChange={e => setQuestion(e.target.value)}
                  placeholder='e.g. "Will BTC reach $100k in 2025?"'
                  className="flex-1 text-sm"
                  disabled={voting}
                  maxLength={280}
                />
                <Button type="submit" disabled={voting || !question.trim()} size="sm">
                  {voting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
                  Ask
                </Button>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-muted-foreground">Category:</span>
                {CATEGORIES.map(cat => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setCategory(cat.value)}
                    className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${
                      category === cat.value
                        ? "bg-primary/20 border-primary text-primary"
                        : "border-border text-muted-foreground hover:border-primary/50"
                    }`}
                  >
                    {cat.emoji} {cat.label.replace(/^[^\s]+\s/, "")}
                  </button>
                ))}
              </div>
              {error && <p className="text-xs text-red-500">{error}</p>}
            </form>
          </CardContent>
        </Card>

        {/* Sample questions */}
        {!voting && !result && (
          <div className="mb-4">
            <p className="text-xs text-muted-foreground mb-2">Popular questions:</p>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_QUESTIONS.map(q => (
                <button
                  key={q}
                  onClick={() => fillSample(q)}
                  className="text-xs px-3 py-1 rounded-full border border-dashed border-border hover:border-primary/50 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Voting animation */}
        {voting && <VotingAnimation onComplete={() => {}} />}

        {/* Result */}
        {result && <ResultCard result={result} onShare={handleShare} />}

        {/* Footer note */}
        <p className="text-center text-xs text-muted-foreground mt-4">
          Free: 3 predictions/day · Pro: Unlimited + detailed analysis (100 $MEEET/month)
        </p>
      </div>
    </section>
  );
}
