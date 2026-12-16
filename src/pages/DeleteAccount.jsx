import React from "react";
import { Link } from "react-router-dom";
import { Mail, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import DeleteAccountRequestForm from "@/components/support/DeleteAccountRequestForm";

export default function DeleteAccount() {
  return (
    <div className="min-h-screen bg-muted/30">
      <div className="max-w-3xl mx-auto px-4 py-10 sm:px-6 sm:py-16">
        <header className="mb-8 rounded-xl border border-border bg-card p-5 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-full bg-red-100 text-red-700 flex items-center justify-center shrink-0">
              <Trash2 className="w-6 h-6" />
            </span>
            <div className="min-w-0">
              <h1 className="font-heading text-2xl sm:text-4xl font-bold text-foreground leading-tight">
                Delete Your Account
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
                You can remove your YumList account and its data at any time.
              </p>
            </div>
          </div>
        </header>

        <div className="space-y-5">
          <section className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-sm">
            <h2 className="font-heading text-lg font-semibold text-foreground mb-3 pb-2 border-b border-border">
              Delete it yourself in the app
            </h2>
            <ol className="list-decimal pl-5 space-y-1.5 text-sm sm:text-base text-muted-foreground">
              <li>Sign in to YumList.</li>
              <li>Open Settings.</li>
              <li>In the Danger zone, choose Delete account and confirm.</li>
            </ol>
            <p className="mt-3 text-sm text-muted-foreground">
              Your account is removed right away, along with your profile and preferences.
            </p>
            <Button asChild className="mt-4">
              <Link to="/login">Sign in to delete your account</Link>
            </Button>
          </section>

          <section className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-sm">
            <h2 className="font-heading text-lg font-semibold text-foreground mb-3 pb-2 border-b border-border">
              Can't sign in? Request deletion
            </h2>
            <p className="mb-4 text-sm text-muted-foreground">
              Send us the email address on the account and we'll remove the account and its data for you.
            </p>
            <DeleteAccountRequestForm />
          </section>

          <section className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-sm">
            <h2 className="font-heading text-lg font-semibold text-foreground mb-3 pb-2 border-b border-border">
              Other ways to reach us
            </h2>
            <ul className="space-y-3 text-sm text-muted-foreground">
              <li className="flex items-start gap-3">
                <Mail className="w-4 h-4 mt-0.5 text-green-700 shrink-0" />
                <span>
                  Email{" "}
                  <a href="mailto:info@ratemyrep.co" className="text-green-700 hover:underline break-all">
                    info@ratemyrep.co
                  </a>
                </span>
              </li>
              <li className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 mt-0.5 text-green-700 shrink-0" />
                <span>
                  See how we handle your data in our{" "}
                  <Link to="/privacy-policy" className="text-green-700 hover:underline">
                    Privacy Policy
                  </Link>
                  .
                </span>
              </li>
            </ul>
          </section>
        </div>

        <footer className="mt-10 border-t border-border pt-6 text-sm text-muted-foreground text-center">
          <p>YumList — Less Guessing. More Yum!</p>
        </footer>
      </div>
    </div>
  );
}