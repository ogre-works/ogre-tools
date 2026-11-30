import withInjectables, {
  DiContextProvider,
} from './src/withInjectables/withInjectables';

export { withInjectables, DiContextProvider };

export { getInjectableComponent } from './src/getInjectableComponent/getInjectableComponent';
export { getInjectableComponent2 } from './src/getInjectableComponent/getInjectableComponent2';
export { getInjectionTokenComponent } from './src/getInjectionTokenComponent/getInjectionTokenComponent';
export { getInjectionTokenComponent2 } from './src/getInjectionTokenComponent/getInjectionTokenComponent2';
export { useInject, useInjectDeferred } from './src/useInject/useInject';
export { useInject2 } from './src/useInject/useInject2';
export { useDi } from './src/useDi/useDi';
export {
  isInstantiableComponent,
  getComponentAndConsumptions,
  getComponentForRegistration,
} from './src/instantiableComponent/instantiableComponent';
