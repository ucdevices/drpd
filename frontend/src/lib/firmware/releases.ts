/**
 * @file releases.ts
 * @copyright Copyright (c) 2026 Uncommon Devices Inc.
 *
 * Validate the reviewed website manifest and verify downloads before USB handoff.
 */
import { compareFirmwareVersions, parseFirmwareVersion, type FirmwareVersion } from './version'
import { parseDRPDFirmwareUF2, DRPD_APPLICATION_FLASH_OFFSET_BYTES } from '../device/drpd/firmwareUpdate'

export const DRPD_FIRMWARE_ASSET_NAME = 'drpd-firmware-combined.uf2'
// Website previews exercise their own manifest. Standalone builds use production.
const releaseRoot = import.meta.env.BASE_URL === '/drpd/app/'
  ? '/drpd/releases'
  : 'https://ucdevices.com/drpd/releases'

export type FirmwareUpdateChannel = 'production' | 'beta'

export interface FirmwareRelease {
  version: FirmwareVersion
  versionText: string
  channel: FirmwareUpdateChannel
  asset: { downloadUrl: string; size: number; sha256: string }
}

/** Reject ambiguous, malformed or misclassified releases before selecting a channel. */
export const parseFirmwareManifest = (data: unknown): FirmwareRelease[] => {
  if (!data || typeof data !== 'object' || !('schemaVersion' in data) || data.schemaVersion !== 1 ||
      !('releases' in data) || !Array.isArray(data.releases)) {
    throw new Error('Unsupported firmware manifest')
  }
  const seen = new Set<string>()
  return data.releases.map((entry) => {
    if (typeof entry?.version !== 'string') throw new Error('Missing firmware version')
    const version = parseFirmwareVersion(entry.version)
    const { size, sha256 } = entry
    if (entry.version !== version.text || seen.has(version.text) ||
        entry.prerelease !== version.isBeta || entry.filename !== DRPD_FIRMWARE_ASSET_NAME ||
        !Number.isSafeInteger(size) || size <= 0 || size > 8 * 1024 * 1024 || size % 512 !== 0 ||
        typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256)) {
      throw new Error(`Invalid firmware manifest entry for ${version.text}`)
    }
    seen.add(version.text)
    return {
      version,
      versionText: version.text,
      channel: version.isBeta ? 'beta' : 'production',
      asset: { size, sha256, downloadUrl: `${releaseRoot}/${version.text}/${DRPD_FIRMWARE_ASSET_NAME}` },
    }
  })
}

/** Discover published versions, revalidating the catalog on each connection. */
export const fetchFirmwareReleases = async (): Promise<FirmwareRelease[]> => {
  const response = await fetch(`${releaseRoot}/manifest.json`, { cache: 'no-cache' })
  if (!response.ok) throw new Error(`Firmware manifest request failed: ${response.status}`)
  return parseFirmwareManifest(await response.json())
}

/** Verify the entire combined file, then check the application region before disconnecting. */
export const downloadFirmwareAsset = async (asset: FirmwareRelease['asset']): Promise<Uint8Array> => {
  const response = await fetch(asset.downloadUrl)
  if (!response.ok) throw new Error(`Firmware download failed: ${response.status} ${response.statusText}`)
  const buffer = await response.arrayBuffer()
  if (buffer.byteLength !== asset.size) throw new Error('Firmware download size mismatch')
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))
  const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
  if (hex !== asset.sha256) throw new Error('Firmware SHA-256 mismatch')
  const image = new Uint8Array(buffer)
  const parsed = parseDRPDFirmwareUF2(image)
  // Published images must also fit boards with 2 MiB flash and a final settings sector.
  if (parsed.baseOffset !== DRPD_APPLICATION_FLASH_OFFSET_BYTES ||
      parsed.baseOffset + parsed.totalLength > 2 * 1024 * 1024 - 4096) {
    throw new Error('Firmware image does not fit the Dr. PD application region')
  }
  console.info(`[firmware-update] verified ${asset.downloadUrl} bytes=${asset.size} sha256=${hex}`)
  return image
}

/** Select the newest firmware release eligible for an update channel. */
export const selectReleaseForChannel = (
  releases: FirmwareRelease[],
  channel: FirmwareUpdateChannel,
): FirmwareRelease | null => {
  const eligible = releases.filter((release) => channel === 'beta' || release.channel === 'production')
  return eligible.sort((left, right) => compareFirmwareVersions(right.version, left.version))[0] ?? null
}
