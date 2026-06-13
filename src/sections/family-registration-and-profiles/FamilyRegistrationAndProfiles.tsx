import data from '@/../product/sections/family-registration-and-profiles/data.json'
import { FamilyRegistrationAndProfiles } from './components/FamilyRegistrationAndProfiles'

export default function FamilyRegistrationAndProfilesPreview() {
  return (
    <FamilyRegistrationAndProfiles
      categories={data.categories}
      uvrInfo={data.uvrInfo}
      content={data.content}
      locale="uk"
      onRegister={async (email, password, code, categoryId) => {
        console.log('Register:', { email, password, code, categoryId })
        return { ok: true }
      }}
      onNavigateToUVR={() => console.log('Navigate to UVR:', data.uvrInfo.url)}
      onLocaleChange={(locale) => console.log('Locale:', locale)}
    />
  )
}
