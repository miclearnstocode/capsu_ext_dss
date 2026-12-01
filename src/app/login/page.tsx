import type { Metadata } from "next";
import Image from "next/image";
import { ArrowRight, CircleAlert, Mail } from "lucide-react";
import { login, signup } from "./actions";
import PasswordInput from "./password-input";

export const metadata: Metadata = {
  title: "Sign in | CAPSU Extension Services",
};

const inputClassName =
  "h-12 w-full rounded-xl border border-slate-300 bg-white pl-11 pr-4 text-base text-slate-950 outline-none placeholder:text-slate-500 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20";

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="min-h-dvh bg-[#f3f7f6] px-4 py-5 font-sans sm:px-8 sm:py-10 lg:grid lg:place-items-center">
      <div className="mx-auto grid w-full max-w-6xl overflow-hidden rounded-[1.75rem] border border-[#dde8e6] bg-white shadow-[0_24px_75px_-40px_#153f41] lg:min-h-[620px] lg:grid-cols-[1fr_1.06fr]">
        <header className="relative isolate flex flex-col justify-between gap-10 overflow-hidden bg-[#10332f] px-6 py-7 text-white sm:px-10 sm:py-10 lg:px-12 lg:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_bottom_right,#21786a,transparent_70%)]"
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
              <span className="block text-xs font-medium text-[#c2e4db] sm:text-sm">RDE – CESO</span>
            </div>
          </div>

          <div className="max-w-sm">
            <div aria-hidden="true" className="mb-4 h-1 w-8 rounded-full bg-[#8edfc4] lg:mb-6" />
            <p className="text-[clamp(1.85rem,4.7vw,3.6rem)] font-semibold leading-[1.03] tracking-[-0.055em]">
              Extension Services
            </p>
            <p className="mt-2 text-sm text-[#c2e4db] sm:text-base lg:mt-4">
              Decision Support System
            </p>
          </div>
          <div aria-hidden="true" className="hidden lg:block" />
        </header>

        <section aria-labelledby="login-heading" className="grid items-center px-6 py-9 sm:px-12 sm:py-12 lg:px-16">
          <div className="mx-auto w-full max-w-sm">
            <h1 id="login-heading" className="text-3xl font-semibold tracking-[-0.045em] text-slate-950 sm:text-[2.75rem] sm:leading-[1.1]">
              Sign in
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              Access your extension services account.
            </p>

            <form className="mt-8 space-y-5">
              {error && (
                <p role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  {error}
                </p>
              )}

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
                <PasswordInput className={inputClassName} />
              </div>

              <button
                type="submit"
                formAction={login}
                className="group flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl bg-[#176052] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#104f43] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700"
              >
                Sign in
                <ArrowRight aria-hidden="true" className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
              </button>

              <div className="flex flex-wrap items-center justify-center gap-x-2 border-t border-slate-200 pt-4 text-sm">
                <span className="text-slate-600">New to the system?</span>
                <button
                  type="submit"
                  formAction={signup}
                  className="min-h-10 cursor-pointer rounded font-semibold text-teal-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                  Create an account
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
