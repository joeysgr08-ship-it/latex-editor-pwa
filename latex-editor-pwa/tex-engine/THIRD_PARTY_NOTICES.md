# Third-party notices

The bundled TeX engine is `glyphtex-engine` 0.1.7, distributed under the MIT License; see `LICENSE`. It contains Tectonic compiled to WebAssembly, a TeX resource bundle, and package packs. The TeX resource bundle and packs contain third-party TeX files with their own notices and licenses. See the upstream engine project and individual source package files for those terms.

Upstream: https://github.com/kanakkholwal/glyphtex/tree/main/packages/tex-engine

The application uses the engine locally in a Web Worker. It does not send source files to a compiler service.
