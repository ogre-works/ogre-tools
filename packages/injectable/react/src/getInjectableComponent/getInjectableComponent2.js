import React, { forwardRef, Suspense } from 'react';

import { getInjectable2 } from '@ogre-tools/injectable';
import { useInject } from '../useInject/useInject';
import { diOfInjectableComponentContext } from './diOfInjectableComponentContext';

const { Provider: DiOfInjectableComponentProvider } =
  diOfInjectableComponentContext;

export const getInjectableComponent2 = ({
  Component,
  PlaceholderComponent,
  id,
  causesSideEffects,
  tags,
  injectionToken,
  consumptions,
}) => {
  const componentForInjectable = getComponentAsInjectableAndAbleToSuspend(
    Component,
    PlaceholderComponent,
    id,
    causesSideEffects,
    tags,
    injectionToken,
    consumptions,
  );

  const ComponentForReact = forwardRef((props, ref) => {
    const InjectedComponent = useInject(InjectableComponent);

    return <InjectedComponent {...props} ref={ref} />;
  });

  const InjectableComponent = Object.assign(
    ComponentForReact,
    componentForInjectable,
    { displayName: `InjectableComponent(${id})` },
  );

  return InjectableComponent;
};

const getComponentAsInjectableAndAbleToSuspend = (
  Component,
  PlaceholderComponent,
  id,
  causesSideEffects,
  tags,
  injectionToken,
  consumptions,
) => {
  const getComponent = () =>
    forwardRef((props, ref) =>
      PlaceholderComponent ? (
        <Suspense fallback={<PlaceholderComponent {...props} />}>
          <Component {...props} ref={ref} />
        </Suspense>
      ) : (
        <Component {...props} ref={ref} />
      ),
    );

  // Decided once, here, so that a component declaring no token bound to scope
  // renders exactly as it did before there were any.
  if (!consumesTokenBoundToScope(consumptions)) {
    return getInjectable2({
      id,
      injectionToken,
      causesSideEffects,
      tags,
      ...(consumptions === undefined ? {} : { consumptions }),

      instantiate: () => getComponent,
    });
  }

  return getInjectable2({
    id,
    injectionToken,
    causesSideEffects,
    tags,
    consumptions,

    // The component's own `di` is what a hook under it injects a token bound
    // to scope through: as this component, from where it is registered.
    instantiate: di => () => {
      const diForHooks = { injectFactory: di.inject };

      return forwardRef((props, ref) => (
        <DiOfInjectableComponentProvider value={diForHooks}>
          {PlaceholderComponent ? (
            <Suspense fallback={<PlaceholderComponent {...props} />}>
              <Component {...props} ref={ref} />
            </Suspense>
          ) : (
            <Component {...props} ref={ref} />
          )}
        </DiOfInjectableComponentProvider>
      ));
    },
  });
};

const consumesTokenBoundToScope = consumptions =>
  consumptions !== undefined &&
  consumptions.some(consumption => consumption.boundToScope === true);
