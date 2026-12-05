import AuthForm from "@/components/AuthForm";

export default function RegisterPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[#f2f6fb] px-4 py-10">
      <AuthForm mode="register" />
    </div>
  );
}
