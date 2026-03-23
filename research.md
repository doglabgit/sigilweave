# SigilWeave Research Notes

## Research Phase Status: ACTIVE

### Goal
Validate that we can embed sigils into audio using amplitude modulation before building the full Electron app.

### Core Questions to Answer

1. **Sigil Generation**: Can we reverse-engineer Sigilscribe's letter-to-line mapping?
2. **Audio Modulation**: Does amplitude modulation make the sigil shape visible in the waveform?
3. **Performance**: Can we process audio in real-time without lag?
4. **Quality**: Is the audio still listenable after modulation?

### Week 1 Tasks (Research Phase)

#### Task 1: Sigil Generation Research
- [ ] Analyze Sigilscribe outputs (need reference images)
- [ ] Determine letter-to-line mapping algorithm
- [ ] Implement `generateSigil(phrase)` function
- [ ] Test with phrases: "MONEY", "I WILL GET A PROMOTION", "LOVE SURROUNDS ME"

#### Task 2: Audio Modulation Prototype
- [ ] Create amplitude modulation prototype
- [ ] Test with synthetic audio (sine wave)
- [ ] Test with actual music files
- [ ] Verify sigil visibility in waveform
- [ ] Experiment with modulation strength (k=0.1, 0.3, 0.7)

#### Task 3: Performance Testing
- [ ] Test with 5-minute audio file
- [ ] Measure processing time and memory usage
- [ ] Test real-time performance (60fps visualization)
- [ ] Identify bottlenecks

#### Task 4: Cross-Platform Validation
- [ ] Test basic Electron audio loading on Windows/Mac/Linux
- [ ] Verify WAV/MP3 decoding works consistently
- [ ] Check for codec inconsistencies

### Current Status

**Sigil Generation**: Working placeholder implementation (needs refinement based on real Sigilscribe outputs)
**Audio Modulation**: Prototype working with synthetic audio, needs testing with real music
**Performance**: Not yet tested
**Cross-Platform**: Not yet tested

### Next Steps

1. Compare placeholder sigil outputs to actual Sigilscribe images
2. Refine letter-to-line mapping
3. Test modulation with actual music files
4. Build visualization tools to verify sigil visibility
5. Benchmark performance

### Technical Notes

- **Amplitude Modulation**: We're using a simple rasterization approach — map 2D sigil to 1D time series by sweeping across x-axis
- **Modulation Strength**: k parameter controls how much the sigil affects amplitude (0.5 = 50% boost at maximum intensity)
- **Normalization**: We normalize output to prevent clipping
- **Visualization**: We're using WaveSurfer.js for waveform display, with custom overlay for sigil envelope

### Files

- `src/research/sigil-generator.js` — Sigil generation research
- `src/research/audio-modulation.js` — Audio modulation prototype
- `src/research/visualize-envelope.js` — Visualization tools (needs canvas dependency)
- `research-output.wav` — Test output from modulation prototype

### Success Criteria

**Research Phase Complete when:**
- Sigil generation matches Sigilscribe outputs (within visual tolerance)
- Amplitude modulation makes sigil shape visible in waveform
- Performance benchmarks are acceptable (<30% CPU for real-time)
- Cross-platform audio loading works consistently

**If any research task fails:** Re-scope the project (e.g., use different sigil generation, drop real-time requirements, target single platform)

### Known Issues

- **Sigilscribe Algorithm**: Unknown — need reference data
- **MP3 Quality**: Lossy compression may destroy fine sigil details
- **Real-time Performance**: Large audio files may be slow to process
- **Visualization**: Need to verify sigil is actually visible, not just audible artifact