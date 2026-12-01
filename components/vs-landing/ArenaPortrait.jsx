"use client";
import Image from "next/image";
import PersonImage from "@/components/utils/PersonImage";

// One side's picture: a transparent cutout, or the top person's photo in an
// arch, which falls back to the occupation's illustration when it is missing.
export default function ArenaPortrait({image, width, height, ...props}) {
  return image.cutout
    ? <Image src={image.src} alt="" width={width} height={height} unoptimized {...props}/>
    : <PersonImage className="arena-photo" src={image.src} person={image.person} alt="" wrap={false}
      width={width} height={height} loading={props.loading || "lazy"}/>;
}
