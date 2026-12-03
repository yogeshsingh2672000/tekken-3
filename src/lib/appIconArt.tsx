// Generic app icon: a silver disc with a red hub. Rendered to PNG by next/og.
export function AppIconArt({ size }: { size: number }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0b0d12",
      }}
    >
      <div
        style={{
          width: size * 0.74,
          height: size * 0.74,
          borderRadius: "50%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background:
            "radial-gradient(circle, #f8fafc 0%, #94a3b8 38%, #e2e8f0 62%, #64748b 100%)",
        }}
      >
        <div
          style={{
            width: size * 0.26,
            height: size * 0.26,
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#ef4444",
          }}
        >
          <div
            style={{
              width: size * 0.08,
              height: size * 0.08,
              borderRadius: "50%",
              background: "#0b0d12",
            }}
          />
        </div>
      </div>
    </div>
  );
}
