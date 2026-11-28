import {
  MissionRecord,
  ScoreSubmissionPayload,
  StudentProfile,
  TeacherConfig,
} from '../types/game';

/**
 * 預設 Google Apps Script 網頁應用程式網址常數
 * 教師可於部署後直接填入此常數並編譯，或於遊戲畫面右上角「⚙️ 教師設定」動態貼上儲存。
 * 若留空則自動啟用「本機展示／離線模式 (Local Demo Mode)」。
 */
export const DEFAULT_GAS_WEB_APP_URL = '';
export const GAS_WEB_APP_URL = DEFAULT_GAS_WEB_APP_URL;

const STORAGE_KEYS = {
  GAS_URL: 'cb11501_gas_url',
  PROFILE: 'cb11501_student_profile',
  RECORDS_PREFIX: 'cb11501_records_',
  PENDING_QUEUE: 'cb11501_pending_queue',
  DEMO_CONFIG: 'cb11501_demo_config',
};

export function getConfiguredGasUrl(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.GAS_URL);
    if (saved && saved.trim()) return saved.trim();
  } catch {
    // ignore
  }
  return DEFAULT_GAS_WEB_APP_URL.trim();
}

export function setConfiguredGasUrl(url: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.GAS_URL, url.trim());
  } catch {
    // ignore
  }
}

export function getSavedProfile(): StudentProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PROFILE);
    if (!raw) return null;
    return JSON.parse(raw) as StudentProfile;
  } catch {
    return null;
  }
}

export function saveProfile(profile: StudentProfile | null): void {
  try {
    if (!profile) {
      localStorage.removeItem(STORAGE_KEYS.PROFILE);
    } else {
      localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(profile));
    }
  } catch {
    // ignore
  }
}

function getStudentStorageKey(profile: StudentProfile): string {
  return `${STORAGE_KEYS.RECORDS_PREFIX}${profile.classId}_${profile.seatNo}`;
}

export function getLocalRecords(profile: StudentProfile): Record<string, MissionRecord> {
  try {
    const raw = localStorage.getItem(getStudentStorageKey(profile));
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, MissionRecord>;
  } catch {
    return {};
  }
}

export function saveLocalRecords(
  profile: StudentProfile,
  records: Record<string, MissionRecord>
): void {
  try {
    localStorage.setItem(getStudentStorageKey(profile), JSON.stringify(records));
  } catch {
    // ignore
  }
}

export function getDemoConfig(): TeacherConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DEMO_CONFIG);
    if (raw) {
      const parsed = JSON.parse(raw) as TeacherConfig;
      return {
        maxMainUnlocked: parsed.maxMainUnlocked ?? 20,
        enableSideQuests: parsed.enableSideQuests ?? true,
        freePlayDemo: parsed.freePlayDemo ?? false,
      };
    }
  } catch {
    // ignore
  }
  return {
    maxMainUnlocked: 20,
    enableSideQuests: true,
    freePlayDemo: false,
  };
}

export function saveDemoConfig(cfg: TeacherConfig): void {
  try {
    localStorage.setItem(STORAGE_KEYS.DEMO_CONFIG, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function getPendingQueue(): ScoreSubmissionPayload[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PENDING_QUEUE);
    if (!raw) return [];
    return JSON.parse(raw) as ScoreSubmissionPayload[];
  } catch {
    return [];
  }
}

function savePendingQueue(queue: ScoreSubmissionPayload[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.PENDING_QUEUE, JSON.stringify(queue));
  } catch {
    // ignore
  }
}

export interface InitSessionResult {
  ok: boolean;
  mode: 'CLOUD' | 'LOCAL_DEMO' | 'OFFLINE_FALLBACK';
  message?: string;
  config: TeacherConfig;
  records: Record<string, MissionRecord>;
}

/**
 * 登入同步進度與讀取教師設定 (action: "init")
 * 嚴格使用 Content-Type: text/plain;charset=utf-8 避免 Google Apps Script CORS 預檢阻擋
 */
export async function initStudentSession(profile: StudentProfile): Promise<InitSessionResult> {
  const localRecords = getLocalRecords(profile);
  const demoCfg = getDemoConfig();
  const gasUrl = getConfiguredGasUrl();

  if (!gasUrl) {
    return {
      ok: true,
      mode: 'LOCAL_DEMO',
      message: '目前已啟用「本機展示／離線模式」，闖關進度將自動儲存於本機瀏覽器。',
      config: demoCfg,
      records: localRecords,
    };
  }

  try {
    const response = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'init',
        semester: '11501',
        classId: profile.classId,
        seatNo: profile.seatNo,
        studentName: profile.studentName,
        passcode: profile.passcode || '',
      }),
    });

    const data = await response.json();
    if (!data.ok) {
      return {
        ok: false,
        mode: 'CLOUD',
        message: data.message || '雲端驗證失敗，請確認班級通行碼或設定。',
        config: demoCfg,
        records: localRecords,
      };
    }

    // 合併本機與雲端紀錄（保留各關最高分）
    const merged: Record<string, MissionRecord> = { ...localRecords };
    if (data.records && typeof data.records === 'object') {
      Object.entries(data.records as Record<string, MissionRecord>).forEach(([mId, rec]) => {
        const existing = merged[mId];
        if (!existing || rec.score >= existing.score) {
          merged[mId] = rec;
        }
      });
    }
    saveLocalRecords(profile, merged);

    return {
      ok: true,
      mode: 'CLOUD',
      config: {
        maxMainUnlocked: data.config?.maxMainUnlocked ?? 20,
        enableSideQuests: data.config?.enableSideQuests ?? true,
        freePlayDemo: demoCfg.freePlayDemo ?? false,
      },
      records: merged,
    };
  } catch (err) {
    return {
      ok: true,
      mode: 'OFFLINE_FALLBACK',
      message: `目前無法連線至雲端試算表（${err instanceof Error ? err.message : '網路離線'}），已自動切換為離線快取模式。`,
      config: demoCfg,
      records: localRecords,
    };
  }
}

export interface SubmitScoreResult {
  synced: boolean;
  mode: 'CLOUD' | 'LOCAL_DEMO' | 'QUEUED_OFFLINE';
  bestScore: number;
  message: string;
}

/**
 * 單關結算上傳成績 (action: "submitScore")
 */
export async function submitMissionScore(
  profile: StudentProfile,
  payload: Omit<ScoreSubmissionPayload, 'action' | 'semester' | 'classId' | 'seatNo' | 'studentName'>
): Promise<SubmitScoreResult> {
  const fullPayload: ScoreSubmissionPayload = {
    action: 'submitScore',
    semester: '11501',
    classId: profile.classId,
    seatNo: profile.seatNo,
    studentName: profile.studentName,
    ...payload,
  };

  // 1. 先更新本機最高分紀錄
  const localRecords = getLocalRecords(profile);
  const prev = localRecords[payload.missionId];
  const bestScore = prev ? Math.max(prev.score, payload.score) : payload.score;
  const bestStars = prev ? Math.max(prev.stars, payload.stars) : payload.stars;
  localRecords[payload.missionId] = {
    score: bestScore,
    stars: bestStars,
    completedAt: new Date().toISOString(),
  };
  saveLocalRecords(profile, localRecords);

  const gasUrl = getConfiguredGasUrl();
  if (!gasUrl) {
    return {
      synced: false,
      mode: 'LOCAL_DEMO',
      bestScore,
      message: '本機展示模式：成績已寫入瀏覽器快取（設定 Google 試算表網址後可同步至雲端）。',
    };
  }

  try {
    const response = await fetch(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(fullPayload),
    });
    const data = await response.json();
    if (!data.ok) {
      throw new Error(data.message || '雲端回傳錯誤');
    }
    return {
      synced: true,
      mode: 'CLOUD',
      bestScore: data.bestScore ?? bestScore,
      message: '已成功同步上傳至 Google 試算表（成績總表_11501 ＆ 作答明細_Logs）！',
    };
  } catch (err) {
    const queue = getPendingQueue();
    queue.push(fullPayload);
    savePendingQueue(queue);
    return {
      synced: false,
      mode: 'QUEUED_OFFLINE',
      bestScore,
      message: `雲端暫時無法連線（${err instanceof Error ? err.message : '網路中斷'}），成績已安全存入本機待補傳佇列！`,
    };
  }
}

/**
 * 補傳暫存於本機佇列中的離線成績
 */
export async function flushPendingQueue(): Promise<{ sent: number; remaining: number }> {
  const gasUrl = getConfiguredGasUrl();
  const queue = getPendingQueue();
  if (!gasUrl || queue.length === 0) {
    return { sent: 0, remaining: queue.length };
  }

  const remaining: ScoreSubmissionPayload[] = [];
  let sent = 0;

  for (const item of queue) {
    try {
      const res = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(item),
      });
      const data = await res.json();
      if (data.ok) {
        sent++;
      } else {
        remaining.push(item);
      }
    } catch {
      remaining.push(item);
    }
  }

  savePendingQueue(remaining);
  return { sent, remaining: remaining.length };
}
