import { safeStorage } from 'electron'
import { getDatabase } from '../database'
import { logger } from '../utils/logger'

/**
 * 加密前缀标记 — safeStorage 加密后的数据以此开头，用于区分明文与密文。
 * safeStorage 加密后的字符串包含不可打印字符，我们将其转为 base64 存储并加前缀。
 */
const ENCRYPTED_PREFIX = 'enc:'

/**
 * EncryptionService — 封装 Electron safeStorage，提供 API Key 加密/解密能力。
 *
 * 当 safeStorage 不可用时（如 Linux 未安装密钥环），降级为 base64 编码并发出警告。
 */
class EncryptionServiceClass {
  /** safeStorage 是否可用 */
  isAvailable(): boolean {
    return safeStorage.isEncryptionAvailable()
  }

  /**
   * 加密明文字符串。
   * - safeStorage 可用：返回 `enc:` + base64(encryptString(plaintext))
   * - safeStorage 不可用：返回 `enc:` + base64(plaintext) + 警告
   */
  encrypt(plaintext: string): string {
    if (!plaintext) return ''
    try {
      if (this.isAvailable()) {
        const encrypted = safeStorage.encryptString(plaintext)
        return ENCRYPTED_PREFIX + encrypted.toString('base64')
      }
      // Fallback: base64 编码（非安全加密）
      logger.warn('[Encryption] safeStorage 不可用，使用 base64 降级编码（不安全）')
      return ENCRYPTED_PREFIX + Buffer.from(plaintext, 'utf-8').toString('base64')
    } catch (err) {
      logger.error('[Encryption] 加密失败', { error: (err as Error).message })
      return ENCRYPTED_PREFIX + Buffer.from(plaintext, 'utf-8').toString('base64')
    }
  }

  /**
   * 解密字符串。
   * - 以 `enc:` 开头：去除前缀后 base64 解码，再 safeStorage 解密
   * - 不以 `enc:` 开头：视为明文直接返回（向后兼容旧数据）
   */
  decrypt(ciphertext: string): string {
    if (!ciphertext) return ''
    try {
      if (!ciphertext.startsWith(ENCRYPTED_PREFIX)) {
        // 明文（旧数据），直接返回
        return ciphertext
      }
      const data = ciphertext.slice(ENCRYPTED_PREFIX.length)
      const buffer = Buffer.from(data, 'base64')
      if (this.isAvailable()) {
        return safeStorage.decryptString(buffer)
      }
      // Fallback: base64 解码
      return buffer.toString('utf-8')
    } catch (err) {
      logger.error('[Encryption] 解密失败，返回空字符串', { error: (err as Error).message })
      return ''
    }
  }

  /** 判断字符串是否已加密（以 enc: 前缀开头） */
  isEncrypted(value: string): boolean {
    return value.startsWith(ENCRYPTED_PREFIX)
  }

  /**
   * 迁移数据库中存储为明文的 API Key 为加密格式。
   * 在应用启动、数据库初始化后调用。
   */
  migratePlaintextKeys(): void {
    if (!this.isAvailable()) {
      logger.warn('[Encryption] safeStorage 不可用，跳过明文迁移')
      return
    }

    try {
      const db = getDatabase()
      const rows = db.prepare('SELECT id, api_key FROM ai_model_configs').all() as { id: string; api_key: string }[]
      let migrated = 0

      for (const row of rows) {
        if (!row.api_key) continue
        // 已加密则跳过
        if (this.isEncrypted(row.api_key)) continue

        // 明文 → 加密
        const encrypted = this.encrypt(row.api_key)
        db.prepare('UPDATE ai_model_configs SET api_key = ? WHERE id = ?').run(encrypted, row.id)
        migrated++
      }

      if (migrated > 0) {
        logger.info(`[Encryption] 已迁移 ${migrated} 条明文 API Key 为加密格式`)
      }
    } catch (err) {
      logger.error('[Encryption] 明文迁移失败', { error: (err as Error).message })
    }
  }
}

/** 加密服务单例 */
export const encryptionService = new EncryptionServiceClass()
