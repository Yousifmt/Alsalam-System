"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { UserPlus } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { AddStudentsForm } from "@/components/dashboard/add-students-form";
import { useAuth } from "@/context/auth-context";

/** Admin only: create student accounts (the students can't sign themselves up). */
export default function AddStudentsPage() {
  const { role, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && role !== "admin") router.replace("/dashboard");
  }, [loading, role, router]);

  if (loading || role !== "admin") return null;

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <PageHeader
          icon={UserPlus}
          eyebrow="Manage"
          title="Add students"
          description="Create the accounts yourself. Each student gets a login and a password to hand out."
        />
      </div>
      <AddStudentsForm />
    </div>
  );
}
