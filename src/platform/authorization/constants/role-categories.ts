export const ROLE_CATEGORIES = {
  GOVERNANCE: "GOVERNANCE",
  ACADEMIC: "ACADEMIC",
  EXAMINATION: "EXAMINATION",
  ADMISSIONS: "ADMISSIONS",
  FINANCE: "FINANCE",
  HR: "HR",
  STUDENT_SERVICES: "STUDENT_SERVICES",
  ADMIN_IT: "ADMIN_IT",
  END_USERS: "END_USERS",
} as const;

export type RoleCategory =
  (typeof ROLE_CATEGORIES)[keyof typeof ROLE_CATEGORIES];

export const ROLE_CATEGORY_DETAILS: Record<
  RoleCategory,
  {
    name: string;
    description: string;
    sortOrder: number;
  }
> = {
  GOVERNANCE: {
    name: "Governance",
    description: "Institutional leadership and governance",
    sortOrder: 1,
  },

  ACADEMIC: {
    name: "Academic",
    description: "Teaching and academic administration",
    sortOrder: 2,
  },

  EXAMINATION: {
    name: "Examination",
    description: "Examinations, evaluation and results",
    sortOrder: 3,
  },

  ADMISSIONS: {
    name: "Admissions",
    description: "Admissions and applicant management",
    sortOrder: 4,
  },

  FINANCE: {
    name: "Finance",
    description: "Fees, accounts and financial operations",
    sortOrder: 5,
  },

  HR: {
    name: "Human Resources",
    description: "Employee management and payroll",
    sortOrder: 6,
  },

  STUDENT_SERVICES: {
    name: "Student Services",
    description: "Student support and campus services",
    sortOrder: 7,
  },

  ADMIN_IT: {
    name: "Administration & IT",
    description: "System administration and security",
    sortOrder: 8,
  },

  END_USERS: {
    name: "End Users",
    description: "Students, parents, alumni and applicants",
    sortOrder: 9,
  },
};