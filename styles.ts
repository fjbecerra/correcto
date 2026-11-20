import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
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