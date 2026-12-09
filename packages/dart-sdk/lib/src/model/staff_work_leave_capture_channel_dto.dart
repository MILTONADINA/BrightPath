//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_capture_channel_dto.g.dart';

/// StaffWorkLeaveCaptureChannelDto
///
/// Properties:
/// * [channel]
/// * [enabled]
/// * [requires]
@BuiltValue()
abstract class StaffWorkLeaveCaptureChannelDto
    implements
        Built<
          StaffWorkLeaveCaptureChannelDto,
          StaffWorkLeaveCaptureChannelDtoBuilder
        > {
  @BuiltValueField(wireName: r'channel')
  StaffWorkLeaveCaptureChannelDtoChannelEnum get channel;
  // enum channelEnum {  MANUAL,  QR,  CARD,  LOCATION,  BIOMETRIC,  };

  @BuiltValueField(wireName: r'enabled')
  bool get enabled;

  @BuiltValueField(wireName: r'requires')
  String? get requires;

  StaffWorkLeaveCaptureChannelDto._();

  factory StaffWorkLeaveCaptureChannelDto([
    void updates(StaffWorkLeaveCaptureChannelDtoBuilder b),
  ]) = _$StaffWorkLeaveCaptureChannelDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveCaptureChannelDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveCaptureChannelDto> get serializer =>
      _$StaffWorkLeaveCaptureChannelDtoSerializer();
}

class _$StaffWorkLeaveCaptureChannelDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveCaptureChannelDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveCaptureChannelDto,
    _$StaffWorkLeaveCaptureChannelDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveCaptureChannelDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveCaptureChannelDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(StaffWorkLeaveCaptureChannelDtoChannelEnum),
    );
    yield r'enabled';
    yield serializers.serialize(
      object.enabled,
      specifiedType: const FullType(bool),
    );
    yield r'requires';
    yield object.requires == null
        ? null
        : serializers.serialize(
            object.requires,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveCaptureChannelDto object, {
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
    required StaffWorkLeaveCaptureChannelDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffWorkLeaveCaptureChannelDtoChannelEnum,
                    ),
                  )
                  as StaffWorkLeaveCaptureChannelDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enabled = valueDes;
          break;
        case r'requires':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.requires = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffWorkLeaveCaptureChannelDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveCaptureChannelDtoBuilder();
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

class StaffWorkLeaveCaptureChannelDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'MANUAL')
  static const StaffWorkLeaveCaptureChannelDtoChannelEnum MANUAL =
      _$staffWorkLeaveCaptureChannelDtoChannelEnum_MANUAL;
  @BuiltValueEnumConst(wireName: r'QR')
  static const StaffWorkLeaveCaptureChannelDtoChannelEnum QR =
      _$staffWorkLeaveCaptureChannelDtoChannelEnum_QR;
  @BuiltValueEnumConst(wireName: r'CARD')
  static const StaffWorkLeaveCaptureChannelDtoChannelEnum CARD =
      _$staffWorkLeaveCaptureChannelDtoChannelEnum_CARD;
  @BuiltValueEnumConst(wireName: r'LOCATION')
  static const StaffWorkLeaveCaptureChannelDtoChannelEnum LOCATION =
      _$staffWorkLeaveCaptureChannelDtoChannelEnum_LOCATION;
  @BuiltValueEnumConst(wireName: r'BIOMETRIC')
  static const StaffWorkLeaveCaptureChannelDtoChannelEnum BIOMETRIC =
      _$staffWorkLeaveCaptureChannelDtoChannelEnum_BIOMETRIC;

  static Serializer<StaffWorkLeaveCaptureChannelDtoChannelEnum>
  get serializer => _$staffWorkLeaveCaptureChannelDtoChannelEnumSerializer;

  const StaffWorkLeaveCaptureChannelDtoChannelEnum._(String name) : super(name);

  static BuiltSet<StaffWorkLeaveCaptureChannelDtoChannelEnum> get values =>
      _$staffWorkLeaveCaptureChannelDtoChannelEnumValues;
  static StaffWorkLeaveCaptureChannelDtoChannelEnum valueOf(String name) =>
      _$staffWorkLeaveCaptureChannelDtoChannelEnumValueOf(name);
}
