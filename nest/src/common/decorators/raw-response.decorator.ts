import { SetMetadata } from '@nestjs/common';

// الـ ResponseInterceptor بيلف كل جواب بـ { success, data }. هالـ decorator بيقلّه "اتركه متل ما هو"
// منستعمله لـ /health: أدوات المراقبة (Docker، load balancer) بتتوقع شكل بسيط
export const RAW_RESPONSE = 'rawResponse';
export const RawResponse = () => SetMetadata(RAW_RESPONSE, true);
