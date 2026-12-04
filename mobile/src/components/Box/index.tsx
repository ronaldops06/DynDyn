import React from "react";
import {Text, View} from "react-native";
import {ViewStyle} from "react-native/Libraries/StyleSheet/StyleSheetTypes";
import {StyleProp} from "react-native/Libraries/StyleSheet/StyleSheet";

import {useTheme} from "../../contexts/ThemeContext";
import {getBoxStyle} from "./styles";
import Icon from "../Icon";

interface BoxProps {
    title?: string | undefined;
    description?: string | undefined;
    icon?: string | undefined;
    isVisibleBorder?: boolean;
    borderType?: "solid" | "dashed";
    style?: StyleProp<ViewStyle> | undefined;
    children: React.ReactNode;
}

const Box = (props: BoxProps) => {
    const {theme} = useTheme();
    const boxStyle = getBoxStyle(theme);

    const {
        isVisibleBorder = true,
        borderType = "solid"
    } = props;

    const containerStyle = [
        boxStyle.container,
        !isVisibleBorder && boxStyle.noBorder,
        borderType === "solid" && boxStyle.solidBorder
    ];

    return (
        <View style={[containerStyle, props.style]}>
            <View style={boxStyle.header}>
                <View style={boxStyle.headerText}>
                    <View style={boxStyle.areaTitle}>
                        {props.icon &&
                            <Icon name={props.icon} size={25} color={theme.colors.quaternaryIcon}/>
                        }
                        {props.title &&
                            <Text style={boxStyle.title}>{props.title}</Text>
                        }
                    </View>
                    {props.description &&
                        <Text style={boxStyle.description}>{props.description}</Text>
                    }
                </View>
            </View>
            <View style={boxStyle.contentArea}>
                {props.children}
            </View>
        </View>
    );
};

export default Box;
