import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../store';

/**
 * web 端摄像头扫码：getUserMedia + 原生 BarcodeDetector（Chrome/Edge 内置，免依赖）。
 * RNW 没有 <video>，用 ref 拿到宿主 div 后命令式挂载视频元素。
 * 无摄像头 / 拒绝授权 / 浏览器不支持时给出明确提示，粘贴导入仍可用。
 */

type ScanStatus = 'starting' | 'active' | 'denied' | 'noCamera' | 'unsupported' | 'error';

type BarcodeDetectorLike = {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
};
type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

export function WebScanner({
  onScanned,
  deniedText,
  retryText,
  unsupportedText,
  startingText,
  errorText,
  noCameraText,
  style,
}: {
  onScanned: (data: string) => void;
  deniedText: string;
  retryText: string;
  unsupportedText: string;
  startingText: string;
  errorText: string;
  noCameraText: string;
  style?: StyleProp<ViewStyle>;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const scanRef = useRef(onScanned);
  const { palette } = useStore();
  // 初始状态惰性求值：环境不支持就直接落终态，避免 effect 里同步 setState
  const [status, setStatus] = useState<ScanStatus>(() => {
    if (Platform.OS !== 'web') return 'unsupported';
    const Ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
    return !navigator.mediaDevices?.getUserMedia || !Ctor ? 'unsupported' : 'starting';
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    scanRef.current = onScanned;
  });

  useEffect(() => {
    if (status === 'unsupported') return;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let video: HTMLVideoElement | null = null;
    let cancelled = false;

    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        const host = hostRef.current;
        if (!host) return;
        video = document.createElement('video');
        video.autoplay = true;
        video.muted = true;
        video.playsInline = true;
        video.setAttribute('playsinline', '');
        video.style.width = '100%';
        video.style.height = '100%';
        video.style.objectFit = 'cover';
        video.srcObject = stream;
        host.appendChild(video);
        await video.play().catch(() => {});
        if (cancelled) return;
        setStatus('active');
        const Ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor })
          .BarcodeDetector;
        if (!Ctor) {
          setStatus('unsupported');
          return;
        }
        const detector = new Ctor({ formats: ['qr_code'] });
        timer = setInterval(async () => {
          if (!video || video.readyState < 2) return;
          try {
            const codes = await detector.detect(video);
            const hit = codes.find((c) => c.rawValue);
            if (hit) scanRef.current(hit.rawValue);
          } catch {
            // 单帧识别失败忽略，下一帧继续
          }
        }, 350);
      } catch (err) {
        if (cancelled) return;
        const name = (err as DOMException)?.name;
        if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'NotReadableError') {
          setStatus('noCamera');
        } else if (name === 'NotAllowedError') {
          setStatus('denied');
        } else {
          setStatus('error');
        }
      }
    };

    start();

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
      if (video && video.parentElement) video.parentElement.removeChild(video);
    };
  }, [attempt, status]);

  const placeholder = () => {
    switch (status) {
      case 'unsupported':
        return { icon: 'alert-circle-outline' as const, text: unsupportedText, retry: false };
      case 'denied':
        return { icon: 'lock-closed-outline' as const, text: deniedText, retry: true };
      case 'noCamera':
        return { icon: 'videocam-off-outline' as const, text: noCameraText, retry: true };
      case 'error':
        return { icon: 'alert-circle-outline' as const, text: errorText, retry: true };
      default:
        return { icon: 'camera-outline' as const, text: startingText, retry: false };
    }
  };

  const { icon, text, retry: canRetry } = placeholder();

  return (
    <View
      style={[styles.wrap, { borderColor: palette.border, backgroundColor: palette.surfaceAlt }, style]}
    >
      {/* 宿主 div：视频元素挂在这里 */}
      <View
        style={[StyleSheet.absoluteFill, styles.host]}
        ref={(el) => {
          hostRef.current = el as unknown as HTMLDivElement | null;
        }}
      />
      {status !== 'active' ? (
        <View style={[StyleSheet.absoluteFill, styles.placeholder]}>
          <Ionicons name={icon} size={28} color={palette.textFaint} />
          <Text style={[styles.placeholderText, { color: palette.textMuted }]}>{text}</Text>
          {canRetry ? (
            <Pressable
              onPress={() => {
                setStatus('starting');
                setAttempt((n) => n + 1);
              }}
              style={[styles.retryBtn, { backgroundColor: palette.accent }]}
              accessibilityRole="button"
              accessibilityLabel={retryText}
            >
              <Text style={{ color: palette.accentText, fontSize: 12.5, fontWeight: '700' }}>
                {retryText}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 220,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  host: {
    overflow: 'hidden',
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
  },
  placeholderText: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
  },
  retryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
});
