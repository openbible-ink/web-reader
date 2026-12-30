# Reader performance budget

The production build is checked by `npm run performance:check`. It measures
the gzip size of JavaScript assets to estimate transfer size.

| Area                                       | Gzip budget | What it covers                                                                     |
| ------------------------------------------ | ----------: | ---------------------------------------------------------------------------------- |
| Application shell                          |       60 kB | Application entry chunk                                                            |
| Reader UI                                  |       40 kB | Reader route entry chunk                                                           |
| Initial reader JavaScript beyond app shell |       52 kB | Reader entry and its eager dependencies, excluding those already used by the shell |
| OEB parser fallback                        |       20 kB | Lazy OEB entry and its dependencies                                                |

The reader entry budget was recalibrated after splitting the optional panels and
comparison view. The initial reader budget also tracks shared dependencies so
moving code between eager chunks cannot bypass the size check.

The standard reader uses precompiled chapter payloads. It loads raw USFM and the
OEB parser only when an OEB preference differs from the precompiled default.
The notes pages load the appropriate parser when a user selects a book for a new
note or opens the attached passage of a note that needs Scripture text.
