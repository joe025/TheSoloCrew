import AsyncStorage from "@react-native-async-storage/async-storage";
import type { RaceSession } from "../types/models";

/**
 * Repository interface. The rest of the app talks to this interface, not to
 * AsyncStorage directly — so swapping in SQLite (better querying) or a
 * cloud-synced backend later is a matter of writing a new class that
 * implements this interface, not rewriting every screen.
 */
export interface SessionRepository {
  listRaceIds(): Promise<string[]>;
  loadSession(raceId: string): Promise<RaceSession | null>;
  saveSession(session: RaceSession): Promise<void>;
  deleteSession(raceId: string): Promise<void>;
  getActiveRaceId(): Promise<string | null>;
  setActiveRaceId(raceId: string | null): Promise<void>;
}

const RACE_IDS_KEY = "solocrew:raceIds";
const ACTIVE_RACE_ID_KEY = "solocrew:activeRaceId";
const sessionKey = (raceId: string) => `solocrew:session:${raceId}`;

export class AsyncStorageSessionRepository implements SessionRepository {
  async listRaceIds(): Promise<string[]> {
    const raw = await AsyncStorage.getItem(RACE_IDS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  }

  private async addRaceId(raceId: string): Promise<void> {
    const ids = await this.listRaceIds();
    if (!ids.includes(raceId)) {
      await AsyncStorage.setItem(RACE_IDS_KEY, JSON.stringify([...ids, raceId]));
    }
  }

  async loadSession(raceId: string): Promise<RaceSession | null> {
    const raw = await AsyncStorage.getItem(sessionKey(raceId));
    return raw ? (JSON.parse(raw) as RaceSession) : null;
  }

  async saveSession(session: RaceSession): Promise<void> {
    await AsyncStorage.setItem(sessionKey(session.race.id), JSON.stringify(session));
    await this.addRaceId(session.race.id);
  }

  async deleteSession(raceId: string): Promise<void> {
    await AsyncStorage.removeItem(sessionKey(raceId));
    const ids = (await this.listRaceIds()).filter((id) => id !== raceId);
    await AsyncStorage.setItem(RACE_IDS_KEY, JSON.stringify(ids));
  }

  async getActiveRaceId(): Promise<string | null> {
    return AsyncStorage.getItem(ACTIVE_RACE_ID_KEY);
  }

  async setActiveRaceId(raceId: string | null): Promise<void> {
    if (raceId) {
      await AsyncStorage.setItem(ACTIVE_RACE_ID_KEY, raceId);
    } else {
      await AsyncStorage.removeItem(ACTIVE_RACE_ID_KEY);
    }
  }
}

// Singleton instance used by the rest of the app. Because it's typed as the
// interface (not the class), this is the one line you'd change to point the
// whole app at a different persistence backend.
export const sessionRepository: SessionRepository = new AsyncStorageSessionRepository();
