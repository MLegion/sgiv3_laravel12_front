export default [
    {
        path: 'my-schedule',
        name: 'schedules.my-schedule',
        component: () => import('@/modules/schedules/pages/MyHorarioPage.vue'),
        meta: { title: 'Mi Horario' },
    },
    {
        path: 'schedules/academic',
        name: 'schedules.academic',
        component: () => import('@/modules/schedules/pages/AcademicSchedulePage.vue'),
        meta: { title: 'Horarios Académicos' },
    },
    {
        path: 'schedules/group-preferred-places',
        name: 'schedules.group-preferred-places',
        component: () => import('@/modules/schedules/pages/GroupPreferredPlacesPage.vue'),
        meta: { title: 'Aulas Preferidas por Grupo' },
    },
    {
        path: 'schedules/view',
        name: 'schedules.view',
        component: () => import('@/modules/schedules/pages/ScheduleViewPage.vue'),
        meta: { title: 'Ver Horarios' },
    },
]
