export const LOCAL_WORKER_ID = "local-worker";

export type WorkerProfile = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
};

export type Contractor = {
  id?: number;
  workerId: string;
  name: string;
  normalizedName: string;
  phone?: string;
  createdAt: string;
  updatedAt: string;
};

export type WorkRecord = {
  id?: number;
  workerId: string;
  contractorId: number;
  workDate: string;
  workCategory: string;
  workDescription?: string;
  workplace: string;
  workingHours?: number;
  daysWorked?: number;
  agreedDailyWagePaise?: number;
  agreedWagePaise: number;
  paymentDueDate?: string;
  skills: string[];
  notes?: string;
  submissionId: string;
  createdAt: string;
  updatedAt: string;
};

export type PaymentAllocation = {
  workRecordId: number;
  amountPaise: number;
};

export type PaymentTransaction = {
  transactionId: string;
  idempotencyKey: string;
  workerId: string;
  contractorId: number;
  amountPaise: number;
  paymentDate: string;
  allocations: PaymentAllocation[];
  workRecordIds: number[];
  createdAt: string;
};

export type Advance = {
  id?: number;
  workerId: string;
  contractorId: number;
  amountPaise: number;
  receivedDate: string;
  notes?: string;
  submissionId: string;
  createdAt: string;
};

export type AdvanceAllocation = {
  id?: number;
  advanceId: number;
  workRecordId: number;
  amountPaise: number;
  submissionId: string;
  allocatedAt: string;
};

export type RecordCorrection = {
  id?: number;
  workerId: string;
  workRecordId: number;
  action: "updated" | "deleted";
  before: WorkRecord;
  after?: WorkRecord;
  correctedAt: string;
};

export type WorkEntry = {
  id: number;
  workerId: string;
  contractorId: number;
  employer: string;
  contractorPhone?: string;
  job: string;
  workDescription?: string;
  workplace: string;
  date: string;
  hours?: number;
  daysWorked?: number;
  agreedDailyWagePaise?: number;
  dailyWagePaise: number;
  paidPaise: number;
  outstandingPaise: number;
  paid: boolean;
  paidAt?: string;
  dueDate?: string;
  skills: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
};

export type LegacyWorkEntry = {
  id?: number;
  employer: string;
  contractorPhone?: string;
  job: string;
  date: string;
  hours: number;
  dailyWage: number;
  paid: boolean;
  paidAt?: string;
  dueDate?: string;
  skills?: string[];
  notes?: string;
};

export type AdvanceBalance = {
  advance: Advance;
  contractorName: string;
  appliedPaise: number;
  unallocatedPaise: number;
};
