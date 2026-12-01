import {
  ROLE_CATEGORIES,
  type RoleCategory,
} from "./role-categories.js";

export interface RoleTemplate {
  code: string;
  name: string;
  category: RoleCategory;
  sortOrder: number;
}

type RoleDefinition = readonly [
  code: string,
  name: string,
];

const ROLE_GROUPS: Record<
  RoleCategory,
  readonly RoleDefinition[]
> = {
  GOVERNANCE: [
    ["CHANCELLOR", "Chancellor"],
    ["TRUSTEE", "Trustee"],
    ["VICE_CHANCELLOR", "Vice-Chancellor"],
    ["PRINCIPAL", "Principal"],
    ["REGISTRAR", "Registrar"],
    ["DEAN", "Dean"],
    ["IQAC_COORDINATOR", "IQAC Coordinator"],
  ],

  ACADEMIC: [
    ["HOD", "Head of Department"],
    ["PROFESSOR", "Professor"],
    ["ASSISTANT_PROFESSOR", "Assistant Professor"],
    ["COURSE_COORDINATOR", "Course Coordinator"],
    ["CLASS_COUNSELLOR", "Class Counsellor"],
    ["MENTOR", "Mentor"],
    ["LAB_IN_CHARGE", "Lab In-charge"],
    ["BOS_MEMBER", "Board of Studies Member"],
    ["FACULTY", "Faculty"],
  ],

  EXAMINATION: [
    [
      "CONTROLLER_OF_EXAMINATIONS",
      "Controller of Examinations",
    ],
    ["DEPUTY_COE", "Deputy Controller of Examinations"],
    ["EXAM_SECTION_CLERK", "Exam Section Clerk"],
    ["CHIEF_SUPERINTENDENT", "Chief Superintendent"],
    ["INVIGILATOR", "Invigilator"],
    ["VALUER", "Valuer"],
    ["SCRUTINISER", "Scrutiniser"],
    ["MODERATION_BOARD", "Moderation Board"],
  ],

  ADMISSIONS: [
    ["ADMISSION_OFFICER", "Admission Officer"],
    ["COUNSELLING_COORDINATOR", "Counselling Coordinator"],
    ["DOCUMENT_VERIFIER", "Document Verifier"],
  ],

  FINANCE: [
    ["FINANCE_OFFICER", "Finance Officer"],
    ["ACCOUNTANT", "Accountant"],
    ["CASHIER", "Cashier"],
    ["AUDITOR", "Auditor"],
  ],

  HR: [
    ["HR_MANAGER", "HR Manager"],
    ["PAYROLL_OFFICER", "Payroll Officer"],
    ["ESTABLISHMENT_CLERK", "Establishment Clerk"],
  ],

  STUDENT_SERVICES: [
    ["WARDEN", "Warden"],
    ["LIBRARIAN", "Librarian"],
    ["TRANSPORT_IN_CHARGE", "Transport In-charge"],
    ["PLACEMENT_OFFICER", "Placement Officer"],
    ["NSS_OFFICER", "NSS Officer"],
    ["NCC_OFFICER", "NCC Officer"],
    ["SPORTS_OFFICER", "Sports Officer"],
    ["COUNSELLOR", "Counsellor"],
    ["ANTI_RAGGING_COMMITTEE", "Anti-Ragging Committee"],
    ["ICC_MEMBER", "ICC Member"],
    ["SC_ST_CELL_OFFICER", "SC/ST Cell Officer"],
    ["GRIEVANCE_OFFICER", "Grievance Officer"],
  ],

  ADMIN_IT: [
    ["SUPER_ADMIN", "Super Admin"],
    ["ACCESS_MANAGER", "Access Manager"],
    ["COLLEGE_ADMIN", "College Admin"],
    ["SECURITY_ADMIN", "Security Admin"],
    ["DATA_PROTECTION_OFFICER", "Data Protection Officer"],
    ["SUPPORT_ENGINEER", "Support Engineer"],
  ],

  END_USERS: [
    ["STUDENT", "Student"],
    ["PARENT", "Parent"],
    ["ALUMNI", "Alumni"],
    ["APPLICANT", "Applicant"],
  ],
};

export const ROLE_CATALOGUE: RoleTemplate[] =
  Object.values(ROLE_CATEGORIES).flatMap(
    (category) =>
      ROLE_GROUPS[category].map(
        ([code, name], index) => ({
          code,
          name,
          category,
          sortOrder: index + 1,
        }),
      ),
  );