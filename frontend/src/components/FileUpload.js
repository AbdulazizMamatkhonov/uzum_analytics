import React, { useState, useRef } from "react";
import "./FileUpload.css";

const FileUpload = () => {
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadStatus, setUploadStatus] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef(null);

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile && droppedFile.type === "application/json") {
      setFile(droppedFile);
    } else {
      setUploadStatus({ type: "error", message: "Please upload a JSON file" });
    }
  };

  const handleFileSelect = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile && selectedFile.type === "application/json") {
      setFile(selectedFile);
    } else {
      setUploadStatus({ type: "error", message: "Please upload a JSON file" });
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setUploadStatus({ type: "error", message: "Please select a file first" });
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    try {
      setUploadStatus({ type: "loading", message: "Uploading..." });
      setUploadProgress(0);

      const response = await fetch("http://localhost:4000/api/upload", {
        method: "POST",
        body: formData,
        onUploadProgress: (progressEvent) => {
          const progress = (progressEvent.loaded / progressEvent.total) * 100;
          setUploadProgress(Math.round(progress));
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Upload failed");
      }

      // Get the blob from the response
      const blob = await response.blob();

      // Create a download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "products.xlsx";
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      setUploadStatus({
        type: "success",
        message: "File processed and downloaded successfully",
      });
      setFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      setUploadStatus({
        type: "error",
        message: error.message || "Error uploading file",
      });
    }
  };

  return (
    <div className="file-upload-container">
      <div
        className={`drop-zone ${isDragging ? "dragging" : ""}`}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <div className="drop-zone-content">
          <i className="fas fa-cloud-upload-alt"></i>
          <p>Drag and drop your JSON file here</p>
          <p>or</p>
          <input
            type="file"
            accept="application/json"
            onChange={handleFileSelect}
            ref={fileInputRef}
            style={{ display: "none" }}
          />
          <button
            className="browse-button"
            onClick={() => fileInputRef.current?.click()}
          >
            Browse Files
          </button>
        </div>
      </div>

      {file && (
        <div className="selected-file">
          <p>Selected file: {file.name}</p>
          <button
            className="upload-button"
            onClick={handleUpload}
            disabled={uploadStatus?.type === "loading"}
          >
            {uploadStatus?.type === "loading" ? "Uploading..." : "Upload"}
          </button>
        </div>
      )}

      {uploadStatus && (
        <div className={`upload-status ${uploadStatus.type}`}>
          <p>{uploadStatus.message}</p>
          {uploadStatus.type === "loading" && (
            <div className="progress-bar">
              <div
                className="progress-bar-fill"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          )}
          {uploadStatus.type === "success" && uploadStatus.data && (
            <div className="upload-details">
              <p>File path: {uploadStatus.data.filePath}</p>
              <p>
                Size: {Math.round(uploadStatus.data.metadata.size / 1024)} KB
              </p>
              <p>
                Upload time:{" "}
                {new Date(
                  uploadStatus.data.metadata.uploadTime
                ).toLocaleString()}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default FileUpload;
