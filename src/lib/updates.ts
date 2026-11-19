/**
 * OTA 热更新（expo-updates / EAS Update）。
 * 仅对「独立原生构建」生效；Web / Expo Go / 未配置时 isEnabled=false，返回 unsupported。
 * 用户无需重新下载安装 APK，更新由 expo-updates 在启动时拉取并热替换 JS bundle。
 */
import { Platform } from 'react-native';
import * as Updates from 'expo-updates';

export type UpdateCheckOutcome =
  | { status: 'unsupported' }
  | { status: 'none' }
  | { status: 'available'; version: string | null }
  | { status: 'error'; message: string };

/** 当前环境是否支持 OTA 热更新 */
export function updatesSupported(): boolean {
  return Platform.OS !== 'web' && Updates.isEnabled;
}

/** 检查是否有可用更新 */
export async function checkForUpdate(): Promise<UpdateCheckOutcome> {
  if (!updatesSupported()) return { status: 'unsupported' };
  try {
    const res = await Updates.checkForUpdateAsync();
    if (!res.isAvailable) return { status: 'none' };
    // 从更新 manifest 里取新版本号（expoClient.version）
    const version = extractVersion(res.manifest);
    return { status: 'available', version };
  } catch (error) {
    return { status: 'error', message: error instanceof Error ? error.message : String(error) };
  }
}

/** 拉取并应用更新（完成后重载 App 到新版本） */
export async function applyUpdate(): Promise<void> {
  await Updates.fetchUpdateAsync();
  await Updates.reloadAsync();
}

function extractVersion(manifest: unknown): string | null {
  const m = manifest as
    | { extra?: { expoClient?: { version?: unknown } } }
    | undefined;
  const v = m?.extra?.expoClient?.version;
  return typeof v === 'string' && v ? v : null;
}
