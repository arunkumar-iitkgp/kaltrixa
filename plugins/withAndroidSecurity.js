/**
 * Android hardening config plugin for Expo prebuild.
 *
 * Adds:
 * - network_security_config.xml: HTTPS only, system CAs in release, user CAs in debug
 * - backup exclusion rules for both legacy and Android 12+ backup
 * - manifest attributes for backups and network security
 */
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins')
const fs = require('fs')
const path = require('path')

const NETWORK_SECURITY_CONFIG = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="false">
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
    </base-config>
    <debug-overrides>
        <trust-anchors>
            <certificates src="system" />
            <certificates src="user" />
        </trust-anchors>
    </debug-overrides>
</network-security-config>
`

const BACKUP_RULES = `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
    <exclude domain="sharedpref" path="." />
    <exclude domain="database" path="." />
    <exclude domain="file" path="secure/" />
</full-backup-content>
`

const DATA_EXTRACTION_RULES = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
    <cloud-backup>
        <exclude domain="sharedpref" path="." />
        <exclude domain="database" path="." />
        <exclude domain="file" path="secure/" />
    </cloud-backup>
    <device-transfer>
        <exclude domain="sharedpref" path="." />
        <exclude domain="database" path="." />
        <exclude domain="file" path="secure/" />
    </device-transfer>
</data-extraction-rules>
`

function applyManifest(config) {
  return withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application?.[0]
    if (application?.$) {
      application.$['android:allowBackup'] = 'false'
      application.$['android:fullBackupContent'] = '@xml/backup_rules'
      application.$['android:dataExtractionRules'] = '@xml/data_extraction_rules'
      application.$['android:networkSecurityConfig'] = '@xml/network_security_config'
      application.$['android:usesCleartextTraffic'] = 'false'
    }
    return config
  })
}

function applyResources(config) {
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const resXmlDir = path.join(
        config.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'res',
        'xml',
      )
      await fs.promises.mkdir(resXmlDir, { recursive: true })
      await Promise.all([
        fs.promises.writeFile(path.join(resXmlDir, 'network_security_config.xml'), NETWORK_SECURITY_CONFIG),
        fs.promises.writeFile(path.join(resXmlDir, 'backup_rules.xml'), BACKUP_RULES),
        fs.promises.writeFile(path.join(resXmlDir, 'data_extraction_rules.xml'), DATA_EXTRACTION_RULES),
      ])
      return config
    },
  ])
}

module.exports = function withAndroidSecurity(config) {
  config = applyManifest(config)
  config = applyResources(config)
  return config
}
