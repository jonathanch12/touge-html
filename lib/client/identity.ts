/**
 * Who is playing. Keeps the browser's view of the player in step with the server,
 * including names chosen while offline and names that have been removed.
 */
import { api, isUnreachable, type Api, type Credentials, type FailureCode } from "./api";
import { storage, type GameStorage } from "./storage";

export type Identity =
  | { status: "unknown" }
  | { status: "registered"; name: string }
  /** A name is needed. The extra fields say why a previous one no longer works. */
  | { status: "none"; lostName?: string; takenName?: string; refusedName?: string }
  /** The server cannot be reached. `pending` means the name is not claimed yet. */
  | { status: "offline"; name: string | null; pending: boolean };

export interface IdentityState {
  identity: Identity;
  /** A recovery code the player has not yet confirmed seeing. */
  newCode: Credentials | null;
}

export type Attempt = { ok: true } | { ok: false; code: FailureCode; message: string };

export const INITIAL_IDENTITY: IdentityState = {
  identity: { status: "unknown" },
  newCode: null,
};

export function createIdentityStore(server: Api, saved: GameStorage) {
  let state = INITIAL_IDENTITY;
  let queue: Promise<unknown> = Promise.resolve();
  let refreshing: Promise<Identity> | null = null;
  const listeners = new Set<() => void>();

  const set = (changes: Partial<IdentityState>) => {
    state = { ...state, ...changes };
    listeners.forEach((listener) => listener());
  };

  // One at a time, so that a name is never claimed twice at once.
  const inTurn = <T>(task: () => Promise<T>): Promise<T> => {
    const result = queue.then(task);
    queue = result.catch(() => {});
    return result;
  };

  const registered = (name: string, newCode?: Credentials) => {
    saved.savePlayerName(name);
    set({ identity: { status: "registered", name }, ...(newCode && { newCode }) });
  };

  const offline = () => {
    const pending = saved.loadPendingName();
    set({
      identity: {
        status: "offline",
        name: pending ?? saved.loadPlayerName(),
        pending: pending !== null,
      },
    });
  };

  async function check(): Promise<void> {
    const me = await server.me();
    if (me.ok) return registered(me.data.name);
    if (me.code !== "not_registered") return offline();

    const pending = saved.loadPendingName();
    if (!pending) {
      const lostName = saved.loadPlayerName() ?? undefined;
      return set({ identity: { status: "none", lostName } });
    }
    const claim = await server.claim(pending);
    if (claim.ok) return registered(claim.data.name, claim.data);
    if (claim.code === "name_taken") {
      saved.savePendingName(null);
      return set({ identity: { status: "none", takenName: pending } });
    }
    // saved offline by an older version with looser rules
    if (claim.code === "invalid_name" || claim.code === "name_not_allowed") {
      saved.savePendingName(null);
      return set({ identity: { status: "none", refusedName: pending } });
    }
    offline();
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /** Asks the server who this is, claiming a pending name if there is one. */
    refresh(): Promise<Identity> {
      refreshing ??= inTurn(async () => {
        await check();
        return state.identity;
      }).finally(() => {
        refreshing = null;
      });
      return refreshing;
    },

    /** `name` must already be valid. Succeeds offline too: it is claimed later. */
    claim(name: string): Promise<Attempt> {
      return inTurn(async (): Promise<Attempt> => {
        const result = await server.claim(name);
        if (result.ok) {
          registered(result.data.name, result.data);
        } else if (isUnreachable(result.code)) {
          saved.savePendingName(name);
          offline();
        } else if (result.code === "already_registered") {
          await check();
        } else {
          return result;
        }
        return { ok: true };
      });
    },

    recover(recoveryCode: string): Promise<Attempt> {
      return inTurn(async (): Promise<Attempt> => {
        const result = await server.recover(recoveryCode);
        if (!result.ok) return result;
        registered(result.data.name, result.data);
        return { ok: true };
      });
    },

    acknowledgeCode: () => set({ newCode: null }),
  };
}

export type IdentityStore = ReturnType<typeof createIdentityStore>;

export const identityStore = createIdentityStore(api, storage);
