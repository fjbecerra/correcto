
export type RiskLevel = "low" | "medium" | "high";

export type SecurityFinding = {
  category: string;
  label: string;
  level: RiskLevel;
  source: "pattern" | "llm";
};

export type SecurityReport = {
  risk: RiskLevel;
  findings: SecurityFinding[];
  explanation: string;
};

function luhnValid(value: string): boolean {
  const digits = value.replace(/\D/g, "");

  if (digits.length < 13 || digits.length > 19) return false;

  let sum = 0;
  let doubleDigit = false;

  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number(digits[i]);

    if (doubleDigit) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }

    sum += digit;
    doubleDigit = !doubleDigit;
  }

  return sum % 10 === 0;
}

export function detectPatterns(text: string): SecurityFinding[] {
  const findings: SecurityFinding[] = [];

  const add = (
    category: string,
    label: string,
    level: RiskLevel
  ) => {
    if (!findings.some((f) => f.category === category)) {
      findings.push({
        category,
        label,
        level,
        source: "pattern",
      });
    }
  };

  if (/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(text)) {
    add("personal_data", "Email address", "medium");
  }

  if (/\b(?:\+44|0)\s?7\d{3}[\s-]?\d{6}\b/.test(text)) {
    add("personal_data", "UK mobile number", "medium");
  }

  if (/\b(?:password|passwd|passcode|secret|api[_-]?key|access[_-]?token)\s*[:=]\s*\S+/i.test(text)) {
    add("credentials", "Possible password or secret", "high");
  }

  if (/\bAKIA[0-9A-Z]{16}\b/.test(text)) {
    add("credentials", "Possible AWS access key", "high");
  }

  if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(text)) {
    add("credentials", "Private key", "high");
  }

  const cardCandidates = text.match(/\b(?:\d[ -]?){13,19}\b/g) ?? [];

  if (cardCandidates.some(luhnValid)) {
    add("financial_data", "Possible payment card number", "high");
  }

  if (/\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/.test(text.replace(/\s/g, ""))) {
    add("financial_data", "Possible IBAN", "high");
  }

  return findings;
}
