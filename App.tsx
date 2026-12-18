
import React, { useState, useEffect, useRef } from "react";
import { styles } from "./styles";
import {
  Alert,
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import * as Clipboard from "expo-clipboard";

import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent
} from "expo-speech-recognition";

import {
  models,
  useLLMChatSession,
  setTelemetryEnabled
} from "react-native-executorch";

import mobileAds, {
  BannerAd,
  BannerAdSize,
  TestIds,
  AdsConsent,
} from "react-native-google-mobile-ads";

const BANNER_AD_UNIT_ID = __DEV__
  ? TestIds.BANNER
  : "ca-app-pub-8886434825601638/1060079880";

export default function App() {
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState("");
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("Ready");
  const [interimText, setInterimText] = useState("");
  const pendingImprove = useRef(false);
  const [adsAllowed, setAdsAllowed] = useState(false);

  const adsStarted = useRef(false);

useEffect(() => {
  setTelemetryEnabled(false);

  async function startAds() {
    try {
      // Check whether consent was obtained in a previous session.
      const previousConsent = await AdsConsent.getConsentInfo();

      if (previousConsent.canRequestAds) {
        await initialiseMobileAds();
      }

      // Request fresh consent and show a form if required.
      await AdsConsent.gatherConsent();

      const updatedConsent = await AdsConsent.getConsentInfo();

      if (updatedConsent.canRequestAds) {
        await initialiseMobileAds();
      }
    } catch (error) {
      console.error("UMP consent error:", error);

      // A network error doesn't automatically invalidate
      // consent from a previous session.
      try {
        const consent = await AdsConsent.getConsentInfo();

        if (consent.canRequestAds) {
          await initialiseMobileAds();
        }
      } catch (consentError) {
        console.error("Unable to check consent:", consentError);
      }
    }
  }

  async function initialiseMobileAds() {
    if (adsStarted.current) return;

    adsStarted.current = true;

    try {
      await mobileAds().initialize();
      setAdsAllowed(true);
      console.log("AdMob initialised");
    } catch (error) {
      adsStarted.current = false;
      console.error("AdMob initialisation error:", error);
    }
  }

  startAds();
}, []);

  const session = useLLMChatSession(
    models.llm.LFM2_5_1_2B.DEFAULT,
    {
      initialMessages: [
        {
          role: "system",
          content: `You are a speech transcription correction engine.

The input is text produced by speech recognition.
Correct likely transcription errors, grammar and spelling.

Preserve the speaker's intended meaning and original wording.
Do not rewrite, summarise, or add information.
Return ONLY the corrected transcript.
Never return instructions or explanations.`
        }
      ],
      generationConfig: {
        temperature: 0.1,
        maxNewTokens: 128
      }
    }
  );

  useEffect(() => {
    if (session.isReady) {
      setStatus("Ready");
    }
  }, [session.isReady]);

  useSpeechRecognitionEvent("start", () => {
    setListening(true);
  });

  useSpeechRecognitionEvent("end", () => {
    setListening(false);
    setInterimText("");

    if (pendingImprove.current) {
      pendingImprove.current = false;

      setTimeout(() => {
        improveText();
      }, 150);
    }
  });

  useSpeechRecognitionEvent("end", () => {
    setListening(false);
    setStatus("Finished listening");
  });

  useSpeechRecognitionEvent("error", (event) => {
    console.error("SPEECH ERROR:", event);

    setListening(false);
    setStatus(event.message || "Speech recognition error");
  });

  useSpeechRecognitionEvent("result", (event) => {
    const transcript = event.results[0]?.transcript?.trim() ?? "";

    if (!transcript) return;

    if (event.isFinal) {
      setDraft((previous) =>
        previous.trim()
          ? `${previous.trim()} ${transcript}`
          : transcript
      );
      setInterimText("");
    } else {
      setInterimText(transcript);
    }
  });

  async function toggleRecording() {
    if (listening) {
      ExpoSpeechRecognitionModule.stop();
      return;
    }

    const permission =
      await ExpoSpeechRecognitionModule.requestPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        "Permission required",
        "Please allow microphone access."
      );
      return;
    }

    setResult("");
    setInterimText("");

    try {
      ExpoSpeechRecognitionModule.start({
        lang: "en-GB",
        interimResults: true,
        continuous: true,
        requiresOnDeviceRecognition: true
      });
    } catch (error) {
      Alert.alert("Speech recognition", String(error));
    }
  }

  async function generateText(prompt: string) {
    if (!session.isReady) {
      throw new Error("The local model is not ready yet.");
    }

    const turn = await session.sendMessage(prompt);

    const lastMessage = turn.messages[turn.messages.length - 1];

    if (!lastMessage?.content) {
      throw new Error("The model returned an empty response.");
    }

    return lastMessage.content.trim();
  }

  async function improveText() {
    if (loading) return;

    if (listening) {
      pendingImprove.current = true;
      ExpoSpeechRecognitionModule.stop();
      return;
    }

    if (!draft.trim()) return;

    if (!session.isReady) {
      Alert.alert("Please wait", "The local model is still loading.");
      return;
    }

    setLoading(true);
    setStatus("Correcting grammar...");

    try {
      const corrected = await generateText(draft.trim());

      setDraft(corrected);
      setResult("");
      setStatus("Ready");
    } catch (error) {
      Alert.alert("Error", String(error));
      setStatus("Error");
    } finally {
      setLoading(false);
    }
  }

  async function refineText(instruction: string) {
    if (!draft.trim() || loading) return;

    setLoading(true);
    setStatus("Refining text...");

    try {
      const refined = await generateText(
        `${instruction}\n\nText:\n${draft}`
      );

      setDraft(refined);
      setStatus("Ready");
    } catch (error) {
      Alert.alert("Error", String(error));
      setStatus("Error");
    } finally {
      setLoading(false);
    }
  }

  async function copyText() {
    await Clipboard.setStringAsync(draft);
    setStatus("Copied!");
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>

        <Text style={styles.heading}>
          Voice Grammar
        </Text>

        <Text style={styles.subtitle}>
          Speak naturally. Write better.
        </Text>

        {!session.isReady && (
          <View style={styles.modelLoading}>
            <ActivityIndicator />
            <Text style={styles.status}>
              Loading local model: {session.downloadProgress.toFixed(0)}%
            </Text>
            {session.error && (
              <Text style={styles.error}>
                {String(session.error)}
              </Text>
            )}
          </View>
        )}

        <TouchableOpacity
          style={[
            styles.micButton,
            listening && styles.recording
          ]}
          onPress={toggleRecording}
          disabled={loading}
        >
          <Text style={styles.micText}>
            {listening ? "Stop listening" : "🎙 Start speaking"}
          </Text>
        </TouchableOpacity>

        <Text style={styles.status}>{status}</Text>

        <Text style={styles.label}>Your words</Text>

        <View style={{ position: "relative" }}>
          <TextInput
            style={[styles.input, { paddingRight: 40 }]}
            multiline
            textAlignVertical="top"
            placeholder="Speak or type something..."
            value={draft + (interimText ? (draft ? " " : "") + interimText : "")}
            onChangeText={setDraft}
          />

          {(draft.length > 0 || interimText.length > 0) && (
            <TouchableOpacity
              onPress={() => {
                if (listening) {
                  ExpoSpeechRecognitionModule.stop();
                }

                setDraft("");
                setInterimText("");
                setResult("");
                setStatus("Ready");
              }}
              style={{
                position: "absolute",
                top: 10,
                right: 10,
                padding: 5,
              }}
            >
              <Text style={{ fontSize: 20, color: "#888" }}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={[
            styles.primaryButton,
            !session.isReady && styles.disabledButton
          ]}
          onPress={improveText}
          disabled={loading || !draft.trim() || !session.isReady}
        >
          {loading
            ? <ActivityIndicator color="white" />
            : <Text style={styles.buttonText}>
                Improve grammar
              </Text>
          }
        </TouchableOpacity>

        {draft.length > 0 && (
          <View style={styles.resultContainer}>
            <Text style={styles.label}>
              Change the tone
            </Text>

            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() =>
                  refineText("Make it friendlier and more natural.")
                }
                disabled={loading}
              >
                <Text>Friendlier</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() =>
                  refineText("Make it more professional.")
                }
                disabled={loading}
              >
                <Text>Professional</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() =>
                  refineText("Make it shorter.")
                }
                disabled={loading}
              >
                <Text>Shorter</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={copyText}
              disabled={loading}
            >
              <Text style={styles.buttonText}>
                Copy text
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={styles.privacy}>
          Your voice and text are processed on-device.
          No recordings or text are sent to a server.
        </Text>

      </ScrollView>

      <View style={{ alignItems: "center", paddingVertical: 4 }}>
        {adsAllowed && (
          <BannerAd
            unitId={BANNER_AD_UNIT_ID}
            size={BannerAdSize.BANNER}
            onAdFailedToLoad={(error) => {
              console.error("Banner ad failed to load:", error);
            }}
          />
        )}
      </View>

    </SafeAreaView>
  );
}
