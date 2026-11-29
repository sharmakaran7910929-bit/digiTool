import PDFTool from "../../../components/pdf-converter";

export const metadata = {
  title: "Convert Photos To PDF Online | DigiTool",
  description: "Use DigiTool to convert photos to pdf online with a simple browser-based PDF utility. Process your PDF documents easily without installing additional software.",
};

export default function Page() {
  return <PDFTool tool="convert-photos-to-pdf" />;
}
