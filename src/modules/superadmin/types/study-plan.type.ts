import type { ApprovalStatusEnum } from '@/shared/enums/approval-status.enum'
import type { PeriodTypeEnum } from '@/shared/enums/period-type.enum'
import type { StudyPlanStatus } from '@/modules/superadmin/constants/studyPlanStatus'

export interface StudyPlanType {
    id: number

    /* ---------------------------------------------------------------------- */
    /* CORE DATA                                                               */
    /* ---------------------------------------------------------------------- */
    careerId: number
    officialCode: string
    periodType: PeriodTypeEnum
    periods: number
    startYear: number

    /* ---------------------------------------------------------------------- */
    /* RELATIONS                                                               */
    /* ---------------------------------------------------------------------- */
    career?: {
        id: number
        name: string
        shortName?: string
        officialCode?: string
    }

    /* ---------------------------------------------------------------------- */
    /* AUDIT / FLOW                                                            */
    /* ---------------------------------------------------------------------- */
    createdBy: number
    collegeId?: number | null

    approvedBy?: number | null
    approvedAt?: string | null
    approvalStatus: ApprovalStatusEnum

    /* Ciclo de vida (SP-1/SP-2): fuente del estado del plan. */
    status: StudyPlanStatus
    statusLabel?: string

    isActive: boolean

    creator?: { id: number; name?: string; email?: string } | null
    approver?: { id: number; name?: string; email?: string } | null
    studyPlan?: { id: number; name?: string; officialCode?: string } | null

    /* ---------------------------------------------------------------------- */
    /* TIMESTAMPS                                                              */
    /* ---------------------------------------------------------------------- */
    createdAt?: string
    updatedAt?: string
}
