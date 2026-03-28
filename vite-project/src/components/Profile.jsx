import { useEffect, useState } from "react"

export default function Profile(info){
    const [userInfo, setUserInfo] = useState(info);

    useEffect(()=>{
        setUserInfo(info);
    },[info]);
    
    return(<div>
        <p>{userInfo.userId}</p>
    </div>)
}