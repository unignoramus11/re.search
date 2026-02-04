"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { Sparkles, Loader2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import Image from "next/image";
import { PasswordInput } from "@/components/ui/PasswordInput";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const [formData, setFormData] = useState({
    username: "",
    password: "",
    email: "",
    full_name: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isLogin) {
        const { access_token } = await api.login(
          formData.username,
          formData.password,
        );
        localStorage.setItem("token", access_token);
        toast.success("Welcome back!", {
          description: "Successfully logged in.",
        });
        router.push("/");
      } else {
        await api.register(
          formData.username,
          formData.email,
          formData.password,
          formData.full_name,
        );
        toast.success("Account created!", {
          description: "Please log in with your credentials.",
        });
        setIsLogin(true);
      }
    } catch (error) {
      toast.error(isLogin ? "Login failed" : "Registration failed", {
        description:
          error instanceof Error
            ? error.message
            : "Please check your credentials and try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-full flex-col items-center justify-center p-6 bg-black">
      <div className="w-full max-w-[350px] space-y-8">
        {/* Logo / Header */}
        <div className="flex flex-col items-center gap-4 mb-8">
          <Image
            src={`${basePath}/logo.png`}
            alt="Re.Search Logo"
            width={80}
            height={80}
            className="w-20 h-20 object-contain"
            priority
            unoptimized
          />
          <h1 className="font-bold text-2xl tracking-tight text-white">
            Re.Search
          </h1>
          <p className="text-ig-secondary text-sm text-center">
            {isLogin ? "Log in " : "Sign up "} to enjoy the magic of{" "}
            <span className="inline-flex items-center gap-1 text-ig-blue font-semibold">
              Re.Search
            </span>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-4">
            <input
              type="text"
              required
              placeholder={isLogin ? "Username" : "Username"}
              value={formData.username}
              onChange={(e) =>
                setFormData({ ...formData, username: e.target.value })
              }
              className="w-full px-4 py-3 bg-ig-elevated border border-ig-stroke rounded-[4px] text-sm text-white placeholder-ig-secondary focus:outline-none focus:border-ig-secondary transition-colors"
            />

            {!isLogin && (
              <>
                <input
                  type="text"
                  required
                  placeholder="Full Name"
                  value={formData.full_name}
                  onChange={(e) =>
                    setFormData({ ...formData, full_name: e.target.value })
                  }
                  className="w-full px-4 py-3 bg-ig-elevated border border-ig-stroke rounded-[4px] text-sm text-white placeholder-ig-secondary focus:outline-none focus:border-ig-secondary transition-colors"
                />
                <input
                  type="email"
                  required
                  placeholder="Email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  className="w-full px-4 py-3 bg-ig-elevated border border-ig-stroke rounded-[4px] text-sm text-white placeholder-ig-secondary focus:outline-none focus:border-ig-secondary transition-colors"
                />
              </>
            )}

            <PasswordInput
              required
              placeholder="Password"
              value={formData.password}
              onChange={(value) =>
                setFormData({ ...formData, password: value })
              }
              className="w-full px-4 py-3 bg-ig-elevated border border-ig-stroke rounded-[4px] text-sm text-white placeholder-ig-secondary focus:outline-none focus:border-ig-secondary transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-ig-blue hover:bg-ig-blue/90 text-white font-semibold py-2.5 rounded-[8px] text-sm transition-colors flex items-center justify-center disabled:opacity-70"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isLogin ? (
              "Log in"
            ) : (
              "Sign up"
            )}
          </button>
        </form>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-ig-stroke" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-black px-2 text-ig-secondary">OR</span>
          </div>
        </div>

        {/* Footer Link */}
        <div className="text-center">
          <div className="border border-ig-stroke p-5 mt-4 rounded-sm">
            <p className="text-sm text-white/80">
              {isLogin ? "Don't have an account?" : "Have an account?"}{" "}
              <button
                onClick={() => setIsLogin(!isLogin)}
                className="text-ig-blue font-semibold hover:text-white transition-colors"
              >
                {isLogin ? "Sign up" : "Log in"}
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
