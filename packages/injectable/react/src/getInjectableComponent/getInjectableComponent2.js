import React, { forwardRef, Suspense } from 'react';

import { getInjectable2 } from '@ogre-tools/injectable';
import { useInject } from '../useInject/useInject';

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
};
