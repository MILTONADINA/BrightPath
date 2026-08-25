//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_opt_in_dto.g.dart';

/// UpdateOptInDto
///
/// Properties:
/// * [channelType]
/// * [optedIn]
@BuiltValue()
abstract class UpdateOptInDto
    implements Built<UpdateOptInDto, UpdateOptInDtoBuilder> {
  @BuiltValueField(wireName: r'channelType')
  UpdateOptInDtoChannelTypeEnum get channelType;
  // enum channelTypeEnum {  sms,  whatsapp,  push,  };

  @BuiltValueField(wireName: r'optedIn')
  bool? get optedIn;

  UpdateOptInDto._();

  factory UpdateOptInDto([void updates(UpdateOptInDtoBuilder b)]) =
      _$UpdateOptInDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateOptInDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateOptInDto> get serializer =>
      _$UpdateOptInDtoSerializer();
}

class _$UpdateOptInDtoSerializer
    implements PrimitiveSerializer<UpdateOptInDto> {
  @override
  final Iterable<Type> types = const [UpdateOptInDto, _$UpdateOptInDto];

  @override
  final String wireName = r'UpdateOptInDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateOptInDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'channelType';
    yield serializers.serialize(
      object.channelType,
      specifiedType: const FullType(UpdateOptInDtoChannelTypeEnum),
    );
    if (object.optedIn != null) {
      yield r'optedIn';
      yield serializers.serialize(
        object.optedIn,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateOptInDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UpdateOptInDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'channelType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateOptInDtoChannelTypeEnum,
                    ),
                  )
                  as UpdateOptInDtoChannelTypeEnum;
          result.channelType = valueDes;
          break;
        case r'optedIn':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.optedIn = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateOptInDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateOptInDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class UpdateOptInDtoChannelTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sms')
  static const UpdateOptInDtoChannelTypeEnum sms =
      _$updateOptInDtoChannelTypeEnum_sms;
  @BuiltValueEnumConst(wireName: r'whatsapp')
  static const UpdateOptInDtoChannelTypeEnum whatsapp =
      _$updateOptInDtoChannelTypeEnum_whatsapp;
  @BuiltValueEnumConst(wireName: r'push')
  static const UpdateOptInDtoChannelTypeEnum push =
      _$updateOptInDtoChannelTypeEnum_push;

  static Serializer<UpdateOptInDtoChannelTypeEnum> get serializer =>
      _$updateOptInDtoChannelTypeEnumSerializer;

  const UpdateOptInDtoChannelTypeEnum._(String name) : super(name);

  static BuiltSet<UpdateOptInDtoChannelTypeEnum> get values =>
      _$updateOptInDtoChannelTypeEnumValues;
  static UpdateOptInDtoChannelTypeEnum valueOf(String name) =>
      _$updateOptInDtoChannelTypeEnumValueOf(name);
}
