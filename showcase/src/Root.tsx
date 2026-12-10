import { Composition, Freeze, Sequence } from "remotion";
import { Action } from "./Action";
import { Closing } from "./Closing";
import { ConnectedWorkspace } from "./ConnectedWorkspace";
import { Customization } from "./Customization";
import { Intelligence } from "./Intelligence";
import { LaunchAudio, type LaunchAudioProps } from "./LaunchAudio";
import { Opening } from "./Opening";
import { BrandPreview } from "./Scenes";
import {
  brandPreview,
  launchDurationInFrames,
  timeline,
  toFrames,
  video,
} from "./video";

export function ProductLaunch(audio: LaunchAudioProps) {
  const [problem, introduction, ...remaining] = timeline;
  const intelligence = remaining.find(({ id }) => id === "conversations");
  const action = remaining.find(({ id }) => id === "booking");
  const workspace = remaining.find(({ id }) => id === "workspace");
  const openingTiming = {
    problemFrames: problem.durationInFrames,
    introductionFrames: introduction.durationInFrames,
  };
  const actionHandoff = action && (
    <Freeze frame={action.durationInFrames - 1}>
      <Action durationInFrames={action.durationInFrames} />
    </Freeze>
  );
  const workspaceHandoff = workspace && (
    <Freeze frame={workspace.durationInFrames - 1}>
      <ConnectedWorkspace
        durationInFrames={workspace.durationInFrames}
        previousScene={null}
      />
    </Freeze>
  );
  return (
    <>
      <LaunchAudio {...audio} />
      <Sequence
        name="Opening and introduction"
        from={problem.from}
        durationInFrames={
          problem.durationInFrames + introduction.durationInFrames
        }
        layout="none"
      >
        <Opening {...openingTiming} />
      </Sequence>
      {remaining.map(({ id, title, from, durationInFrames }) => (
        <Sequence
          key={id}
          name={title}
          from={from}
          durationInFrames={durationInFrames}
        >
          {id === "conversations" ? (
            <Intelligence
              {...openingTiming}
              durationInFrames={durationInFrames}
            />
          ) : id === "booking" ? (
            <Action
              durationInFrames={durationInFrames}
              previousScene={
                intelligence && (
                  <Freeze frame={intelligence.durationInFrames - 1}>
                    <Intelligence
                      {...openingTiming}
                      durationInFrames={intelligence.durationInFrames}
                    />
                  </Freeze>
                )
              }
            />
          ) : id === "workspace" ? (
            <ConnectedWorkspace
              durationInFrames={durationInFrames}
              previousScene={actionHandoff}
            />
          ) : id === "customization" ? (
            <Customization
              durationInFrames={durationInFrames}
              previousScene={workspaceHandoff}
            />
          ) : (
            <Closing from={from} />
          )}
        </Sequence>
      ))}
    </>
  );
}

export function Root() {
  const { id, ...format } = video;
  return (
    <>
      <Composition
        {...format}
        id={id}
        component={ProductLaunch}
        durationInFrames={launchDurationInFrames}
        defaultProps={{ musicEnabled: true, narrationEnabled: true }}
      />
      <Composition
        {...format}
        id={brandPreview.id}
        component={BrandPreview}
        durationInFrames={toFrames(brandPreview.seconds)}
      />
    </>
  );
}
