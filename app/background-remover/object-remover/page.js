
import BackgroundRemoverInterfaceMain from "../../../components/background-remover/main";

export const metadata = {
  title: "Free Online Object Remover | DigiTool",
  description:
    "Remove unwanted objects from images online with DigiTool. Select objects manually and replace selected areas with a solid colour or another image. Free browser-based image editing.",
  keywords: [
    "object remover",
    "remove objects from image",
    "online object remover",
    "image object replacement",
    "remove unwanted objects from photos",
    "free object remover online",
  ],
  alternates: {
    canonical: "https://digitool.co.in/background-remover/object-remover",
  },
};

export default function ObjectRemoverPage() {
  return <BackgroundRemoverInterfaceMain />;
}
