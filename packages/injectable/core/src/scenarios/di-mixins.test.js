import createContainer from '../dependency-injection-container/createContainer';
import getInjectable from '../getInjectable/getInjectable';
import getInjectable2 from '../getInjectable2/getInjectable2';
import { getInjectionToken2 } from '../getInjectionToken2/getInjectionToken2';
import { getDiMixin } from '../getDiMixin/getDiMixin';

describe('di-mixins', () => {
  let di;

  beforeEach(() => {
    di = createContainer('some-container');
  });

  describe('given a mixin with a member that injects, and the mixin is registered', () => {
    let someMixin;
    let memberMock;

    beforeEach(() => {
      memberMock = jest.fn(di => alias => `injected: ${di.inject(alias)()}`);

      someMixin = getDiMixin({
        id: 'some-mixin',
        members: { someInject: memberMock },
      });

      di.registerMixin(someMixin);
    });

    it('when an injectable2 uses the member of its di, it does what the member does', () => {
      const someDependency = getInjectable2({
        id: 'some-dependency',
        instantiate: () => () => 'some-instance',
      });

      const someInjectable = getInjectable2({
        id: 'some-injectable',
        instantiate: di => () => di.someInject(someDependency),
      });

      di.register(someDependency, someInjectable);

      expect(di.inject(someInjectable)).toBe('injected: some-instance');
    });

    it('when an injectable2 uses the member, the member is given the di of that injectable', () => {
      let diOfInjectable;

      const someInjectable = getInjectable2({
        id: 'some-injectable',

        instantiate: di => {
          diOfInjectable = di;

          di.someInject;

          return () => 'irrelevant';
        },
      });

      di.register(someInjectable);

      di.inject(someInjectable);

      expect(memberMock).toHaveBeenCalledWith(diOfInjectable);
    });

    it('when an injectable2 does not use the member, the member is not called', () => {
      const someInjectable = getInjectable2({
        id: 'some-injectable',
        instantiate: () => () => 'irrelevant',
      });

      di.register(someInjectable);

      di.inject(someInjectable);

      expect(memberMock).not.toHaveBeenCalled();
    });

    it('when the member is taken off the di and used later, it still works', () => {
      const someDependency = getInjectable2({
        id: 'some-dependency',
        instantiate: () => () => 'some-instance',
      });

      const someInjectable = getInjectable2({
        id: 'some-injectable',

        instantiate: di => {
          const { someInject } = di;

          return () => someInject(someDependency);
        },
      });

      di.register(someDependency, someInjectable);

      expect(di.inject(someInjectable)).toBe('injected: some-instance');
    });

    it('given a token the injectable2 did not declare as a consumption, when the member injects it, throws as for any inject of that injectable', () => {
      const someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'one',
      })();

      const someImplementation = getInjectable2({
        id: 'some-implementation',
        injectionToken: someToken,
        instantiate: () => () => 'some-instance',
      });

      const someInjectable = getInjectable2({
        id: 'some-injectable',
        instantiate: di => () => di.someInject(someToken),
      });

      di.register(someImplementation, someInjectable);

      expect(() => {
        di.inject(someInjectable);
      }).toThrow(
        'Tried to inject "some-token" from "some-injectable", but it is not a declared consumption.',
      );
    });

    it('given a token bound to scope, when the member injects it, injects what is there for the injectable whose di it is', () => {
      const someToken = getInjectionToken2({
        id: 'some-token',
        cardinality: 'one',
        boundToScope: true,
      })();

      const getScope = name =>
        getInjectable2({
          id: `some-scope-${name}`,

          instantiate: di => {
            const someConsumer = getInjectable2({
              id: 'some-consumer',
              consumptions: [someToken],
              instantiate: di => () => di.someInject(someToken),
            });

            di.register(
              getInjectable2({
                id: 'some-implementation',
                injectionToken: someToken,
                instantiate: () => () => `instance-of-${name}`,
              }),

              someConsumer,
            );

            return () => di.inject(someConsumer)();
          },
        });

      const someScope1 = getScope('1');
      const someScope2 = getScope('2');

      di.register(someScope1, someScope2);

      expect([di.inject(someScope1), di.inject(someScope2)]).toEqual([
        'injected: instance-of-1',
        'injected: instance-of-2',
      ]);
    });

    it('when an override of an injectable2 uses the member of its di, it does what the member does', () => {
      const someDependency = getInjectable2({
        id: 'some-dependency',
        instantiate: () => () => 'some-instance',
      });

      const someInjectable = getInjectable2({
        id: 'some-injectable',
        instantiate: () => () => 'irrelevant',
      });

      di.register(someDependency, someInjectable);

      di.override2(someInjectable, di => () => di.someInject(someDependency));

      expect(di.inject(someInjectable)).toBe('injected: some-instance');
    });

    it('when the member is used from the container itself, it does what the member does', () => {
      const someDependency = getInjectable2({
        id: 'some-dependency',
        instantiate: () => () => 'some-instance',
      });

      di.register(someDependency);

      expect(di.someInject(someDependency)).toBe('injected: some-instance');
    });

    it('an injectable of the older kind does not have the member in its di', () => {
      const someInjectable = getInjectable({
        id: 'some-injectable',
        instantiate: di => di.someInject,
      });

      di.register(someInjectable);

      // A singleton is not given its instance again when that is undefined.
      expect(di.inject(someInjectable)).toBeUndefined();
    });

    it('another container does not have the member, in its own di nor in the di of an injectable2', () => {
      const someOtherDi = createContainer('some-other-container');

      const someInjectable = getInjectable2({
        id: 'some-injectable',
        instantiate: di => () => di.someInject,
      });

      someOtherDi.register(someInjectable);

      expect([
        someOtherDi.someInject,
        someOtherDi.inject(someInjectable),
      ]).toEqual([undefined, undefined]);
    });

    it('the members a di has of its own are as before, with the member of the mixin not among them', () => {
      let namesOfMembers;

      const someInjectable = getInjectable2({
        id: 'some-injectable',

        instantiate: di => {
          namesOfMembers = Object.keys(di);

          return () => 'irrelevant';
        },
      });

      di.register(someInjectable);

      di.inject(someInjectable);

      expect(namesOfMembers).toEqual([
        'register',
        'deregister',
        'sourceNamespace',
        'hasRegistrations',
        'getNumberOfRegistrations',
        'getNumberOfInstances',
        'purge',
        'registeredInLocalScope',
        'registeredInLocalScopeSubtree',
        'id',
        'inject',
        'injectMany',
        'injectMaybe',
        'injectWithMeta',
        'injectManyWithMeta',
        'injectMaybeWithMeta',
      ]);
    });

    it('when the same mixin is registered again, does nothing', () => {
      di.registerMixin(someMixin);

      const someDependency = getInjectable2({
        id: 'some-dependency',
        instantiate: () => () => 'some-instance',
      });

      di.register(someDependency);

      expect(di.someInject(someDependency)).toBe('injected: some-instance');
    });

    it('given everything but overrides is purged, when the same mixin is registered again, the member is still there', () => {
      di.purgeAllButOverrides();

      di.registerMixin(someMixin);

      const someDependency = getInjectable2({
        id: 'some-dependency',
        instantiate: () => () => 'some-instance',
      });

      const someInjectable = getInjectable2({
        id: 'some-injectable',
        instantiate: di => () => di.someInject(someDependency),
      });

      di.register(someDependency, someInjectable);

      expect(di.inject(someInjectable)).toBe('injected: some-instance');
    });

    it('when another mixin of the same id is registered, throws', () => {
      const someOtherMixin = getDiMixin({
        id: 'some-mixin',
        members: { someInject: () => () => {} },
      });

      expect(() => {
        di.registerMixin(someOtherMixin);
      }).toThrow(
        'Tried to register mixin "some-mixin" in container "some-container", but another mixin of that ID is already registered.',
      );
    });

    it('when another mixin with a member of the same name is registered, throws', () => {
      const someOtherMixin = getDiMixin({
        id: 'some-other-mixin',
        members: { someInject: () => () => {} },
      });

      expect(() => {
        di.registerMixin(someOtherMixin);
      }).toThrow(
        'Tried to register mixin "some-other-mixin" in container "some-container", but its member "someInject" is already a member of mixin "some-mixin".',
      );
    });

    it('when another mixin with a member of another name is registered, both members are there', () => {
      di.registerMixin(
        getDiMixin({
          id: 'some-other-mixin',
          members: { someOtherMember: di => () => `id: ${di.id}` },
        }),
      );

      const someDependency = getInjectable2({
        id: 'some-dependency',
        instantiate: () => () => 'some-instance',
      });

      const someInjectable = getInjectable2({
        id: 'some-injectable',

        instantiate: di => () =>
          [di.someInject(someDependency), di.someOtherMember()],
      });

      di.register(someDependency, someInjectable);

      expect(di.inject(someInjectable)).toEqual([
        'injected: some-instance',
        'id: some-injectable',
      ]);
    });
  });

  it('given an injectable2 is instantiated, and its di is held, when a mixin is registered after, the held di has the member', () => {
    let diOfInjectable;

    const someInjectable = getInjectable2({
      id: 'some-injectable',

      instantiate: di => {
        diOfInjectable = di;

        return () => 'irrelevant';
      },
    });

    di.register(someInjectable);

    di.inject(someInjectable);

    di.registerMixin(
      getDiMixin({
        id: 'some-mixin',
        members: { someMember: di => () => `id: ${di.id}` },
      }),
    );

    expect(diOfInjectable.someMember()).toBe('id: some-injectable');
  });

  it('given a mixin is registered, the identity of an injectable2 is still readable from its di, and can be taken off it', () => {
    di.registerMixin(
      getDiMixin({
        id: 'some-mixin',
        members: { someMember: () => () => {} },
      }),
    );

    const someInjectable = getInjectable2({
      id: 'some-injectable',

      instantiate: di => {
        const { id, scopeIds, scopedId } = di;

        return () => ({ id, scopeIds, scopedId });
      },
    });

    const someScope = getInjectable2({
      id: 'some-scope',

      instantiate: di => {
        di.register(someInjectable);

        return () => di.inject(someInjectable)();
      },
    });

    di.register(someScope);

    expect(di.inject(someScope)).toEqual({
      id: 'some-injectable',
      scopeIds: ['some-scope'],
      scopedId: ['some-scope', 'some-injectable'],
    });
  });

  it('given a member read from the container itself, the member is given a di spelled as the di of an injectable2 is', () => {
    let diOfMember;

    di.registerMixin(
      getDiMixin({
        id: 'some-mixin',

        members: {
          someMember: di => {
            diOfMember = di;

            return () => {};
          },
        },
      }),
    );

    const someToken = getInjectionToken2({
      id: 'some-token',
      cardinality: 'zero-or-many',
    })();

    di.register(
      getInjectable2({
        id: 'some-implementation',
        injectionToken: someToken,
        instantiate: () => () => 'some-instance',
      }),
    );

    di.someMember;

    expect({
      id: diOfMember.id,
      scopeIds: diOfMember.scopeIds,
      scopedId: diOfMember.scopedId,
      instances: diOfMember.injectMany(someToken)(),
    }).toEqual({
      id: 'some-container',
      scopeIds: [],
      scopedId: [],
      instances: ['some-instance'],
    });
  });

  [
    'inject',
    'injectMany',
    'register',
    'id',
    'scopeIds',
    'scopedId',
    'validate',
    'toString',
  ].forEach(name => {
    it(`given a mixin with a member named "${name}", as a member of the di already is, when registered, throws`, () => {
      const someMixin = getDiMixin({
        id: 'some-mixin',
        members: { [name]: () => () => {} },
      });

      expect(() => {
        di.registerMixin(someMixin);
      }).toThrow(
        `Tried to register mixin "some-mixin" in container "some-container", but its member "${name}" is already a member of the di.`,
      );
    });
  });

  it('given a mixin with two members, one of them named as a member of the di already is, when registered and refused, the other member is not there either', () => {
    const someMixin = getDiMixin({
      id: 'some-mixin',
      members: { someMember: () => () => {}, inject: () => () => {} },
    });

    try {
      di.registerMixin(someMixin);
    } catch {}

    expect('someMember' in di).toBe(false);
  });

  it('when something that is not a mixin is registered as one, throws', () => {
    expect(() => {
      di.registerMixin({ id: 'some-mixin', members: {} });
    }).toThrow(
      'Tried to register a mixin in container "some-container", but what was given is not a mixin. Create one with "getDiMixin".',
    );
  });

  it('the di of an injectable2 cannot register a mixin', () => {
    const someInjectable = getInjectable2({
      id: 'some-injectable',
      instantiate: di => () => di.registerMixin,
    });

    di.register(someInjectable);

    expect(di.inject(someInjectable)).toBeUndefined();
  });

  it('when a mixin is created without an id, throws', () => {
    expect(() => {
      getDiMixin({ members: { someMember: () => () => {} } });
    }).toThrow('Tried to create a mixin without ID.');
  });

  it('when a mixin is created without members, throws', () => {
    expect(() => {
      getDiMixin({ id: 'some-mixin', members: {} });
    }).toThrow('Tried to create mixin "some-mixin", but it has no members.');
  });

  it('when a mixin is created with a member that is not a function, throws', () => {
    expect(() => {
      getDiMixin({ id: 'some-mixin', members: { someMember: 'some-value' } });
    }).toThrow(
      'Tried to create mixin "some-mixin", but its member "someMember" is not a function of the di.',
    );
  });
});
