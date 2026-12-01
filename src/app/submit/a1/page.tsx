"use client";

import Link from "next/link";
import Heading from "@/app/components/typography/Heading";
import Subheading from "@/app/components/typography/Subheading";
export default function Test() {
    const data_items = [
        {
            key: "1",
            label: "Name of Program",
            type: "text",
        },
        {
            key: "2",
            label: "Date started",
            type: "date",
        },
        {
            key: "3",
            label: "MOA/BOR",
            type: "text",
        },
        {
            key: "4",
            label: "Description",
            type: "long text",
        },
        {
            key: "5",
            label: "Upload supporting documents",
            type: "upload",
        },
        { 
            key: "6",
            label: "Name of Program",
            type: "text",
        },
    ];

    return (
        <div className="workspace-form">
        
        <div className="breadcrumbs text-sm">
            <ul>
                <li><Link href="/">Home</Link></li>
                <li><Link href="/submit">Submit Documents</Link></li>
                <li>A.1</li>
            </ul>
        </div>
            
            <div className="flex flex-col">
                <Heading>A.1 Form</Heading>    
                <Subheading> Recognized and implemented community programs</Subheading>
                </div>
            <div className="workspace-panel workspace-form-fields">
                {data_items.map((item) => {
                    const renderField = () => {
                        switch (item.type) {
                            case "text":
                                return (
                                    <fieldset className="fieldset" key={item.key}>
                                        <legend className="fieldset-legend">{item.label}</legend>
                                        <input type="text" className="input input-neutral border" placeholder="Type here" />
                                    </fieldset>
                                );
                            case "date":
                                return (
                                    <fieldset className="fieldset" key={item.key}>
                                        <legend className="fieldset-legend">{item.label}</legend>
                                        <input type="date" className="input input-neutral border" placeholder="Type here" />
                                    </fieldset>
                                );
                            case "long text":
                                return (
                                    <fieldset className="fieldset" key={item.key}>
                                        <legend className="fieldset-legend">{item.label}</legend>
                                        <textarea className="textarea textarea-neutral border" placeholder="Type here"></textarea>
                                    </fieldset>
                                );
                            case "upload":
                                return (
                                    <fieldset className="fieldset" key={item.key}>
                                        <legend className="fieldset-legend">{item.label}</legend>
                                        <input type="file" className="file-input file-input-neutral" placeholder="Type here" />
                                    </fieldset>
                                );
                            default:
                                return null;
                        }
                    };
                    return renderField();
                })}
            </div>

            <div>
                <button className="btn btn-primary">Submit</button>
            </div>
        </div>
    );
}