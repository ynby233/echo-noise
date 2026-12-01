export default defineAppConfig({
  ui: {
    colors: {
      primary: 'brand',
      neutral: 'slate',
    },
    input: {
      slots: { root: 'w-full' },
    },
    textarea: {
      slots: { root: 'w-full' },
    },
    select: {
      slots: { base: 'w-full' },
    },
    toaster: {
      slots: {
        viewport: 'z-[10080]',
      },
    },
  },
})
