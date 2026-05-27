import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  RefreshCw, Check, X, Wand2, ImageIcon, ExternalLink, Loader2,
} from "lucide-react";

const BRAND_COLORS: Record<string, string> = {
  "セブン-イレブン": "#e63329",
  "ファミリーマート": "#007fc6",
  "ローソン": "#0052a4",
  "スターバックス": "#00704a",
  "マクドナルド": "#ffc72c",
  "ミスタードーナツ": "#f5821f",
  "イオン": "#e4002b",
  "ファミレス": "#7c3aed",
};

export default function ProductsPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "skipped">("all");
  const [generating, setGenerating] = useState<Record<number, boolean>>({});
  const [generatingImage, setGeneratingImage] = useState<Record<number, boolean>>({});

  const { data, isLoading } = useQuery({
    queryKey: ["products", filter],
    queryFn: async () => {
      const url = filter === "all" ? "/api/products" : `/api/products?status=${filter}`;
      const res = await fetch(url);
      const d = await res.json() as { products: any[] };
      return d.products;
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      await fetch(`/api/products/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["products"] }),
  });

  const generateImage = async (productId: number) => {
    setGeneratingImage((p) => ({ ...p, [productId]: true }));
    try {
      const res = await fetch(`/api/generate/image/${productId}`, { method: "POST" });
      const data = await res.json();
      if (data.success) {
        qc.invalidateQueries({ queryKey: ["products"] });
        qc.invalidateQueries({ queryKey: ["posts"] });
        alert(`✅ 画像生成完了`);
      } else {
        alert(`❌ エラー: ${data.error}`);
      }
    } finally {
      setGeneratingImage((p) => ({ ...p, [productId]: false }));
    }
  };

  const generateText = async (productId: number) => {
    setGenerating((p) => ({ ...p, [productId]: true }));
    try {
      const res = await fetch(`/api/generate/text/${productId}`, { method: "POST" });
      const data = await res.json();
      if (data.success) {
        qc.invalidateQueries({ queryKey: ["products"] });
        qc.invalidateQueries({ queryKey: ["posts"] });
        alert(`✅ テキスト生成完了:\n${data.text}`);
      } else {
        alert(`❌ エラー: ${data.error}`);
      }
    } finally {
      setGenerating((p) => ({ ...p, [productId]: false }));
    }
  };

  const filters = [
    { key: "all", label: "すべて" },
    { key: "pending", label: "未処理" },
    { key: "approved", label: "承認済み" },
    { key: "skipped", label: "スキップ" },
  ] as const;

  return (
    <div style={{ padding: 32 }} className="fade-in">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0 }}>新商品リスト</h1>
          <p style={{ color: "var(--text-muted)", marginTop: 4, fontSize: 14 }}>
            Googleニュースから収集した商品情報
          </p>
        </div>
        <button
          onClick={() => qc.invalidateQueries({ queryKey: ["products"] })}
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            padding: "8px 16px",
            color: "var(--text)",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: 13,
          }}
        >
          <RefreshCw size={14} />
          更新
        </button>
      </div>

      {/* Filter tabs */}
      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        {filters.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            style={{
              background: filter === key ? "var(--accent)" : "var(--surface)",
              border: `1px solid ${filter === key ? "var(--accent)" : "var(--border)"}`,
              borderRadius: 20,
              padding: "6px 16px",
              color: filter === key ? "#fff" : "var(--text-muted)",
              cursor: "pointer",
              fontFamily: "Poppins, sans-serif",
              fontSize: 13,
              fontWeight: filter === key ? 600 : 400,
              transition: "all 0.15s",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
          <Loader2 size={32} color="var(--accent)" style={{ animation: "spin 1s linear infinite" }} />
        </div>
      ) : data?.length === 0 ? (
        <EmptyState />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {data?.map((product: any) => (
            <ProductCard
              key={product.id}
              product={product}
              onApprove={() => updateStatus.mutate({ id: product.id, status: "approved" })}
              onSkip={() => updateStatus.mutate({ id: product.id, status: "skipped" })}
              onGenerateText={() => generateText(product.id)}
              onGenerateImage={() => generateImage(product.id)}
              isGenerating={!!generating[product.id]}
              isGeneratingImage={!!generatingImage[product.id]}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ProductCard({
  product, onApprove, onSkip, onGenerateText, onGenerateImage, isGenerating, isGeneratingImage,
}: {
  product: any;
  onApprove: () => void;
  onSkip: () => void;
  onGenerateText: () => void;
  onGenerateImage: () => void;
  isGenerating: boolean;
  isGeneratingImage: boolean;
}) {
  const brandColor = BRAND_COLORS[product.brand] || "var(--accent)";
  const statusColors: Record<string, string> = {
    pending: "var(--warning)",
    approved: "var(--success)",
    skipped: "var(--text-muted)",
  };

  return (
    <div
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: 20,
        display: "flex",
        gap: 16,
        transition: "border-color 0.2s",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.borderColor = "var(--surface-3)")}
      onMouseLeave={(e) => (e.currentTarget.style.borderColor = "var(--border)")}
    >
      {/* Thumbnail */}
      <div
        style={{
          width: 80,
          height: 80,
          borderRadius: 8,
          background: "var(--surface-2)",
          flexShrink: 0,
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        ) : (
          <ImageIcon size={28} color="var(--text-muted)" />
        )}
      </div>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 6 }}>
          <span
            style={{
              background: `${brandColor}22`,
              color: brandColor,
              border: `1px solid ${brandColor}44`,
              borderRadius: 20,
              padding: "2px 10px",
              fontSize: 11,
              fontWeight: 600,
              flexShrink: 0,
            }}
          >
            {product.brand}
          </span>
          <span
            style={{
              background: `${statusColors[product.status] || "var(--text-muted)"}22`,
              color: statusColors[product.status] || "var(--text-muted)",
              borderRadius: 20,
              padding: "2px 10px",
              fontSize: 11,
              fontWeight: 600,
              flexShrink: 0,
            }}
          >
            {product.status === "pending" ? "未処理" : product.status === "approved" ? "承認済み" : "スキップ"}
          </span>
          {product.release_date && (
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              📅 {product.release_date}
            </span>
          )}
        </div>
        <div
          style={{
            fontSize: 14,
            fontWeight: 600,
            color: "var(--text)",
            marginBottom: 4,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {product.name}
        </div>
        {product.description && (
          <div
            style={{
              fontSize: 12,
              color: "var(--text-muted)",
              overflow: "hidden",
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
            }}
          >
            {product.description}
          </div>
        )}
      </div>

      {/* Actions */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8, flexShrink: 0 }}>
        <button
          onClick={onGenerateText}
          disabled={isGenerating}
          title="テキスト生成"
          style={{
            background: "var(--surface-2)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            padding: "8px 12px",
            color: "var(--accent)",
            cursor: isGenerating ? "not-allowed" : "pointer",
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: 12,
            fontFamily: "Poppins, sans-serif",
            fontWeight: 500,
            opacity: isGenerating ? 0.6 : 1,
          }}
        >
          {isGenerating ? <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> : <Wand2 size={14} />}
          {isGenerating ? "生成中..." : "テキスト生成"}
        </button>
        <button
          onClick={onGenerateImage}
          disabled={isGeneratingImage}
          title="画像生成"
          style={{
            background: "var(--surface-2)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            padding: "8px 12px",
            color: "#a855f7",
            cursor: isGeneratingImage ? "not-allowed" : "pointer",
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: 12,
            fontFamily: "Poppins, sans-serif",
            fontWeight: 500,
            opacity: isGeneratingImage ? 0.6 : 1,
          }}
        >
          {isGeneratingImage ? <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> : <ImageIcon size={14} />}
          {isGeneratingImage ? "生成中..." : "画像生成"}
        </button>
        <div style={{ display: "flex", gap: 6 }}>
          <button
            onClick={onApprove}
            title="承認"
            style={{
              flex: 1,
              background: "rgba(34,197,94,0.15)",
              border: "1px solid rgba(34,197,94,0.3)",
              borderRadius: 8,
              padding: "7px",
              color: "var(--success)",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Check size={14} />
          </button>
          <button
            onClick={onSkip}
            title="スキップ"
            style={{
              flex: 1,
              background: "rgba(239,68,68,0.1)",
              border: "1px solid rgba(239,68,68,0.2)",
              borderRadius: 8,
              padding: "7px",
              color: "var(--danger)",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <X size={14} />
          </button>
        </div>
        {product.source_url && (
          <a
            href={product.source_url}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              fontSize: 11,
              color: "var(--text-muted)",
              textDecoration: "none",
              padding: "4px",
            }}
          >
            <ExternalLink size={11} />
            ソース
          </a>
        )}
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: 60,
        textAlign: "center",
      }}
    >
      <div style={{ fontSize: 48, marginBottom: 16 }}>🍰</div>
      <div style={{ fontWeight: 600, marginBottom: 8 }}>商品がありません</div>
      <div style={{ color: "var(--text-muted)", fontSize: 14 }}>
        ダッシュボードからクロールを実行してください
      </div>
    </div>
  );
}
