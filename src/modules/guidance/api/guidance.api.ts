import { apiUrl } from '@/shared/api/config'
import type { ApiModule } from '@/shared/api/types'

const guidanceApi: ApiModule = {
    name: 'GUIDANCE_API',
    api: {
        list: apiUrl('/guidance'),
    },
}

export default guidanceApi
