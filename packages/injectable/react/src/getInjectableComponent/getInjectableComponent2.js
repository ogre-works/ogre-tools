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

  // Decided once, here, so that a component declaring no consumptions renders
  // exactly as it did before they were taken.
  if (consumptions === undefined) {
    return getInjectable2({
      id,
      injectionToken,
      causesSideEffects,
      tags,

      instantiate: () => getComponent,
    });
  }

  // A component that declares consumptions is given its own `di` as a prop:
  // what it injects through it, it injects as itself, from where it is
  // registered, wherever it is rendered.
  if (!consumesTokenBoundToScope(consumptions)) {
    return getInjectable2({
      id,
      injectionToken,
      causesSideEffects,
      tags,
      consumptions,

      instantiate: di => () =>
        forwardRef((props, ref) =>
          PlaceholderComponent ? (
            <Suspense fallback={<PlaceholderComponent {...props} />}>
              <Component {...props} di={di} ref={ref} />
            </Suspense>
          ) : (
            <Component {...props} di={di} ref={ref} />
          ),
        ),
    });
  }

  return getInjectable2({
    id,
    injectionToken,
    causesSideEffects,
    tags,
    consumptions,

    // Declaring a token bound to scope also provides the `di` to the hooks
    // under the component: `useInject2` of such a token, in whatever is
    // rendered under it, injects as this component.
    instantiate: di => () => {
      const diForHooks = { injectFactory: di.inject };

      return forwardRef((props, ref) => (
        <DiOfInjectableComponentProvider value={diForHooks}>
          {PlaceholderComponent ? (
            <Suspense fallback={<PlaceholderComponent {...props} />}>
              <Component {...props} di={di} ref={ref} />
            </Suspense>
          ) : (
            <Component {...props} di={di} ref={ref} />
          )}
        </DiOfInjectableComponentProvider>
      ));
    },
  });
};

const consumesTokenBoundToScope = consumptions =>
  consumptions.some(consumption => consumption.boundToScope === true);
