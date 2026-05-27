import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  RefreshCw,
  ShoppingBag,
  Send,
  CheckCircle,
  AlertCircle,
  Play,
  Clock,
  TrendingUp,
  Zap,
} from "lucide-react";

export default function DashboardPage() {
  const qc = useQueryClient();

  const status = useQuery({
    queryKey: ["automation-status"],
    queryFn: async () => {
      const res = await fetch("/api/automation/status");
      return res.json() as Promise<{
        autoEnabled: boolean;
        cronIntervalHours: string;
        lastRun: string | null;
        stats: { pendingProducts: number; draftPosts: number; postedCount: number };
      }>;
    },
    refetchInterval: 30000,
  });

  const crawlLogs = useQuery({
    queryKey: ["crawl-logs"],
    queryFn: async () => {
      const res = await fetch("/api/crawl/logs");
      const data = await res.json() as { logs: any[] };
      return data.logs.slice(-20).reverse();
    },
  });

  const runPipeline = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/automation/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forcePost: true }),
      });
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["automation-status"] });
      qc.invalidateQueries({ queryKey: ["crawl-logs"] });
    },
  });

  const crawlNow = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/crawl", { method: "POST" });
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["automation-status"] });
      qc.invalidateQueries({ queryKey: ["crawl-logs"] });
    },
  });

  const stats = status.data?.stats;

  return (
    <div style={{ padding: 32 }} className="fade-in">
      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0, color: "var(--text)" }}>
          ダッシュボード
        </h1>
        <p style={{ color: "var(--text-muted)", marginTop: 4, fontSize: 14 }}>
          スイーツ新商品 × X自動投稿の状況
        </p>
      </div>

      {/* Stat cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 32 }}>
        <StatCard
          icon={<ShoppingBag size={20} color="var(--accent)" />}
          label="収集待ち商品"
          value={status.isLoading ? "..." : String(stats?.pendingProducts ?? 0)}
          sub="要テキスト生成"
          color="var(--accent)"
        />
        <StatCard
          icon={<Clock size={20} color="var(--info)" />}
          label="投稿下書き"
          value={status.isLoading ? "..." : String(stats?.draftPosts ?? 0)}
          sub="投稿待ちキュー"
          color="var(--info)"
        />
        <StatCard
          icon={<CheckCircle size={20} color="var(--success)" />}
          label="累計投稿数"
          value={status.isLoading ? "..." : String(stats?.postedCount ?? 0)}
          sub="Xへ投稿済み"
          color="var(--success)"
        />
      </div>

      {/* Actions */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 32 }}>
        {/* Full pipeline */}
        <ActionCard
          title="全自動パイプライン実行"
          description="収集 → テキスト生成 → 投稿まで一括実行"
          icon={<Zap size={20} color="var(--accent)" />}
          buttonLabel={runPipeline.isPending ? "実行中..." : "今すぐ実行"}
          buttonColor="var(--accent)"
          onClick={() => runPipeline.mutate()}
          disabled={runPipeline.isPending}
          result={runPipeline.data}
        />
        {/* Crawl only */}
        <ActionCard
          title="RSSクロールのみ実行"
          description="Googleニュースから新商品情報だけ収集"
          icon={<RefreshCw size={20} color="var(--info)" />}
          buttonLabel={crawlNow.isPending ? "クロール中..." : "クロール実行"}
          buttonColor="var(--info)"
          onClick={() => crawlNow.mutate()}
          disabled={crawlNow.isPending}
          result={crawlNow.data}
        />
      </div>

      {/* Crawl logs */}
      <div
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: 12,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "16px 20px",
            borderBottom: "1px solid var(--border)",
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <TrendingUp size={16} color="var(--accent)" />
          <span style={{ fontWeight: 600, fontSize: 14 }}>クロールログ</span>
        </div>
        <div style={{ maxHeight: 320, overflowY: "auto" }}>
          {crawlLogs.isLoading ? (
            <div style={{ padding: 24, color: "var(--text-muted)", textAlign: "center" }}>
              読み込み中...
            </div>
          ) : crawlLogs.data?.length === 0 ? (
            <div style={{ padding: 24, color: "var(--text-muted)", textAlign: "center" }}>
              まだログがありません。クロールを実行してください。
            </div>
          ) : (
            crawlLogs.data?.map((log: any) => (
              <div
                key={log.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "12px 20px",
                  borderBottom: "1px solid var(--border)",
                  fontSize: 13,
                }}
              >
                {log.status === "ok" ? (
                  <CheckCircle size={14} color="var(--success)" />
                ) : (
                  <AlertCircle size={14} color="var(--danger)" />
                )}
                <span style={{ fontWeight: 500, minWidth: 120 }}>{log.source}</span>
                <span style={{ color: "var(--text-muted)" }}>
                  {log.itemsFound ?? 0}件取得 / {log.itemsNew ?? 0}件新規
                </span>
                {log.error_message && (
                  <span style={{ color: "var(--danger)", fontSize: 12, marginLeft: "auto" }}>
                    {log.error_message.slice(0, 60)}
                  </span>
                )}
                <span style={{ color: "var(--text-muted)", marginLeft: "auto", fontSize: 11 }}>
                  {log.created_at
                    ? new Date(log.created_at * 1000).toLocaleString("ja-JP")
                    : ""}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon, label, value, sub, color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  color: string;
}) {
  return (
    <div
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: 20,
        transition: "border-color 0.2s",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.borderColor = color)}
      onMouseLeave={(e) => (e.currentTarget.style.borderColor = "var(--border)")}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 8,
            background: `${color}22`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {icon}
        </div>
        <span style={{ fontSize: 13, color: "var(--text-muted)" }}>{label}</span>
      </div>
      <div style={{ fontSize: 32, fontWeight: 700, color }}>{value}</div>
      <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>{sub}</div>
    </div>
  );
}

function ActionCard({
  title, description, icon, buttonLabel, buttonColor, onClick, disabled, result,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  buttonLabel: string;
  buttonColor: string;
  onClick: () => void;
  disabled: boolean;
  result?: any;
}) {
  return (
    <div
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: 20,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
        {icon}
        <span style={{ fontWeight: 600, fontSize: 15 }}>{title}</span>
      </div>
      <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "0 0 16px" }}>
        {description}
      </p>
      {result && (
        <div
          style={{
            background: "var(--surface-2)",
            borderRadius: 6,
            padding: "8px 12px",
            fontSize: 12,
            color: "var(--success)",
            marginBottom: 12,
            fontFamily: "monospace",
          }}
        >
          {result.totalNew !== undefined
            ? `新規: ${result.totalNew}件`
            : `収集: ${result.crawled ?? 0} / 生成: ${result.generated ?? 0} / 投稿: ${result.posted ?? 0}`}
          {result.errors?.length > 0 && (
            <span style={{ color: "var(--warning)", marginLeft: 8 }}>
              エラー: {result.errors.length}件
            </span>
          )}
        </div>
      )}
      <button
        onClick={onClick}
        disabled={disabled}
        style={{
          background: disabled ? "var(--surface-3)" : buttonColor,
          color: "#fff",
          border: "none",
          borderRadius: 8,
          padding: "10px 20px",
          fontFamily: "Poppins, sans-serif",
          fontWeight: 600,
          fontSize: 13,
          cursor: disabled ? "not-allowed" : "pointer",
          display: "flex",
          alignItems: "center",
          gap: 6,
          transition: "opacity 0.2s",
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <Play size={14} />
        {buttonLabel}
      </button>
    </div>
  );
}
