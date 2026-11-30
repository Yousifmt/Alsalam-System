import { PageHeader } from "@/components/dashboard/page-header";
import { QuizBuilderForm } from "@/components/dashboard/quiz-builder-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HelpCircle, PencilRuler } from "lucide-react";

export default function NewQuizPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        icon={PencilRuler}
        eyebrow="Manage"
        title="Quiz Builder"
        description="Manually create a new quiz with custom questions."
      />

      <div className="grid gap-8 md:grid-cols-3">
        <div className="md:col-span-2">
          <Card className="rounded-2xl border-border/70 shadow-sm">
            <CardHeader>
              <CardTitle>Create New Quiz</CardTitle>
              <CardDescription>Assign a course (Security+ / A+ / Unassigned), then add questions.</CardDescription>
            </CardHeader>
            <CardContent>
              <QuizBuilderForm />
            </CardContent>
          </Card>
        </div>
        <div className="space-y-4">
          <Card className="rounded-2xl border-accent/20 bg-gradient-to-br from-accent/[0.07] to-secondary shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><HelpCircle className="text-accent" /> Instructions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>Use this form to build your quiz from scratch.</p>
              <p><strong>1. Details:</strong> Add a quiz title and description.</p>
              <p><strong>2. Course:</strong> Choose Security+, A+, or keep Unassigned.</p>
              <p><strong>3. Questions:</strong> Click “Add Question” to create a new question.</p>
              <p><strong>4. Correct Answer:</strong> Select the correct answer for each question.</p>
              <p><strong>5. Save:</strong> Click “Save Quiz”.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
