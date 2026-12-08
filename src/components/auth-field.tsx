import type { ReactNode } from "react";

export function AuthStage({ children, fill = false }: { children: ReactNode; fill?: boolean }) {
  return (
    <main className={fill ? "auth-stage auth-stage-fill" : "auth-stage"}>
      <div className="auth-field" aria-hidden="true">
        <svg className="auth-lattice" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="auth-marks" width="26" height="26" patternUnits="userSpaceOnUse">
              <path d="M13 1.05 13.8 1.85 13 2.65 12.2 1.85 Z" fill="currentColor" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#auth-marks)" />
        </svg>
        <svg className="auth-arc auth-arc-a" viewBox="0 0 640 640" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="320" cy="320" r="246" stroke="currentColor" strokeWidth="1" strokeDasharray="2 12" />
          <circle cx="320" cy="320" r="176" stroke="currentColor" strokeWidth="1" strokeDasharray="1 16" />
          <path d="M320 74a246 246 0 0 1 208 118" stroke="currentColor" strokeWidth="1.35" />
          <circle cx="528" cy="192" r="2.4" fill="currentColor" />
          <circle cx="168" cy="478" r="2" fill="currentColor" />
        </svg>
        <svg className="auth-arc auth-arc-b" viewBox="0 0 640 640" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M96 390a260 260 0 0 0 448-86" stroke="currentColor" strokeWidth="1.15" />
          <path d="M150 470a300 300 0 0 0 390-210" stroke="currentColor" strokeWidth="1" strokeDasharray="1 10" />
          <circle cx="96" cy="390" r="2.2" fill="currentColor" />
          <circle cx="544" cy="304" r="2.2" fill="currentColor" />
        </svg>
      </div>
      <div className="relative z-10 flex w-full justify-center px-4 py-16">{children}</div>
    </main>
  );
}
