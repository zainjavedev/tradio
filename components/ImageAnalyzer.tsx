
import React, { useState, useRef } from 'react';
import Loader from './Loader';
import ImageIcon from './icons/ImageIcon';

interface ImageAnalyzerProps {
  onAnalyzeImage: (base64Image: string, mimeType: string) => Promise<void>;
  isLoading: boolean;
  analysisResult: string | null;
}

const ImageAnalyzer: React.FC<ImageAnalyzerProps> = ({ onAnalyzeImage, isLoading, analysisResult }) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 4 * 1024 * 1024) { // 4MB limit for Gemini
        setError("File is too large. Please select an image under 4MB.");
        return;
      }
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        setError("Invalid file type. Please select a JPEG, PNG, or WebP image.");
        return;
      }
      setError(null);
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleAnalyzeClick = () => {
    if (selectedFile) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = (reader.result as string).split(',')[1];
        onAnalyzeImage(base64String, selectedFile.type);
      };
      reader.readAsDataURL(selectedFile);
    }
  };

  return (
    <div className="bg-brand-surface p-6 rounded-lg border border-brand-border">
      <h2 className="text-xl font-semibold mb-4 text-brand-text-primary flex items-center">
        <ImageIcon className="w-6 h-6 mr-3 text-brand-accent" />
        Analyze Chart Image
      </h2>
      <div className="space-y-4">
        <div
          className="border-2 border-dashed border-brand-border rounded-lg p-6 text-center cursor-pointer hover:border-brand-accent transition-colors"
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
            accept="image/jpeg, image/png, image/webp"
            disabled={isLoading}
          />
          {previewUrl ? (
            <img src={previewUrl} alt="Chart preview" className="max-h-48 mx-auto rounded-md" />
          ) : (
            <div className="text-brand-text-secondary">
              <ImageIcon className="w-12 h-12 mx-auto mb-2" />
              <p>Click to upload a chart image</p>
              <p className="text-xs mt-1">(PNG, JPG, WEBP, max 4MB)</p>
            </div>
          )}
        </div>
        {error && <p className="text-sm text-red-500">{error}</p>}
        <button
          onClick={handleAnalyzeClick}
          disabled={!selectedFile || isLoading}
          className="w-full bg-brand-accent text-brand-bg font-bold py-2 px-4 rounded-md hover:bg-opacity-80 transition-all duration-300 disabled:bg-gray-500 disabled:cursor-not-allowed"
        >
          {isLoading ? 'Analyzing Image...' : 'Get Gemini Vision Analysis'}
        </button>
        {isLoading && <Loader text="Analyzing image..." />}
        {analysisResult && !isLoading && (
          <div className="mt-4 p-4 bg-brand-bg rounded-md border border-brand-border">
            <h4 className="font-semibold text-brand-text-primary mb-2">Analysis:</h4>
            <p className="text-brand-text-secondary whitespace-pre-wrap">{analysisResult}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ImageAnalyzer;
