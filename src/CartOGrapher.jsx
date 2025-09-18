import { MapFeature } from "./components/MapFeature";
import { createElement } from "react";

export default function CartOGrapher({ baseMapURL, featureJson, siteSnapshotData }) {
    const isReady =
        baseMapURL?.status === "available" &&
        featureJson?.status === "available" &&
        siteSnapshotData?.status === "available";

    if (!isReady) {
        return null;
    }

    return (
        <MapFeature baseMapURL={baseMapURL.value} featureJson={featureJson.value} siteSnapshotData={siteSnapshotData} />
    );
}
