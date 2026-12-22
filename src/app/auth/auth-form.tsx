import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CircleAlert, Mail } from "lucide-react";
import { login } from "./actions";
import { startGoogle } from "./google/actions";
import PasswordInput from "./password-input";
import RegistrationDetails, { type RegistrationCampus } from "./registration-details";
import { SYSTEM_NAME, SYSTEM_SUBTITLE } from "../system-title";

const inputClassName =
  "h-12 w-full rounded-xl border border-slate-300 bg-white pl-11 pr-4 text-base text-slate-950 outline-none placeholder:text-slate-500 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20";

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
    <main className="min-h-dvh bg-[#f5fbfe] px-4 py-5 font-sans sm:px-8 sm:py-10 lg:grid lg:place-items-center">
      <div className="mx-auto grid w-full max-w-6xl overflow-hidden rounded-[1.75rem] border border-[#c8e4f0] bg-white shadow-[0_24px_75px_-40px_#28469c] lg:min-h-[620px] lg:grid-cols-[1fr_1.06fr]">
        <header className="relative isolate flex flex-col justify-between gap-10 overflow-hidden bg-[#0c356a] px-6 py-7 text-white sm:px-10 sm:py-10 lg:px-12 lg:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_bottom_right,#0047ab,transparent_70%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-48 -right-40 -z-10 hidden size-[450px] rounded-full border border-white/14 shadow-[0_0_0_42px_#ffffff0c,0_0_0_85px_#ffffff09,0_0_0_130px_#ffffff07] lg:block"
          />

          <div className="flex items-center gap-3.5">
            <div className="grid size-12 shrink-0 place-items-center rounded-full bg-white sm:size-14">
              <Image src="/capsulogo.png" alt="" width={44} height={44} className="size-9 object-contain sm:size-11" />
            </div>
            <div className="text-sm font-semibold leading-snug sm:text-base">
              Capiz State University
              <span className="block text-xs font-medium text-[#def4fd] sm:text-sm">RDE – CESO</span>
            </div>
          </div>

          <div className="max-w-sm">
            <div aria-hidden="true" className="mb-4 h-1 w-8 rounded-full bg-[#ffd700] lg:mb-6" />
            <p className="text-balance text-[clamp(1.85rem,4.7vw,3.6rem)] font-semibold leading-[1.03] tracking-[-0.055em]">
              {SYSTEM_NAME}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#def4fd] sm:text-base lg:mt-4">
              {SYSTEM_SUBTITLE}
            </p>
          </div>
          <div aria-hidden="true" className="hidden lg:block" />
        </header>

        <section aria-labelledby="auth-heading" className="grid items-center px-6 py-9 sm:px-12 sm:py-12 lg:px-16">
          <div className="mx-auto w-full max-w-sm">
            <h1 id="auth-heading" className="text-3xl font-semibold tracking-[-0.045em] text-slate-950 sm:text-[2.75rem] sm:leading-[1.1]">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              {description}
            </p>

            <form action={register ? startGoogle.bind(null, "register") : login} className="mt-8 space-y-5">
              {error && (
                <p role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  {error}
                </p>
              )}

              {register ? <RegistrationDetails campuses={campuses ?? null} /> : (
                <>

                  <div>
                    <label htmlFor="email" className="mb-2 block text-sm font-semibold text-slate-800">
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
                    <label htmlFor="password" className="mb-2 block text-sm font-semibold text-slate-800">
                      Password
                    </label>
                    <PasswordInput className={inputClassName} autoComplete="current-password" />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={register && !campuses?.length}
                className="group flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl bg-[#0047ab] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0c356a] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {register ? "Register with Google" : title}
                <ArrowRight aria-hidden="true" className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
              </button>

              {!register && (
                <button
                  type="submit"
                  formAction={startGoogle.bind(null, "login")}
                  formNoValidate
                  className="flex min-h-12 w-full cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
                >
                  Sign in with Google
                </button>
              )}

              <div className="flex flex-wrap items-center justify-center gap-x-2 border-t border-slate-200 pt-4 text-sm">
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
            {!register && (
              <nav aria-label="Legal" className="mt-4 flex flex-wrap justify-center gap-x-4 text-sm">
                <Link href="/privacy-policy" className="inline-flex min-h-10 items-center rounded px-1 text-slate-700 underline underline-offset-4 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">Privacy Policy</Link>
                <Link href="/terms-of-use" className="inline-flex min-h-10 items-center rounded px-1 text-slate-700 underline underline-offset-4 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">Terms of Use</Link>
              </nav>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
