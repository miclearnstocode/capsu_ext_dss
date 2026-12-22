import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CircleAlert, FileText, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { login } from "./actions";
import { startGoogle } from "./google/actions";
import PasswordInput from "./password-input";
import RegistrationDetails, { type RegistrationCampus } from "./registration-details";
import { SYSTEM_NAME, SYSTEM_SUBTITLE } from "../system-title";
import styles from "./auth-form.module.css";

const inputClassName =
  "h-[3.25rem] w-full rounded-[1.25rem] border border-[#c7d6eb] bg-white pl-12 pr-4 text-base text-slate-950 shadow-sm outline-none placeholder:text-[#465a7a] focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20";

export default function AuthForm({
  mode,
  error,
  campuses,
}: {
  mode: "login" | "register";
  error?: string;
  campuses?: RegistrationCampus[] | null;
}) {
  const register = mode === "register";
  const title = register ? "Create an account" : "Sign in";
  const description = register
    ? "Use your CAPSU Google account (@capsu.edu.ph) to register."
    : "Access your account.";

  return (
    <main className={`${styles.page} grid min-h-dvh place-items-center px-4 py-6 font-sans sm:px-8 sm:py-12`}>
      <div aria-hidden="true" className={`${styles.dots} left-5 top-8`} />
      <div aria-hidden="true" className={`${styles.dots} right-5 bottom-[13%]`} />
      <div className="grid w-full max-w-[83rem] overflow-hidden rounded-[2rem] border border-white/80 bg-white shadow-[0_24px_64px_-18px_#29588966] lg:min-h-[42.5rem] lg:grid-cols-[55fr_45fr] lg:rounded-[2.5rem]">
        <header className={`${styles.hero} relative flex flex-col gap-7 overflow-hidden px-6 py-7 text-white sm:px-10 sm:py-10 lg:gap-[clamp(3rem,5vw,5rem)] lg:px-[clamp(2.75rem,3.6vw,4rem)] lg:py-[3.25rem]`}>
          <div aria-hidden="true" className={styles.photo}>
            <Image src="/auth-capsu-building.png" alt="" fill priority sizes="(min-width: 1024px) 730px, 100vw" />
          </div>
          <div aria-hidden="true" className={styles.heroShade} />
          <div aria-hidden="true" className={styles.heroWave} />

          <div className="flex items-center gap-4 sm:gap-6">
            <div className="grid size-14 shrink-0 place-items-center rounded-full bg-white lg:size-[5.5rem]">
              <Image src="/capsulogo.png" alt="" width={68} height={68} className="size-11 object-contain lg:size-[4.25rem]" />
            </div>
            <div className="border-l border-white/65 py-1 pl-4 text-sm font-semibold leading-snug sm:pl-6 sm:text-lg lg:text-[1.55rem]">
              Capiz State University
              <span className="block text-xs font-normal text-[#d5e4fb] sm:text-base lg:text-xl">RDE – CESO</span>
            </div>
          </div>

          <div className="max-w-[30rem] pb-3 lg:pb-16">
            <div aria-hidden="true" className="mb-4 h-1.5 w-11 rounded-full bg-[#ffd14a] lg:w-16" />
            <p className="text-[clamp(2.35rem,4.75vw,5.25rem)] font-extrabold leading-[0.91] tracking-[-0.045em]" aria-label={SYSTEM_NAME}>
              <span aria-hidden="true" className="block">CAPSU</span>
              <span aria-hidden="true" className="block">ExTract<span className="text-[#ffd14a]">+</span></span>
            </p>
            <p className="mt-5 text-sm leading-relaxed text-[#f0f6ff] sm:text-base lg:text-xl">
              {SYSTEM_SUBTITLE}
            </p>
          </div>
        </header>

        <section aria-labelledby="auth-heading" className="grid items-center px-6 py-8 sm:px-12 sm:py-10 lg:px-[clamp(2rem,3.6vw,4rem)] lg:pt-11 lg:pb-5">
          <div className="mx-auto w-full max-w-[28.5rem] xl:translate-x-2">
            <h1 id="auth-heading" className="text-4xl font-bold leading-[1.05] tracking-[-0.045em] text-[#08264b] sm:text-[3.5rem]">
              {title}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-[#465a7a] sm:text-xl">
              {description}
            </p>
            <div aria-hidden="true" className={`${styles.accent} mt-2.5 h-1.5 w-[8.4rem] rounded-full`} />

            <form action={register ? startGoogle.bind(null, "register") : login} className="mt-6 space-y-5">
              {error && (
                <p role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  {error}
                </p>
              )}

              {register ? <RegistrationDetails campuses={campuses ?? null} /> : (
                <>
                  <div>
                    <label htmlFor="email" className="mb-1.5 flex items-center gap-2.5 text-base font-semibold text-slate-950">
                      <Mail aria-hidden="true" className="size-4" />
                      Email address
                    </label>
                    <div className="relative">
                      <Mail aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-slate-500" />
                      <input
                        className={inputClassName}
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder="you@example.edu"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="password" className="mb-1.5 flex items-center gap-2.5 text-base font-semibold text-slate-950">
                      <LockKeyhole aria-hidden="true" className="size-4" />
                      Password
                    </label>
                    <PasswordInput className={inputClassName} autoComplete="current-password" />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={register && !campuses?.length}
                className={`${styles.accent} group relative flex min-h-14 w-full cursor-pointer items-center justify-center rounded-full px-12 text-lg font-bold text-white shadow-sm transition-[filter] hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-50`}
              >
                {register ? "Register with Google" : title}
                <ArrowRight aria-hidden="true" className="absolute right-5 size-5 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
              </button>

              {!register && <div>
                <p className="mb-3 flex items-center gap-3 text-sm font-medium text-[#34496a] before:h-px before:flex-1 before:bg-[#c7d6eb] after:h-px after:flex-1 after:bg-[#c7d6eb]">
                  Sign in with Google
                </p>
                <button
                  type="submit"
                  formAction={startGoogle.bind(null, "login")}
                  formNoValidate
                  className="flex min-h-[3.25rem] w-full cursor-pointer items-center justify-center gap-3 rounded-full border border-[#a8b7cc] bg-white px-4 text-base font-semibold text-slate-950 shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
                >
                  <Image src="/auth-google-mark.png" alt="" width={38} height={38} unoptimized />
                  Sign in with Google
                </button>
              </div>}

              <div className="flex flex-wrap items-center justify-center gap-x-2 text-sm sm:text-base">
                <span className="text-slate-600">
                  {register ? "Already have an account?" : "New to the system?"}
                </span>
                <Link
                  href={register ? "/login" : "/register"}
                  className="inline-flex min-h-10 items-center rounded font-semibold text-blue-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  {register ? "Sign in" : "Create an account"}
                </Link>
              </div>
            </form>
            <nav aria-label="Legal" className="mt-2 flex flex-wrap items-center justify-center gap-x-4 text-sm text-[#435979]">
              <Link href="/privacy-policy" className="inline-flex min-h-10 items-center gap-2 rounded hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"><ShieldCheck aria-hidden="true" className="size-4" />Privacy Policy</Link>
              <span aria-hidden="true" className="h-4 w-px bg-slate-300" />
              <Link href="/terms-of-use" className="inline-flex min-h-10 items-center gap-2 rounded hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"><FileText aria-hidden="true" className="size-4" />Terms of Use</Link>
            </nav>
          </div>
        </section>
      </div>
    </main>
  );
}
