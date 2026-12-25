export function software_schema(
  release: { version: string; downloadUrl: string; wotVersion: string },
  description: string,
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: '履迹 · 战绩助手',
    url: 'https://wot.ly.run/plugin',
    description,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Windows',
    softwareVersion: release.version,
    softwareRequirements: '坦克世界 360 国服 ' + release.wotVersion,
    downloadUrl: release.downloadUrl,
    inLanguage: 'zh-CN',
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'CNY' },
  }
}
