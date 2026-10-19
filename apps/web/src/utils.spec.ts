import {describe,it,expect} from 'vitest';
import {formatMoney,formatOrderStatus} from './utils';
describe('display formatting',()=>{
 it('renders enum statuses as readable labels',()=>expect(formatOrderStatus('FAILED_DELIVERY')).toBe('Failed Delivery'));
 it('formats rupee amounts with Indian grouping',()=>expect(formatMoney('12500')).toContain('12,500'));
});
