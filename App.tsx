
import React, { useState, useEffect } from "react";
import {
  Alert,
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";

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

export default function App() {
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState("");
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("Ready");
  const [textBeforeRecording, setTextBeforeRecording] = useState("");

  const session = useLLMChatSession(
    models.llm.LFM2_5_1_2B.DEFAULT,
    {
      initialMessages: [
        {
          role: "system",
          content:
            "You are a grammar correction engine. Correct grammar and spelling while preserving the original meaning and wording. Return only the corrected text."
        }
      ],
      generationConfig: {
        temperature: 0.1,
        maxNewTokens: 128
      }
    }
  );

  useEffect(() => {
    setTelemetryEnabled(false);
  }, []);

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
  });

  // useSpeechRecognitionEvent("result", (event) => {
  //   console.log(JSON.stringify(event));
  // });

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
    const transcript = event.results[0]?.transcript?.trim();

    if (!transcript) return;

    if (event.isFinal) {
      setDraft((previous) => {
        const separator = previous && !previous.endsWith(" ") ? " " : "";
        return previous + separator + transcript;
      });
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
    setTextBeforeRecording(draft);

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
    if (!draft.trim() || loading) return;

    if (!session.isReady) {
      Alert.alert("Please wait", "The local model is still loading.");
      return;
    }

    setLoading(true);
    setStatus("Correcting grammar...");

    try {
      const corrected = await generateText(
        `Correct this text:\n${draft}`
      );

      setResult(corrected);
      setStatus("Ready");
    } catch (error) {
      Alert.alert("Error", String(error));
      setStatus("Error");
    } finally {
      setLoading(false);
    }
  }

  async function refineText(instruction: string) {
    if (!result.trim() || loading) return;

    setLoading(true);
    setStatus("Refining text...");

    try {
      const refined = await generateText(
        `Apply this instruction to the following text: ${instruction}\n\nText:\n${result}\n\nReturn only the revised text.`
      );

      setResult(refined);
      setStatus("Ready");
    } catch (error) {
      Alert.alert("Error", String(error));
      setStatus("Error");
    } finally {
      setLoading(false);
    }
  }

  async function copyText() {
    await Clipboard.setStringAsync(result || draft);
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

        <TextInput
          style={styles.input}
          multiline
          textAlignVertical="top"
          placeholder="Speak or type something..."
          value={draft}
          onChangeText={setDraft}
        />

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

        {result.length > 0 && (
          <View style={styles.resultContainer}>

            <Text style={styles.label}>
              Improved version
            </Text>

            <Text style={styles.resultText}>
              {result}
            </Text>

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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F8FA"
  },
  content: {
    padding: 24
  },
  heading: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#202B48",
    marginTop: 30
  },
  subtitle: {
    fontSize: 16,
    color: "#777",
    marginTop: 8,
    marginBottom: 30
  },
  modelLoading: {
    marginBottom: 20,
    alignItems: "center"
  },
  error: {
    color: "#D94C5C",
    marginTop: 8
  },
  micButton: {
    backgroundColor: "#5365DC",
    padding: 22,
    borderRadius: 16,
    alignItems: "center"
  },
  recording: {
    backgroundColor: "#D94C5C"
  },
  micText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 17
  },
  status: {
    textAlign: "center",
    color: "#888",
    marginVertical: 15
  },
  label: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 12,
    color: "#202B48"
  },
  input: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 14,
    padding: 16,
    minHeight: 150,
    fontSize: 16
  },
  primaryButton: {
    backgroundColor: "#202B48",
    padding: 17,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 15
  },
  disabledButton: {
    opacity: 0.5
  },
  buttonText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 15
  },
  resultContainer: {
    backgroundColor: "white",
    padding: 18,
    borderRadius: 14,
    marginTop: 25
  },
  resultText: {
    fontSize: 17,
    lineHeight: 26,
    color: "#202B48",
    marginBottom: 25
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  secondaryButton: {
    backgroundColor: "#EEF0FF",
    padding: 12,
    borderRadius: 10
  },
  privacy: {
    textAlign: "center",
    color: "#999",
    fontSize: 11,
    marginTop: 35,
    lineHeight: 17
  }
});
