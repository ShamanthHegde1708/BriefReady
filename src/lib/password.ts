export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  hints: string[];
}

export function measurePassword(password: string): PasswordStrength {
  const checks = [
    { ok: password.length >= 8, hint: 'At least 8 characters' },
    { ok: /[a-z]/.test(password) && /[A-Z]/.test(password), hint: 'Upper and lower case' },
    { ok: /\d/.test(password), hint: 'A number' },
    { ok: /[^A-Za-z0-9]/.test(password), hint: 'A symbol' },
  ];
  const passed = checks.filter((check) => check.ok).length;
  const score = (password.length === 0 ? 0 : Math.min(4, Math.max(1, passed))) as PasswordStrength['score'];
  const labels = ['', 'Weak', 'Fair', 'Good', 'Strong'];
  return {
    score,
    label: labels[score],
    hints: checks.filter((check) => !check.ok).map((check) => check.hint),
  };
}
