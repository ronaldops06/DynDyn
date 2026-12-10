import React, {ReactNode, useRef, useState} from "react";
import {NativeSyntheticEvent, NativeTouchEvent, View} from "react-native";
import TrashIcon from "../../assets/trash.svg";
import StatusIcon from "../../assets/done.svg";

import {useTheme} from "../../contexts/ThemeContext";
import {getCardStyle} from "../../styles/styles.card";
import {StyleProp} from "react-native/Libraries/StyleSheet/StyleSheet";
import {ViewStyle} from "react-native/Libraries/StyleSheet/StyleSheetTypes";

interface SwipeItemProps {
    children: ReactNode;
    onPress: () => void;
    onSwipeLeft?: () => void;
    onSwipeRight?: () => void;
    statusOnSwipeLeft?: boolean;
    disableSwipeLeft?: boolean;
    style?: StyleProp<ViewStyle> | undefined; 
}

const SwipeItem = (props: SwipeItemProps) => {
    const {theme} = useTheme();
    const cardStyle = getCardStyle(theme);

    const [moveX, setMoveX] = useState(0);
    const [executeSwipe, setExecuteSwipe] = useState(false);
    const touchStart = useRef({x: 0, y: 0});
    const touchMoved = useRef(false);

    const executeSwipeLeft = (move: number) => {
        if (props.disableSwipeLeft)
            return;

        if (moveX <= 40) {
            setMoveX(move);
        } else if (moveX > 40 && !executeSwipe) {
            setExecuteSwipe(true);
            props.onSwipeLeft?.();
        }
    };

    const executeSwipeRight = (move: number) => {
        if (moveX >= -40) {
            setMoveX(move);
        } else if (moveX < -40 && !executeSwipe) {
            setExecuteSwipe(true);
            props.onSwipeRight?.();
        }
    };

    const onTouchMove = (event: NativeSyntheticEvent<NativeTouchEvent>) => {
        const deltaX = event.nativeEvent.pageX - touchStart.current.x;
        const deltaY = event.nativeEvent.pageY - touchStart.current.y;
        const moveX = -deltaX;

        if (Math.abs(deltaX) > 8 || Math.abs(deltaY) > 8) {
            touchMoved.current = true;
        }

        if (moveX >= 0) {
            executeSwipeLeft(moveX);
        } else {
            executeSwipeRight(moveX);
        }
    };

    const onTouchEnd = () => {
        setExecuteSwipe(false);

        if (!touchMoved.current) {
            props.onPress();
        }

        touchMoved.current = false;
        setMoveX(0);
    };

    const onTouchCancel = () => {
        touchMoved.current = true;
        setExecuteSwipe(false);
        setMoveX(0);
    };

    const renderSwipeTrash = (side: "left" | "right") => (
        <View
            pointerEvents="none"
            style={{
                position: "absolute",
                top: 0,
                [side]: 0,
                bottom: 0,
                width: 64,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 8,
                backgroundColor: theme.colors.dangerBaseColor
            }}
        >
            <TrashIcon width={24} height={24} fill={theme.colors.primaryIcon}/>
        </View>
    );

    const renderSwipeStatus = (side: "left" | "right") => (
        <View
            pointerEvents="none"
            style={{
                position: "absolute",
                top: 0,
                [side]: 0,
                bottom: 0,
                width: 64,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: theme.colors.octaveIcon
            }}
        >
            <StatusIcon width={24} height={24} fill={theme.colors.primaryIcon}/>
        </View>
    );

    const showStatusOnSwipeLeft = props.statusOnSwipeLeft ?? false;

    return (
        <View style={props.style ? props.style : cardStyle.cardBackground}>
            {moveX > 0 && !props.disableSwipeLeft && (showStatusOnSwipeLeft
                ? renderSwipeStatus("right")
                : renderSwipeTrash("right"))
            }
            {moveX < 0 && (showStatusOnSwipeLeft
                ? renderSwipeTrash("left")
                : renderSwipeStatus("left"))
            }
            <View
                style={[cardStyle.card, {marginLeft: moveX * -1, marginRight: moveX}]}
                onTouchStart={event => {
                    touchStart.current = {x: event.nativeEvent.pageX, y: event.nativeEvent.pageY};
                    touchMoved.current = false;
                }}
                onTouchEnd={onTouchEnd}
                onTouchCancel={onTouchCancel}
                onTouchMove={onTouchMove}
            >
                {props.children}
            </View>
        </View>
    );
};

export default SwipeItem;
