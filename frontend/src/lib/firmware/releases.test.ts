import { afterEach, describe, expect, it, vi } from 'vitest'
import { createHash, webcrypto } from 'node:crypto'
import { downloadFirmwareAsset, parseFirmwareManifest, selectReleaseForChannel } from './releases'

const release = (version: string) => ({
  version, prerelease: version.includes('-beta.'), filename: 'drpd-firmware-combined.uf2',
  size: 512, sha256: '0'.repeat(64),
})
const parse = (releases: unknown[]) => parseFirmwareManifest({ schemaVersion: 1, releases })

afterEach(() => vi.unstubAllGlobals())

describe('firmware manifest', () => {
  it('builds a fixed, versioned UC Devices URL', () => {
    expect(parse([release('1.2.3')])[0].asset.downloadUrl)
      .toBe('https://ucdevices.com/drpd/releases/1.2.3/drpd-firmware-combined.uf2')
  })
  it.each([
    { prerelease: true }, { version: 'v1.2.3' }, { version: '../foo' },
    { filename: '../test' }, { size: 513 }, { size: -512 }, { sha256: 'bad' },
    { version: '1.0.0-beta.1', prerelease: false },
  ])('rejects malformed metadata %j', (patch) => {
    expect(() => parse([{ ...release('1.2.3'), ...patch }])).toThrow()
  })
  it('rejects duplicates and unknown schema versions', () => {
    expect(() => parse([release('1.0.0'), release('1.0.0')])).toThrow()
    expect(() => parseFirmwareManifest({schemaVersion: 2, releases: []})).toThrow()
  })
  it('checks size and rejects a malformed UF2 even with the right hash', async () => {
    vi.stubGlobal('crypto', webcrypto)
    const data = new Uint8Array(512)
    vi.stubGlobal('fetch', async () => new Response(data))
    const asset = parse([release('1.2.3')])[0].asset
    await expect(downloadFirmwareAsset({...asset, size: 1024})).rejects.toThrow(/size/)
    const sha256 = createHash('sha256').update(data).digest('hex')
    await expect(downloadFirmwareAsset({...asset, sha256})).rejects.toThrow(/UF2/)
  })
})

describe('firmware release channel selection', () => {
  it('selects the highest stable release for production', () => {
    const normalized = parse([
      release('1.4.1'),
      release('1.5.0-beta.1'),
      release('1.4.2'),
    ])

    expect(selectReleaseForChannel(normalized, 'production')?.versionText).toBe('1.4.2')
  })

  it('selects the highest version overall for beta', () => {
    const normalized = parse([
      release('1.4.1'),
      release('1.5.0-beta.1'),
    ])

    expect(selectReleaseForChannel(normalized, 'beta')?.versionText).toBe('1.5.0-beta.1')
  })

  it('allows beta users to move from beta to newer stable releases', () => {
    const normalized = parse([
      release('1.5.0-beta.2'),
      release('1.5.0'),
    ])

    expect(selectReleaseForChannel(normalized, 'beta')?.versionText).toBe('1.5.0')
  })

  it('returns null when no production release is available', () => {
    const normalized = parse([
      release('1.6.0-beta.1'),
    ])

    expect(selectReleaseForChannel(normalized, 'production')).toBeNull()
  })
})
