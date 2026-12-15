import { useState } from "react";
import { Link, Copy, Unplug, Users } from "lucide-react";
import { Dialog } from "./Dialog";
import { roomClient, useRoom } from "../collaboration/roomClient";
import { useUI, notify } from "../app/uiStore";
export function ConnectionControl() {
  const ui = useUI(),
    room = useRoom(),
    [join, setJoin] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const close = () => ui.set({ roomOpen: false });
  const run = async (fn: () => Promise<unknown>) => {
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button
        className="connection-button"
        aria-label={room.status}
        title={"Shared room · " + room.status}
        onClick={() => ui.set({ roomOpen: true })}
      >
        <span
          className={
            "connection-dot " + (room.status === "Connected" ? "connected" : "")
          }
        />
        <Link className="connection-icon" size={17} />
        <span>{room.status}</span>
        {room.status === "Connected" && <span>{room.participants}</span>}
      </button>
      {ui.roomOpen && (
        <Dialog title="Shared room" onClose={close}>
          <p className="muted">
            Share controls with collaborators. Audio and fluid simulation
            textures stay on each device.
          </p>
          {room.status === "Local session" ? (
            <>
              <button
                className="primary wide"
                disabled={busy}
                onClick={() => void run(() => roomClient.create())}
              >
                <Users size={17} />
                Create room
              </button>
              <div className="or-divider">or join an existing room</div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(async () => {
                    const url = new URL(join),
                      params = new URLSearchParams(url.hash.slice(1)),
                      id = params.get("room"),
                      token = params.get("token");
                    if (!id || !token)
                      throw new Error("Paste a complete invitation URL");
                    await roomClient.connect(id, token);
                    history.replaceState(
                      null,
                      "",
                      location.pathname + url.hash,
                    );
                  });
                }}
              >
                <label htmlFor="invitation">Invitation link</label>
                <input
                  autoFocus
                  id="invitation"
                  type="url"
                  placeholder="Paste an invitation URL"
                  value={join}
                  onChange={(e) => setJoin(e.target.value)}
                  required
                />
                <button className="wide" disabled={busy}>
                  <Link size={16} />
                  Join room
                </button>
              </form>
            </>
          ) : (
            <>
              <p>
                <strong>{room.status}</strong> · {room.role} ·{" "}
                {room.participants} participant
                {room.participants === 1 ? "" : "s"}
              </p>
              {room.invite &&
                [false, true].map((viewer) => (
                  <div key={String(viewer)} className="invite-row">
                    <label>
                      {viewer ? "Viewer invitation" : "Controller invitation"}
                      <input
                        readOnly
                        aria-label={
                          viewer
                            ? "Viewer invitation URL"
                            : "Controller invitation URL"
                        }
                        value={roomClient.inviteUrl(viewer)}
                        onFocus={(e) => e.target.select()}
                      />
                    </label>
                    <button
                      aria-label={
                        viewer ? "Copy viewer invite" : "Copy controller invite"
                      }
                      onClick={() =>
                        void run(async () => {
                          await navigator.clipboard.writeText(
                            roomClient.inviteUrl(viewer),
                          );
                          notify("Invitation copied");
                        })
                      }
                    >
                      <Copy size={16} />
                    </button>
                  </div>
                ))}
              <button
                className="wide"
                onClick={() => {
                  roomClient.disconnect();
                  close();
                }}
              >
                <Unplug size={16} />
                Leave room
              </button>
            </>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </Dialog>
      )}
    </>
  );
}
