/**
 * Global Error Handling Utility
 * Checks EXPO_PUBLIC_DEBUG flag:
 * - DEBUG == '1': exposes raw technical error details for developers.
 * - DEBUG != '1': masks technical jargon (AxiosError, Network Error, 500, URLs, SQL, stack traces)
 *   and returns polite, user-friendly Indonesian messages.
 */

export function isDebugMode(): boolean {
  return process.env.EXPO_PUBLIC_DEBUG === '1';
}

const TECHNICAL_PATTERNS = [
  /axioserror/i,
  /network error/i,
  /network request failed/i,
  /request failed with status code/i,
  /timeout of \d+ms exceeded/i,
  /econnaborted/i,
  /econnrefused/i,
  /enotfound/i,
  /err_network/i,
  /https?:\/\/\S+/i,
  /\bsql\b|syntax error|select |insert |update |delete |doesn't have a default value/i,
  /stack|at \w+\s*\(/i,
  /typeerror|referenceerror|syntaxerror|unexpected token|cannot read propert|undefined is not/i,
  /\bssl\b|certificate|socket|hang up|etimedout/i,
];

function containsTechnicalDetails(msg: string): boolean {
  return TECHNICAL_PATTERNS.some((pattern) => pattern.test(msg));
}

export function getFriendlyErrorMessage(
  error: any,
  fallbackMessage = 'Permintaan tidak dapat diproses saat ini. Silakan coba lagi.'
): string {
  const status: number | undefined = error?.response?.status;
  const serverMessage: string | undefined = error?.response?.data?.message;
  const rawMessage: string = serverMessage || error?.message || '';

  if (isDebugMode()) {
    const prefix = status ? `[HTTP ${status}] ` : '';
    return `${prefix}${rawMessage || fallbackMessage}`;
  }

  // Production mode (DEBUG != 1): sanitize technical errors
  if (
    !error?.response &&
    (error?.code === 'ECONNABORTED' ||
      error?.code === 'ERR_NETWORK' ||
      /network error|timeout|econnaborted|enotfound|econnrefused/i.test(rawMessage))
  ) {
    return 'Terjadi gangguan koneksi, silakan periksa jaringan Anda dan coba lagi.';
  }

  if (status === 401) {
    if (serverMessage && !containsTechnicalDetails(serverMessage)) {
      return serverMessage;
    }
    return 'Sesi Anda telah berakhir atau kredensial tidak valid. Silakan masuk kembali.';
  }

  if (status === 403) {
    return 'Anda tidak memiliki hak akses untuk melakukan tindakan ini.';
  }

  if (status === 404) {
    if (serverMessage && !containsTechnicalDetails(serverMessage)) {
      return serverMessage;
    }
    return 'Data atau berkas yang diminta tidak ditemukan.';
  }

  if (status === 413) {
    return 'Ukuran berkas melebihi batas maksimal yang diizinkan.';
  }

  if (status === 429) {
    return 'Terlalu banyak permintaan dalam waktu singkat. Mohon tunggu sebentar.';
  }

  if (status && status >= 500) {
    return 'Layanan sedang mengalami gangguan sementara. Silakan coba beberapa saat lagi.';
  }

  if (rawMessage && !containsTechnicalDetails(rawMessage)) {
    return rawMessage;
  }

  return fallbackMessage;
}
