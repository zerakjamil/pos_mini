export default function AppLogo() {
    return (
        <>
            <img src="/logo.svg" alt="POS Mini" className="size-8 rounded-md object-contain" />
            <div className="ms-2 grid flex-1 text-start text-sm">
                <span className="mb-0.5 truncate leading-none font-semibold">POS Mini</span>
            </div>
        </>
    );
}
