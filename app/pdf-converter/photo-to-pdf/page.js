import PDFTool from "../../../components/pdf-converter";

export const metadata = {
  title: "Photo To PDF Online | DigiTool",
  description: "Use DigiTool to photo to pdf online with a simple browser-based PDF utility. Process your PDF documents easily without installing additional software.",
};

export default function Page() {
  return <PDFTool tool="photo-to-pdf" />;
}
