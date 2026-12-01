ALTER TABLE "identity"."roles"
ADD COLUMN "category" text;

--> statement-breakpoint

UPDATE "identity"."roles"
SET "category" = CASE

    WHEN "code" IN (
        'CHANCELLOR',
        'TRUSTEE',
        'VICE_CHANCELLOR',
        'PRINCIPAL',
        'REGISTRAR',
        'DEAN',
        'IQAC_COORDINATOR'
    ) THEN 'GOVERNANCE'

    WHEN "code" IN (
        'HOD',
        'PROFESSOR',
        'ASSISTANT_PROFESSOR',
        'COURSE_COORDINATOR',
        'CLASS_COUNSELLOR',
        'MENTOR',
        'LAB_IN_CHARGE',
        'BOS_MEMBER',
        'FACULTY'
    ) THEN 'ACADEMIC'

    WHEN "code" IN (
        'CONTROLLER_OF_EXAMINATIONS',
        'DEPUTY_COE',
        'EXAM_SECTION_CLERK',
        'CHIEF_SUPERINTENDENT',
        'INVIGILATOR',
        'VALUER',
        'SCRUTINISER',
        'MODERATION_BOARD'
    ) THEN 'EXAMINATION'

    WHEN "code" IN (
        'ADMISSION_OFFICER',
        'COUNSELLING_COORDINATOR',
        'DOCUMENT_VERIFIER'
    ) THEN 'ADMISSIONS'

    WHEN "code" IN (
        'FINANCE_OFFICER',
        'ACCOUNTANT',
        'CASHIER',
        'AUDITOR'
    ) THEN 'FINANCE'

    WHEN "code" IN (
        'HR_MANAGER',
        'PAYROLL_OFFICER',
        'ESTABLISHMENT_CLERK'
    ) THEN 'HR'

    WHEN "code" IN (
        'WARDEN',
        'LIBRARIAN',
        'TRANSPORT_IN_CHARGE',
        'PLACEMENT_OFFICER',
        'NSS_OFFICER',
        'NCC_OFFICER',
        'SPORTS_OFFICER',
        'COUNSELLOR',
        'ANTI_RAGGING_COMMITTEE',
        'ICC_MEMBER',
        'SC_ST_CELL_OFFICER',
        'GRIEVANCE_OFFICER'
    ) THEN 'STUDENT_SERVICES'

    WHEN "code" IN (
        'SUPER_ADMIN',
        'ACCESS_MANAGER',
        'COLLEGE_ADMIN',
        'SECURITY_ADMIN',
        'DATA_PROTECTION_OFFICER',
        'SUPPORT_ENGINEER'
    ) THEN 'ADMIN_IT'

    WHEN "code" IN (
        'STUDENT',
        'PARENT',
        'ALUMNI',
        'APPLICANT'
    ) THEN 'END_USERS'

    ELSE 'UNCATEGORIZED'

END;

--> statement-breakpoint

ALTER TABLE "identity"."roles"
ALTER COLUMN "category" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "identity"."roles" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "identity"."roles" ADD COLUMN "is_active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "identity"."roles" ADD COLUMN "is_system_role" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "identity"."roles" ADD COLUMN "sort_order" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "identity"."roles" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "identity"."roles" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;