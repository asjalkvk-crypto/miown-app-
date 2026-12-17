"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function UsersTable({ profiles }) {
  const supabase = createClient();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [busyId, setBusyId] = useState(null);

  const filtered = profiles.filter(p => !q || (p.name || "").toLowerCase().includes(q.toLowerCase()) || p.id.includes(q));

  async function toggleStatus(p) {
    setBusyId(p.id);
    const next = p.status === "suspended" ? "active" : "suspended";
    // Calls the set_user_status() database function (see schema.sql), which
    // only ever touches the "status" column on another user's row, checked
    // server-side — never a raw update that could reach their other fields.
    await supabase.rpc("set_user_status", { target_user_id: p.id, new_status: next });
    setBusyId(null);
    router.refresh();
  }

  return (
    <div>
      <input placeholder="Search by name or user id" value={q} onChange={e => setQ(e.target.value)} className="fld" style={{ marginBottom: 10 }} />
      <div style={{ overflowX: "auto" }}>
        <table className="admin">
          <thead><tr><th>Name</th><th>Created</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {filtered.map(p => (
              <tr key={p.id}>
                <td>{p.name || "(no name)"}</td>
                <td>{new Date(p.created_at).toLocaleDateString()}</td>
                <td>{p.status}</td>
                <td>
                  <button className="icon-btn" disabled={busyId === p.id} onClick={() => toggleStatus(p)}>
                    {p.status === "suspended" ? "Reactivate" : "Suspend"}
                  </button>
                </td>
              </tr>
            ))}
            {!filtered.length && <tr><td colSpan={4} className="muted small">No matching users.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
