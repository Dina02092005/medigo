import { transitions } from './app.controller';
describe('order transition rules',()=>{
 it('allows only the estimate approval path to preparation',()=>{expect(transitions.ESTIMATED).toContain('APPROVED');expect(transitions.ESTIMATED).not.toContain('PREPARING');expect(transitions.APPROVED).toContain('PREPARING')});
 it('makes terminal order states non-transitionable',()=>{expect(transitions.DELIVERED).toHaveLength(0);expect(transitions.CANCELLED).toHaveLength(0);expect(transitions.UNAVAILABLE).toHaveLength(0)});
 it('routes a ready order through active delivery',()=>{expect(transitions.READY).toEqual(expect.arrayContaining(['IN_DELIVERY','CANCELLED']))});
});
