
import {
  AdsConsent,
  mobileAds,
} from 'react-native-google-mobile-ads';

export async function initialiseAds() {
  try {
    // 1. Refresh consent information from Google.
    await AdsConsent.requestInfoUpdate();

    // 2. Show the consent form if Google requires one.
    const consentInfo =
      await AdsConsent.loadAndShowConsentFormIfRequired();

    // 3. Never initialise ads unless Google permits requests.
    if (!consentInfo.canRequestAds) {
      return false;
    }

    // 4. Initialise the Google Mobile Ads SDK.
    await mobileAds().initialize();

    return true;
  } catch (error) {
    console.error('UMP consent error:', error);

    // Fail closed: don't request ads if consent processing fails.
    return false;
  }
}

export async function showPrivacyOptions() {
  try {
    await AdsConsent.showPrivacyOptionsForm();
  } catch (error) {
    console.error('Privacy options error:', error);
  }
}
