import "../UI/MapFeature.css";
import { createElement, useEffect, useRef } from "react";
import { loadModules } from "esri-loader";

function waitForViewToStabilize(view, reactiveUtils) {
    return new Promise(resolve => {
        if (!view.updating) {
            resolve();
        } else {
            const handle = reactiveUtils.watch(
                () => view.updating,
                isUpdating => {
                    if (!isUpdating) {
                        handle.remove();
                        resolve();
                    }
                }
            );
        }
    });
}
let view;

export function MapFeature({ baseMapURL, featureJson, siteSnapshotData }) {
    const mapRef = useRef(null);

    useEffect(() => {
        if (!mapRef.current || !featureJson) return;

        loadModules(
            [
                "esri/Map",
                "esri/views/MapView",
                "esri/layers/VectorTileLayer",
                "esri/layers/FeatureLayer",
                "esri/Graphic",
                "esri/layers/support/Field",
                "esri/core/reactiveUtils"
            ],
            { url: "https://js.arcgis.com/4.33/" }
        ).then(([Map, MapView, VectorTileLayer, FeatureLayer, Graphic, Field, reactiveUtils]) => {
            const vectorTileLayer = new VectorTileLayer({
                url: baseMapURL
            });

            const map = new Map({
                basemap: {
                    baseLayers: [vectorTileLayer]
                }
            });

            view = new MapView({
                container: mapRef.current,
                map,
                center: [45, 25],
                zoom: 5,
                environment: { preserveDrawingBuffer: true }
            });

            try {
                const featureCollection = JSON.parse(featureJson);
                if (!featureCollection?.featureCollection?.layers?.length) {
                    throw new Error("FeatureCollection missing layers.");
                }

                const layers = featureCollection.featureCollection.layers.map((layerData, index) => {
                    const graphics = layerData.featureSet.features.map(f => Graphic.fromJSON(f));
                    const fields = layerData.layerDefinition.fields.map(f => Field.fromJSON(f));
                    const geometryType = layerData.layerDefinition.geometryType;

                    let symbol;
                    if (geometryType === "esriGeometryPoint") {
                        symbol = {
                            type: "simple-marker",
                            color: [7, 127, 113, 1],
                            size: 8
                            // outline: {
                            //     color: [168, 72, 61, 1],
                            //     width: 1
                            // }
                        };
                    } else if (geometryType === "esriGeometryPolyline") {
                        symbol = {
                            type: "simple-line",
                            color: [168, 72, 61, 1],
                            width: 4
                        };
                    } else if (geometryType === "esriGeometryPolygon") {
                        symbol = {
                            type: "simple-fill",
                            color: [168, 72, 61, 1]
                            // outline: {
                            //     color: [168, 72, 61, 0.1],
                            //     width: 1
                            // }
                        };
                    }

                    return new FeatureLayer({
                        objectIdField: layerData.layerDefinition.objectIdField || "OBJECTID",
                        source: graphics,
                        fields,
                        popupTemplate: { title: `Layer ${index + 1}`, content: "{*}" },
                        renderer: {
                            type: "simple",
                            symbol
                        }
                    });
                });

                map.addMany(layers);

                view.when(() => {
                    const allGraphics = layers.flatMap(layer => layer.source?.items ?? []);
                    if (allGraphics.length > 0) {
                        view.goTo(allGraphics)
                            .then(() => waitForViewToStabilize(view, reactiveUtils))
                            .then(() => view.takeScreenshot({ format: "png" }))
                            .then(screenshot => {
                                siteSnapshotData.setValue(screenshot.dataUrl);
                            })
                            .catch(err => console.warn("Zoom/snapshot failed", err));
                    }
                });
            } catch (err) {
                console.error("Failed to parse FeatureCollection:", err);
            }
        });
        // return () => {
        if (view) view.destroy();
        // };
    }, [featureJson]);

    return <div ref={mapRef} className="map-container" />;
}
