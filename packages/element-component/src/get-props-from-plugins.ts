import { ComponentType, MutableRefObject } from 'react';
import { Plugin, PropsFromPluginTuple } from './plugin/plugin';

type RefCallback<T> = (instance: T | null) => void;
type Ref<T> = RefCallback<T> | MutableRefObject<T | null> | null;

export type WrapperEntry<
  TProps extends Record<string, unknown> = Record<string, unknown>,
> = {
  Component: ComponentType<TProps>;
  props: TProps;
};

export interface PluginsResult<
  TProps extends Record<string, unknown> = Record<string, unknown>,
> {
  props: TProps;
  refs: Ref<HTMLElement>[];
  wrappers: WrapperEntry[];
}

export function getPropsFromPlugins<TProps extends Record<string, unknown>>(
  initialProps: TProps,
): PluginsResult<TProps>;

export function getPropsFromPlugins<PluginTuple extends readonly Plugin<any>[]>(
  initialProps: PropsFromPluginTuple<PluginTuple>,
  ...plugins: PluginTuple
): PluginsResult;

export function getPropsFromPlugins(
  initialProps: Record<string, unknown>,
  ...plugins: Plugin<Record<string, unknown>, Record<string, unknown>>[]
): PluginsResult {
  let currentProps = initialProps;
  // The first plugin sees the props as given, keys set to undefined included; what it hands on has none.
  let holdsNoUndefinedValues = false;
  const collectedRefs: Ref<HTMLElement>[] = [];
  const collectedWrappers: WrapperEntry[] = [];

  for (const plugin of plugins) {
    const output = plugin(currentProps) as Record<string, unknown>;

    const ref = output.ref as Ref<HTMLElement> | undefined;
    if (ref !== undefined) {
      if (ref !== null) {
        collectedRefs.push(ref);
      }
      output.ref = undefined;
    }

    const wrapper = output.$wrapper as WrapperEntry | undefined;
    if (wrapper !== undefined) {
      collectedWrappers.push(wrapper);
      output.$wrapper = undefined;
    }

    if (!onlyRemovesAbsentProps(output, currentProps)) {
      currentProps = mergedOver(currentProps, output);
    } else if (!holdsNoUndefinedValues) {
      currentProps = withoutUndefinedValues(currentProps);
    }

    holdsNoUndefinedValues = true;
  }

  return {
    props: currentProps,
    refs: collectedRefs,
    wrappers: collectedWrappers,
  };
}

// Most plugins find none of their props on an element, and only say so: `{ $flex: undefined }`.
// The props stay as they are then, without being copied once per plugin of every element rendered.
const onlyRemovesAbsentProps = (
  output: Record<string, unknown>,
  props: Record<string, unknown>,
) => {
  for (const key in output) {
    if (output[key] !== undefined || key in props) {
      return false;
    }
  }

  return true;
};

// The keys of the output come first, then the props it leaves alone, and a key set to undefined goes.
const mergedOver = (
  props: Record<string, unknown>,
  output: Record<string, unknown>,
) => {
  const merged: Record<string, unknown> = {};

  for (const key in output) {
    if (output[key] !== undefined) {
      merged[key] = output[key];
    }
  }

  for (const key in props) {
    if (!(key in output) && props[key] !== undefined) {
      merged[key] = props[key];
    }
  }

  return merged;
};

const withoutUndefinedValues = (props: Record<string, unknown>) => {
  for (const key in props) {
    if (props[key] === undefined) {
      return mergedOver({}, props);
    }
  }

  return props;
};
