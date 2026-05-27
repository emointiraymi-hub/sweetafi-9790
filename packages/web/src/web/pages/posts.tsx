import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Send, Edit3, Trash2, CheckCircle, Clock, AlertCircle, Loader2, ExternalLink } from "lucide-react";

export default function PostsPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"all" | "draft" | "posted" | "error">("all");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [posting, setPosting] = useState<Record<number, boolean>>({});

  const { data, isLoading } = useQuery({
    queryKey: ["posts", filter],
    queryFn: async () => {
      const url = filter === "all" ? "/api/posts" : `/api/posts?status=${filter}`;
      const res = await fetch(url);
      const d = await res.json() as { posts: any[] };
      return d.posts;
    },
  });

  const updatePost = useMutation({
    mutationFn: async ({ id, text }: { id: number; text: string }) => {
      await fetch(`/api/posts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["posts"] });
      setEditingId(null);
    },
  });

  const deletePost = useMutation({
    mutationFn: async (id: number) => {
      await fetch(`/api/posts/${id}`, { method: "DELETE" });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["posts"] }),
  });

  const postToX = async (id: number) => {
    setPosting((p) => ({ ...p, [id]: true }));
    try {
      const res = await fetch(`/api/posts/${id}/post`, { method: "POST" });
      const data = await res.json();
      if (data.success) {
        qc.invalidateQueries({ queryKey: ["posts"] });
        qc.invalidateQueries({ queryKey: ["automation-status"] });
      } else {
        alert(`❌ 投稿失敗: ${data.error}`);
      }
    } finally {
      setPosting((p) => ({ ...p, [id]: false }));
    }
  };

  const filters = [
    { key: "all", label: "すべて" },
    { key: "draft", label: "下書き" },
    { key: "posted", label: "投稿済み" },
    { key: "error", label: "エラー" },
  ] as const;

  return (
    <div style={{ padding: 32 }} className="fade-in">
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, margin: 0 }}>投稿管理</h1>
        <p style={{ color: "var(--text-muted)", marginTop: 4, fontSize: 14 }}>
          生成された投稿文をXへ送信
        </p>
      </div>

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
        <div
          style={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 12,
            padding: 60,
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: 48, marginBottom: 16 }}>📭</div>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>投稿がありません</div>
          <div style={{ color: "var(--text-muted)", fontSize: 14 }}>
            商品ページでテキスト生成を実行してください
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {data?.map((row: any) => {
            const post = row.post;
            const product = row.product;
            const isEditing = editingId === post.id;
            const isPosting = !!posting[post.id];

            return (
              <PostCard
                key={post.id}
                post={post}
                product={product}
                isEditing={isEditing}
                editText={editText}
                isPosting={isPosting}
                onEditStart={() => {
                  setEditingId(post.id);
                  setEditText(post.text);
                }}
                onEditChange={setEditText}
                onEditSave={() => updatePost.mutate({ id: post.id, text: editText })}
                onEditCancel={() => setEditingId(null)}
                onPost={() => postToX(post.id)}
                onDelete={() => {
                  if (confirm("削除しますか？")) deletePost.mutate(post.id);
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function PostCard({
  post, product, isEditing, editText, isPosting,
  onEditStart, onEditChange, onEditSave, onEditCancel, onPost, onDelete,
}: any) {
  const statusConfig: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
    draft: { icon: <Clock size={12} />, color: "var(--warning)", label: "下書き" },
    posted: { icon: <CheckCircle size={12} />, color: "var(--success)", label: "投稿済み" },
    error: { icon: <AlertCircle size={12} />, color: "var(--danger)", label: "エラー" },
    scheduled: { icon: <Clock size={12} />, color: "var(--info)", label: "スケジュール済み" },
  };
  const sc = statusConfig[post.status] || statusConfig.draft;

  return (
    <div
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        overflow: "hidden",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "14px 20px",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          alignItems: "center",
          gap: 10,
        }}
      >
        <span
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            background: `${sc.color}22`,
            color: sc.color,
            borderRadius: 20,
            padding: "3px 10px",
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          {sc.icon}
          {sc.label}
        </span>
        {product && (
          <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
            {product.brand} — {product.name?.slice(0, 40)}
          </span>
        )}
        {post.x_post_id && (
          <a
            href={`https://x.com/i/web/status/${post.x_post_id}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ marginLeft: "auto", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 4, fontSize: 12, textDecoration: "none" }}
          >
            <ExternalLink size={12} />
            Xで確認
          </a>
        )}
        <span style={{ fontSize: 11, color: "var(--text-muted)", marginLeft: post.x_post_id ? 0 : "auto" }}>
          {post.created_at
            ? new Date(post.created_at * 1000).toLocaleString("ja-JP")
            : ""}
        </span>
      </div>

      {/* Tweet preview */}
      <div style={{ padding: 20 }}>
        <div style={{ display: "flex", gap: 16 }}>
          {post.processed_image_url && (
            <img
              src={post.processed_image_url}
              alt=""
              style={{ width: 100, height: 100, borderRadius: 8, objectFit: "cover", flexShrink: 0 }}
            />
          )}
          <div style={{ flex: 1 }}>
            {isEditing ? (
              <textarea
                value={editText}
                onChange={(e) => onEditChange(e.target.value)}
                style={{
                  width: "100%",
                  minHeight: 100,
                  background: "var(--surface-2)",
                  border: "1px solid var(--accent)",
                  borderRadius: 8,
                  padding: 12,
                  color: "var(--text)",
                  fontFamily: "Poppins, sans-serif",
                  fontSize: 14,
                  resize: "vertical",
                  outline: "none",
                }}
                maxLength={280}
              />
            ) : (
              <div
                style={{
                  background: "var(--surface-2)",
                  borderRadius: 8,
                  padding: 16,
                  fontSize: 14,
                  lineHeight: 1.7,
                  color: "var(--text)",
                  whiteSpace: "pre-wrap",
                  minHeight: 80,
                }}
              >
                {post.text || <span style={{ color: "var(--text-muted)" }}>（投稿文なし）</span>}
              </div>
            )}
            {isEditing && (
              <div style={{ fontSize: 11, color: editText.length > 260 ? "var(--danger)" : "var(--text-muted)", marginTop: 4, textAlign: "right" }}>
                {editText.length} / 280
              </div>
            )}
          </div>
        </div>

        {post.error_message && (
          <div
            style={{
              marginTop: 12,
              background: "rgba(239,68,68,0.1)",
              border: "1px solid rgba(239,68,68,0.2)",
              borderRadius: 8,
              padding: "10px 14px",
              fontSize: 12,
              color: "var(--danger)",
            }}
          >
            {post.error_message}
          </div>
        )}

        {/* Actions */}
        <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
          {isEditing ? (
            <>
              <button
                onClick={onEditSave}
                style={{
                  background: "var(--accent)",
                  border: "none",
                  borderRadius: 8,
                  padding: "8px 16px",
                  color: "#fff",
                  cursor: "pointer",
                  fontFamily: "Poppins, sans-serif",
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                保存
              </button>
              <button
                onClick={onEditCancel}
                style={{
                  background: "var(--surface-2)",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  padding: "8px 16px",
                  color: "var(--text-muted)",
                  cursor: "pointer",
                  fontFamily: "Poppins, sans-serif",
                  fontSize: 13,
                }}
              >
                キャンセル
              </button>
            </>
          ) : (
            <>
              {post.status !== "posted" && (
                <button
                  onClick={onPost}
                  disabled={isPosting || !post.text}
                  style={{
                    background: isPosting ? "var(--surface-3)" : "var(--accent)",
                    border: "none",
                    borderRadius: 8,
                    padding: "8px 16px",
                    color: "#fff",
                    cursor: isPosting || !post.text ? "not-allowed" : "pointer",
                    fontFamily: "Poppins, sans-serif",
                    fontSize: 13,
                    fontWeight: 600,
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    opacity: !post.text ? 0.5 : 1,
                  }}
                >
                  {isPosting ? <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} /> : <Send size={14} />}
                  {isPosting ? "投稿中..." : "Xに投稿"}
                </button>
              )}
              <button
                onClick={onEditStart}
                style={{
                  background: "var(--surface-2)",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  padding: "8px 12px",
                  color: "var(--text-muted)",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 13,
                }}
              >
                <Edit3 size={14} />
                編集
              </button>
              <button
                onClick={onDelete}
                style={{
                  background: "rgba(239,68,68,0.1)",
                  border: "1px solid rgba(239,68,68,0.2)",
                  borderRadius: 8,
                  padding: "8px 12px",
                  color: "var(--danger)",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 13,
                }}
              >
                <Trash2 size={14} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
