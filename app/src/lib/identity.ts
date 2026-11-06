import type { AiIdentity } from '@/api/client'
import type { Resume } from '@/lib/cv'

export function resumeIdentity(data: Resume): AiIdentity {
  const basics = data.basics
  const profiles = Array.isArray(basics?.profiles) ? basics.profiles : []
  return {
    name: basics?.name || '',
    email: basics?.email || '',
    phone: basics?.phone || '',
    url: basics?.url || '',
    city: basics?.location?.city || '',
    region: basics?.location?.region || '',
    postalCode: basics?.location?.postalCode || '',
    urls: profiles.map((item) => item.url),
    usernames: profiles.map((item) => item.username || ''),
    employers: data.work.map((item) => item.name),
    locations: data.work.map((item) => item.location),
    schools: data.education.map((item) => item.institution),
    issuers: data.certificates.map((item) => item.issuer),
  }
}
