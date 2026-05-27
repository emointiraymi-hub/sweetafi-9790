import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Save, Eye, EyeOff, CheckCircle, XCircle, Loader2, Twitter, Zap, Key } from "lucide-react";

const FIELD_GROUPS = [
  {
    title: "X (Twitter) API 設定",
    icon: <Twitter size={16} />,
    description: "X Developer Portal から取得したキーを入力してください",
    fields: [
      { key: "x_api_key", label: "API Key (Consumer Key)", placeholder: "xxxxxxxxxxxxxxxxxxxx" },
      { key: "x_api_secret", label: "API Secret (Consumer Secret)", placeholder: "xxxxxxxxxxxxxxxxxxxx" },
      { key: "x_access_token", label: "Access Token", placeholder: "000000000-xxxxxxxxxxxxx" },
      { key: "x_access_secret", label: "Access Token Secret", placeholder: "xxxxxxxxxxxxxxxxxxxx" },
    ],
  },
  {
    title: "OpenAI API 設定",
    icon: <Key size={16} />,
    description: "OpenAI Platform から発行したAPIキーを入力",
    fields: [
      { key: "openai_api_key", label: "OpenAI API Key", placeholder: "sk-..." },
    ],
  },
  {
    title: "自動化設定",
    icon: <Zap size={16} />,
    description: "自動実行の頻度と挙動を設定",
    fields: [
      { key: "auto_post_enabled", label: "自動投稿を有効化 (true / false)", placeholder: "true" },
      { key: "cron_interval_hours", label: "自動実行間隔（時間）", placeholder: "6" },
    ],
  },
];

export default function SettingsPage() {
  const qc = useQueryClient();
  const [values, setValues] = useState<Record<string, string>>({});
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [saved, setSaved] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{ valid: boolean; username?: string; error?: string } | null>(null);
  const [verifying, setVerifying] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const res = await fetch("/api/settings");
      return res.json() as Promise<{ settings: Record<string, string> }>;
    },
  });

  useEffect(() => {
    if (data?.settings) {
      const init: Record<string, string> = {};
      for (const [k, v] of Object.entries(data.settings)) {
        init[k] = v === "****" ? "" : (v || "");
      }
      setValues(init);
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async (vals: Record<string, string>) => {
      const filtered = Object.fromEntries(
        Object.entries(vals).filter(([_, v]) => v.trim() !== "")
      );
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(filtered),
      });
      return res.json();
    },
    onSuccess: () => {
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
      qc.invalidateQueries({ queryKey: ["settings"] });
    },
  });

  const verifyX = async () => {
    setVerifying(true);
    setVerifyResult(null);
    // Save first, then verify
    await saveMutation.mutateAsync(values);
    const res = await fetch("/api/settings/verify-x", { method: "POST" });
    const result = await res.json();
    setVerifyResult(result);
    setVerifying(false);
  };

  if (isLoading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: 100 }}>
        <Loader2 size={32} color="var(--accent)" style={{ animation: "spin 1s linear infinite" }} />
      </div>
    );
  }

  return (
    <div style={{ padding: 32, maxWidth: 720 }} className="fade-in">
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0 }}>設定</h1>
        <p style={{ color: "var(--text-muted)", marginTop: 4, fontSize: 14 }}>
          APIキーと自動化の設定。保存時に暗号化されます。
        </p>
      </div>

      {FIELD_GROUPS.map((group) => (
        <div
          key={group.title}
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 12,
            overflow: "hidden",
            marginBottom: 20,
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
            <span style={{ color: "var(--accent)" }}>{group.icon}</span>
            <div>
              <div style={{ fontWeight: 600, fontSize: 15 }}>{group.title}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{group.description}</div>
            </div>
          </div>
          <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
            {group.fields.map(({ key, label, placeholder }) => {
              const isSensitive = key.includes("key") || key.includes("secret") || key.includes("token");
              const show = showKeys[key];
              return (
                <div key={key}>
                  <label
                    style={{
                      display: "block",
                      fontSize: 13,
                      fontWeight: 500,
                      color: "var(--text-muted)",
                      marginBottom: 6,
                    }}
                  >
                    {label}
                  </label>
                  <div style={{ position: "relative" }}>
                    <input
                      type={isSensitive && !show ? "password" : "text"}
                      value={values[key] || ""}
                      onChange={(e) => setValues((p) => ({ ...p, [key]: e.target.value }))}
                      placeholder={
                        data?.settings[key] === "****"
                          ? "（保存済み — 変更する場合のみ入力）"
                          : placeholder
                      }
                      style={{
                        width: "100%",
                        background: "var(--surface-2)",
                        border: "1px solid var(--border)",
                        borderRadius: 8,
                        padding: "10px 40px 10px 14px",
                        color: "var(--text)",
                        fontFamily: "monospace",
                        fontSize: 13,
                        outline: "none",
                        boxSizing: "border-box",
                        transition: "border-color 0.15s",
                      }}
                      onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
                      onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
                    />
                    {isSensitive && (
                      <button
                        type="button"
                        onClick={() => setShowKeys((p) => ({ ...p, [key]: !p[key] }))}
                        style={{
                          position: "absolute",
                          right: 10,
                          top: "50%",
                          transform: "translateY(-50%)",
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                          color: "var(--text-muted)",
                          padding: 4,
                        }}
                      >
                        {show ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {/* X Verification result */}
      {verifyResult && (
        <div
          style={{
            background: verifyResult.valid ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)",
            border: `1px solid ${verifyResult.valid ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.3)"}`,
            borderRadius: 10,
            padding: "14px 18px",
            marginBottom: 20,
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontSize: 14,
          }}
        >
          {verifyResult.valid ? (
            <CheckCircle size={18} color="var(--success)" />
          ) : (
            <XCircle size={18} color="var(--danger)" />
          )}
          {verifyResult.valid
            ? `✅ X API 認証成功！ @${verifyResult.username}`
            : `❌ 認証失敗: ${verifyResult.error}`}
        </div>
      )}

      {/* Action buttons */}
      <div style={{ display: "flex", gap: 12 }}>
        <button
          onClick={() => saveMutation.mutate(values)}
          disabled={saveMutation.isPending}
          style={{
            background: saved ? "var(--success)" : "var(--accent)",
            border: "none",
            borderRadius: 8,
            padding: "12px 24px",
            color: "#fff",
            cursor: "pointer",
            fontFamily: "Poppins, sans-serif",
            fontWeight: 600,
            fontSize: 14,
            display: "flex",
            alignItems: "center",
            gap: 8,
            transition: "background 0.2s",
          }}
        >
          {saveMutation.isPending ? (
            <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} />
          ) : saved ? (
            <CheckCircle size={16} />
          ) : (
            <Save size={16} />
          )}
          {saved ? "保存しました" : "設定を保存"}
        </button>

        <button
          onClick={verifyX}
          disabled={verifying || saveMutation.isPending}
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            padding: "12px 24px",
            color: "var(--text)",
            cursor: verifying ? "not-allowed" : "pointer",
            fontFamily: "Poppins, sans-serif",
            fontWeight: 600,
            fontSize: 14,
            display: "flex",
            alignItems: "center",
            gap: 8,
            opacity: verifying ? 0.7 : 1,
          }}
        >
          {verifying ? (
            <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} />
          ) : (
            <Twitter size={16} />
          )}
          {verifying ? "確認中..." : "X API 接続確認"}
        </button>
      </div>

      <p style={{ marginTop: 16, fontSize: 12, color: "var(--text-muted)" }}>
        ※ APIキーはAES-GCM暗号化でDBに保存されます。画面上では ****で表示されます。
      </p>
    </div>
  );
}
