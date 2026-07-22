import { useState } from "react";
import {
  useHasCharacter,
  useCharacterToken,
  useCharacterName,
  useAppearance,
  useEquipped,
  useItemBalance,
  useContractRef,
  useAction,
} from "../game/hooks";
import {
  APPEARANCE_FIELDS,
  SKIN_TONES,
  HAIR_COLORS,
  FACES,
  CLOTHING,
  SLOT_LABELS,
  itemById,
  type AppearanceValues,
} from "../game/content";
import { Avatar, ErrorBanner, num } from "./ui";

const EMPTY_LOOK: AppearanceValues = { body: 0, skin: 1, hair: 0, hairColor: 1, eyes: 0, face: 0 };

function AppearanceEditor({
  look,
  setLook,
}: {
  look: AppearanceValues;
  setLook: (l: AppearanceValues) => void;
}) {
  const set = (k: keyof AppearanceValues, v: number) => setLook({ ...look, [k]: v });
  return (
    <div>
      {APPEARANCE_FIELDS.map((f) => (
        <div className="field" key={f.key}>
          <label>{f.label}</label>
          {f.key === "skin" || f.key === "hairColor" ? (
            <div className="swatches">
              {(f.key === "skin" ? SKIN_TONES : HAIR_COLORS).map((color, i) => (
                <div
                  key={i}
                  className={`swatch ${look[f.key] === i ? "active" : ""}`}
                  style={{ background: color }}
                  onClick={() => set(f.key, i)}
                />
              ))}
            </div>
          ) : f.key === "face" ? (
            <div className="swatches">
              {FACES.map((emoji, i) => (
                <button
                  key={i}
                  className={`chip ${look.face === i ? "active" : ""}`}
                  onClick={() => set("face", i)}
                >
                  {emoji}
                </button>
              ))}
            </div>
          ) : (
            <div className="swatches">
              {Array.from({ length: f.count }).map((_, i) => (
                <button
                  key={i}
                  className={`chip ${look[f.key] === i ? "active" : ""}`}
                  onClick={() => set(f.key, i)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function CreateCharacter() {
  const [name, setName] = useState("");
  const [look, setLook] = useState<AppearanceValues>(EMPTY_LOOK);
  const game = useContractRef("HoodlandGame");
  const action = useAction();

  const create = () =>
    game &&
    action.run(
      { address: game.address, abi: game.abi, functionName: "createCharacter", args: [name || "Petani", look] },
      "create"
    );

  return (
    <div className="grid cols-2">
      <div className="card">
        <h2>Buat Karakter</h2>
        <p className="hint">
          Buat avatar-mu (gratis, satu per dompet) dan terima paket pemula: 🪙 500 GOLD, benih, pakan &
          cangkul. Ubah penampilan sepuasnya — beli pakaian di Pasar untuk dikenakan.
        </p>
        <div className="field">
          <label>Nama Karakter</label>
          <input type="text" value={name} maxLength={24} placeholder="mis. Robin" onChange={(e) => setName(e.target.value)} />
        </div>
        <AppearanceEditor look={look} setLook={setLook} />
        <ErrorBanner message={action.error} onClose={action.clearError} />
        <button className="btn primary" disabled={action.pending || !game} onClick={create}>
          {action.pending ? "Membuat…" : "🌱 Buat Karakter"}
        </button>
      </div>
      <div className="card" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
        <h3>Pratinjau</h3>
        <Avatar look={look} />
        <div style={{ fontWeight: 700, fontSize: 18 }}>{name || "Petani"}</div>
      </div>
    </div>
  );
}

function EquipmentEditor({ tokenId, equipped }: { tokenId: bigint; equipped: Record<number, number> }) {
  const character = useContractRef("HoodlandCharacter");
  const action = useAction();

  return (
    <div className="card">
      <h3>Pakaian</h3>
      <p className="hint">Kenakan pakaian yang kamu miliki. Mantel & topi hangat mengurangi kehabisan energi saat dingin.</p>
      <ErrorBanner message={action.error} onClose={action.clearError} />
      <div className="grid cols-3">
        {CLOTHING.map((c) => (
          <ClothingChip
            key={c.id}
            itemId={c.id}
            equipped={equipped[c.slot ?? 0] === c.id}
            onEquip={() =>
              character &&
              action.run(
                { address: character.address, abi: character.abi, functionName: "equip", args: [c.slot, BigInt(c.id)] },
                `equip-${c.id}`
              )
            }
            onUnequip={() =>
              character &&
              action.run(
                { address: character.address, abi: character.abi, functionName: "unequip", args: [c.slot] },
                `unequip-${c.id}`
              )
            }
          />
        ))}
      </div>
    </div>
  );
}

function ClothingChip({
  itemId,
  equipped,
  onEquip,
  onUnequip,
}: {
  itemId: number;
  equipped: boolean;
  onEquip: () => void;
  onUnequip: () => void;
}) {
  const bal = useItemBalance(itemId);
  const meta = itemById.get(itemId)!;
  const owned = num(bal.data);
  return (
    <div className="tile">
      <div className="row">
        <span className="emoji">{meta.emoji}</span>
        {equipped && <span className="badge" style={{ color: "var(--accent)" }}>dipakai</span>}
      </div>
      <div className="name">{meta.name}</div>
      <div className="hint">{SLOT_LABELS[meta.slot ?? 0]} · punya {owned}</div>
      {equipped ? (
        <button className="btn small" onClick={onUnequip}>
          Lepas
        </button>
      ) : (
        <button className="btn small primary" disabled={owned === 0} onClick={onEquip}>
          {owned === 0 ? "Belum punya" : "Pakai"}
        </button>
      )}
    </div>
  );
}

function CharacterView() {
  const token = useCharacterToken();
  const tokenId = token.data as bigint | undefined;
  const nameQ = useCharacterName(tokenId);
  const appear = useAppearance(tokenId);
  const character = useContractRef("HoodlandCharacter");
  const action = useAction();
  const [editing, setEditing] = useState(false);
  const [look, setLook] = useState<AppearanceValues>(EMPTY_LOOK);

  // Equipped items across the 5 slots.
  const head = useEquipped(tokenId, 1);
  const body = useEquipped(tokenId, 2);
  const legs = useEquipped(tokenId, 3);
  const feet = useEquipped(tokenId, 4);
  const acc = useEquipped(tokenId, 5);
  const equipped: Record<number, number> = {
    1: num(head.data),
    2: num(body.data),
    3: num(legs.data),
    4: num(feet.data),
    5: num(acc.data),
  };
  const worn = Object.values(equipped)
    .filter((id) => id > 0)
    .map((id) => itemById.get(id)?.emoji ?? "")
    .filter(Boolean);

  const current: AppearanceValues = appear.data
    ? {
        body: num((appear.data as any).body),
        skin: num((appear.data as any).skin),
        hair: num((appear.data as any).hair),
        hairColor: num((appear.data as any).hairColor),
        eyes: num((appear.data as any).eyes),
        face: num((appear.data as any).face),
      }
    : EMPTY_LOOK;

  const startEdit = () => {
    setLook(current);
    setEditing(true);
  };
  const save = async () => {
    if (!character) return;
    await action.run(
      { address: character.address, abi: character.abi, functionName: "setAppearance", args: [look] },
      "restyle"
    );
    setEditing(false);
  };

  return (
    <div className="grid cols-2">
      <div className="card" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
        <Avatar look={editing ? look : current} worn={worn} />
        <div style={{ fontWeight: 800, fontSize: 20 }}>{(nameQ.data as string) || "Petani"}</div>
        <span className="badge">Karakter #{tokenId?.toString()}</span>
        {!editing ? (
          <button className="btn" onClick={startEdit}>
            🎨 Ubah Penampilan
          </button>
        ) : (
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn primary" disabled={action.pending} onClick={save}>
              {action.pending ? "Menyimpan…" : "Simpan"}
            </button>
            <button className="btn ghost" onClick={() => setEditing(false)}>
              Batal
            </button>
          </div>
        )}
        <ErrorBanner message={action.error} onClose={action.clearError} />
      </div>

      {editing ? (
        <div className="card">
          <h3>Sesuaikan (gratis)</h3>
          <AppearanceEditor look={look} setLook={setLook} />
        </div>
      ) : (
        tokenId != null && <EquipmentEditor tokenId={tokenId} equipped={equipped} />
      )}
    </div>
  );
}

export function CharacterPanel() {
  const has = useHasCharacter();
  if (has.isLoading) return <div className="card">Memuat…</div>;
  if (!has.data) return <CreateCharacter />;
  return <CharacterView />;
}
