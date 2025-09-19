// src/components/Wizards/WizardModal.tsx
import React, { ReactNode } from "react";

interface WizardStep {
  title: string;
  content: ReactNode;
  validate?: () => boolean;
}

interface WizardModalProps {
  open: boolean;
  onClose: () => void;
  steps: WizardStep[];
  onFinish: () => void;
  currentStep: number;
  setCurrentStep: (step: number) => void;

  /** Zelfde kleur als MyGames-kaart */
  bgColor?: string;
}

export default function WizardModal({
  open,
  onClose,
  steps,
  onFinish,
  currentStep,
  setCurrentStep,
  bgColor = "#374151",
}: WizardModalProps) {
  if (!open) return null;

  const isLastStep = currentStep === steps.length - 1;
  const isFirstStep = currentStep === 0;
  const current = steps[currentStep];

  const goNext = () => {
    if (current.validate && !current.validate()) return;
    if (!isLastStep) setCurrentStep(currentStep + 1);
    else onFinish();
  };

  const goBack = () => {
    if (!isFirstStep) setCurrentStep(currentStep - 1);
  };

  return (
    <div style={overlayStyle}>
      <div
        style={{
          ...modalStyle,
          backgroundColor: bgColor,                 // ← zelfde bg als MyGames
          border: "1px solid rgba(255,255,255,0.10)",
        }}
      >
        <div style={{ ...headerStyle, marginBottom: "1rem" }}>
          <h2 style={{ fontSize: "1.1rem", fontWeight: 600, color: "#ffffff", margin: 0 }}>
            {current.title}
          </h2>
          <button
            onClick={onClose}
            title="Close"
            style={buttonStyle}
            onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "rgba(255,255,255,0.20)")}
            onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "rgba(255,255,255,0.10)")}
          >
            ✕
          </button>
        </div>

        <div style={{ marginBottom: "1rem" }}>{current.content}</div>

        {!isFirstStep && (
          <div style={footerStyle}>
            <button
              onClick={goBack}
              title="Previous"
              style={buttonStyle}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "rgba(255,255,255,0.20)")}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "rgba(255,255,255,0.10)")}
            >
              ←
            </button>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button
                onClick={goNext}
                title={isLastStep ? "Finish" : "Next"}
                style={buttonStyle}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "rgba(255,255,255,0.20)")}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "rgba(255,255,255,0.10)")}
              >
                {isLastStep ? "✓" : "→"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  backgroundColor: "rgba(0,0,0,0.70)",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  zIndex: 1000,
};

const modalStyle: React.CSSProperties = {
  color: "#ffffff",
  width: "600px",
  maxWidth: "90vw",
  padding: "1rem",
  borderRadius: 12,
  boxShadow: "0 6px 20px rgba(0,0,0,0.5)",
};

const headerStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
};

const footerStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
};

const buttonStyle: React.CSSProperties = {
  backgroundColor: "rgba(255,255,255,0.10)",   // ← bg-white/10
  color: "#ffffff",
  border: "1px solid rgba(255,255,255,0.10)",
  padding: "0.5rem 0.75rem",
  borderRadius: 8,
  fontSize: "1.1rem",
  cursor: "pointer",
  transition: "background-color 0.15s ease",
};
