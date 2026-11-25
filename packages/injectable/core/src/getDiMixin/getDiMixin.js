export const diMixinSymbol = 'di-mixin';

// More members for the `di` an injectable2 is instantiated with: ways to
// inject, typically, that the core does not have, such as reactive ones.
//
// Each member is a function of the `di` it is reached through, called when
// the member is read, and what it returns is what reading the member gives.
// So a member acts as the party whose `di` it is: what it injects is injected
// as that party, with the tokens that party declared as its consumptions.
//
// A mixin does nothing until a container registers it, with
// `di.registerMixin(someMixin)`.
export const getDiMixin = ({ id, members }) => {
  if (!id) {
    throw new Error('Tried to create a mixin without ID.');
  }

  const namesOfMembers = Object.keys(members ?? {});

  if (namesOfMembers.length === 0) {
    throw new Error(`Tried to create mixin "${id}", but it has no members.`);
  }

  for (const name of namesOfMembers) {
    if (typeof members[name] !== 'function') {
      throw new Error(
        `Tried to create mixin "${id}", but its member "${name}" is not a function of the di.`,
      );
    }
  }

  return { id, members: { ...members }, aliasType: diMixinSymbol };
};
