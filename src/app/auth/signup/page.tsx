"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GraduationCap, Mail, Lock, Eye, EyeOff, User } from "lucide-react";
import { ConversionEvents } from "@/lib/analytics";
import { useLanguage } from "@/contexts/LanguageContext";

/**
 * Reads the site's own language preference (same localStorage key
 * LanguageContext uses) so the verification email matches the language the
 * visitor was actually using. The page's visible text is bilingual via
 * useLanguage(); this direct read only feeds the API's `lang` parameter.
 */
function currentSiteLang(): "en" | "ar" {
  if (typeof window === "undefined") return "en";
  return window.localStorage.getItem("smartscholar.lang") === "ar" ? "ar" : "en";
}

export default function SignupPage() {
  const { pick, num, t } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (password.length < 6) {
      setError(pick(`كلمة المرور يجب ألا تقل عن ${num(6)} أحرف.`, "Password must be at least 6 characters."));
      setLoading(false);
      return;
    }

    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, name, lang: currentSiteLang() }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      // `debug` is only ever present outside production — see the signup route.
      setError(data.debug ? `${data.error}\n\n[dev] ${data.debug}` : data.error || t("common.error"));
      setLoading(false);
      return;
    }

    ConversionEvents.signup();
    // The account exists but is unverified. Send them to the "check your
    // inbox" screen — not to login, which would only reject them.
    router.push(`/auth/verify?email=${encodeURIComponent(email.trim().toLowerCase())}`);
    router.refresh();
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center page-container py-8">
      <div className="w-full max-w-md animate-fade-in">
        <div className="text-center mb-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground mb-4">
            <GraduationCap className="h-6 w-6" />
          </div>
          <h1 className="text-h2">{pick("أنشئ حسابك", "Create your account")}</h1>
          <p className="text-muted-foreground mt-2">
            {pick("ابدأ رحلتك مع المنح الدراسية اليوم", "Start your scholarship journey today")}
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{pick("إنشاء حساب", "Sign Up")}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-foreground mb-1.5">
                  {pick("الاسم الكامل", "Full Name")}
                </label>
                <div className="relative">
                  <User className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    id="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full rounded-lg border border-input bg-background ps-9 pe-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder={pick("أحمد حسن", "Ahmed Hassan")}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-foreground mb-1.5">
                  {pick("البريد الإلكتروني", "Email")}
                </label>
                <div className="relative">
                  <Mail className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full rounded-lg border border-input bg-background ps-9 pe-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="you@example.com"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-foreground mb-1.5">
                  {pick("كلمة المرور", "Password")}
                </label>
                <div className="relative">
                  <Lock className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    className="w-full rounded-lg border border-input bg-background ps-9 pe-9 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder={pick(`${num(6)} أحرف على الأقل`, "Min. 6 characters")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded-lg bg-danger/10 border border-danger/30 p-3 text-sm text-danger">
                  {error}
                </div>
              )}

              <Button type="submit" disabled={loading} className="w-full">
                {loading ? pick("جارٍ إنشاء الحساب…", "Creating account...") : pick("إنشاء حساب", "Create Account")}
              </Button>

              <p className="text-center text-xs text-muted-foreground">
                {pick("سنرسل لك رابطاً عبر البريد الإلكتروني لتأكيد عنوانك.", "We'll email you a link to confirm your address.")}
              </p>
            </form>

            <p className="mt-4 text-center text-sm text-muted-foreground">
              {pick("لديك حساب بالفعل؟", "Already have an account?")}{" "}
              <Link href="/auth/login" className="font-medium text-primary hover:text-primary-700 transition-colors">
                {pick("سجّل الدخول", "Sign in")}
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
