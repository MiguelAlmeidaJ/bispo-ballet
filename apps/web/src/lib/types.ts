export interface Lesson {
  weekday: number;
  startsAt: string;
  endsAt: string;
}
export interface Group {
  id: string;
  name: string;
  minAge: number;
  maxAge: number;
  capacity: number;
  room: string;
  description: string;
  lessons: Lesson[];
}
export type CatalogGroup = Group & { available: number };
export interface Settings {
  year: number;
  enrollmentOpen: boolean;
  enrollmentFee: number;
  tuition: number;
  discount: number;
  dueDay: number;
  finePercent: number;
  interestPercent: number;
  firstMonth: number;
  lastMonth: number;
  paymentDirections: string;
  contractTerms: string;
}
export interface Catalog {
  settings: Omit<Settings, 'contractTerms' | 'paymentDirections'> | null;
  groups: CatalogGroup[];
  today: string;
}
export interface Person {
  id: string;
  name: string;
}
export interface Student extends Person {
  birthDate: string;
  status: 'PENDING' | 'ACTIVE' | 'INACTIVE';
  groupId: string;
  group: Omit<Group, 'lessons'>;
  healthNotes: string;
  family: Person & { cpf: string; phone: string };
}
export interface Payment {
  amount: number;
  date: string;
  method: string;
  accountId: string;
}
export interface Charge {
  id: string;
  kind: 'ENROLLMENT' | 'TUITION';
  dueDate: string;
  amount: number;
  currentAmount: number;
  status: 'PAID' | 'CANCELLED' | 'DUE' | 'OVERDUE' | 'OPEN';
  daysLate: number;
  payment: Payment | null;
  student: { name: string; family?: { name: string; phone: string } };
}
export interface Enrollment {
  id: string;
  number: number;
  status: string;
  reservedUntil: string;
  schoolYear: number;
  endedOn: string | null;
  endReason: string | null;
  group: { name: string };
  student: Student;
  charges: { id: string; amount: number; payment: Payment | null }[];
}
export interface Assessment {
  id: string;
  studentId: string;
  year: number;
  term: number;
  technique: number;
  posture: number;
  musicality: number;
  expression: number;
  discipline: number;
  comment: string;
  student?: { name: string };
}
export interface Notice {
  id: string;
  title: string;
  body: string;
  createdAt: string;
}
export interface Photo {
  id: string;
  date: string;
  caption: string;
  students: Person[];
}
export interface Contract {
  id: string;
  signedBy: string;
  signedAt: string;
  digest: string;
}
interface PortalEnrollment {
  number: number;
  status: string;
  schoolYear: number;
  endedOn: string | null;
  reservedUntil: string;
  contract: Contract | null;
}
export interface Portal {
  name: string;
  notices: Notice[];
  charges: Charge[];
  photos: Photo[];
  paymentDirections: string;
  students: (Person & {
    status: string;
    group: Group;
    attendance: { present: boolean; attendance: { date: string } }[];
    evaluations: Assessment[];
    enrollment: PortalEnrollment | null;
    enrollments: PortalEnrollment[];
  })[];
}
export interface Account {
  id: string;
  name: string;
  openingBalance: number;
}
export interface Entry {
  id: string;
  direction: 'INCOME' | 'EXPENSE';
  description: string;
  category: string;
  amount: number;
  competence: string;
  dueDate: string;
  settledAt: string | null;
  accountId: string | null;
}
export interface Finance {
  charges: Charge[];
  accounts: Account[];
  entries: Entry[];
}
export interface FinanceEvent {
  id: string;
  action: string;
  subjectId: string;
  actor: string;
  reason: string;
  createdAt: string;
}
