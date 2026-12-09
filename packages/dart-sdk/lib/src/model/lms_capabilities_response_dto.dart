//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_capabilities_response_dto.g.dart';

/// LmsCapabilitiesResponseDto
///
/// Properties:
/// * [capabilities]
@BuiltValue()
abstract class LmsCapabilitiesResponseDto
    implements
        Built<LmsCapabilitiesResponseDto, LmsCapabilitiesResponseDtoBuilder> {
  @BuiltValueField(wireName: r'capabilities')
  BuiltList<LmsCapabilitiesResponseDtoCapabilitiesEnum> get capabilities;
  // enum capabilitiesEnum {  materials,  assessment,  discussion,  analytics,  provider,  offline,  };

  LmsCapabilitiesResponseDto._();

  factory LmsCapabilitiesResponseDto([
    void updates(LmsCapabilitiesResponseDtoBuilder b),
  ]) = _$LmsCapabilitiesResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsCapabilitiesResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsCapabilitiesResponseDto> get serializer =>
      _$LmsCapabilitiesResponseDtoSerializer();
}

class _$LmsCapabilitiesResponseDtoSerializer
    implements PrimitiveSerializer<LmsCapabilitiesResponseDto> {
  @override
  final Iterable<Type> types = const [
    LmsCapabilitiesResponseDto,
    _$LmsCapabilitiesResponseDto,
  ];

  @override
  final String wireName = r'LmsCapabilitiesResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsCapabilitiesResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'capabilities';
    yield serializers.serialize(
      object.capabilities,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsCapabilitiesResponseDtoCapabilitiesEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsCapabilitiesResponseDto object, {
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
    required LmsCapabilitiesResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'capabilities':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsCapabilitiesResponseDtoCapabilitiesEnum),
                    ]),
                  )
                  as BuiltList<LmsCapabilitiesResponseDtoCapabilitiesEnum>;
          result.capabilities.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsCapabilitiesResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsCapabilitiesResponseDtoBuilder();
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

class LmsCapabilitiesResponseDtoCapabilitiesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'materials')
  static const LmsCapabilitiesResponseDtoCapabilitiesEnum materials =
      _$lmsCapabilitiesResponseDtoCapabilitiesEnum_materials;
  @BuiltValueEnumConst(wireName: r'assessment')
  static const LmsCapabilitiesResponseDtoCapabilitiesEnum assessment =
      _$lmsCapabilitiesResponseDtoCapabilitiesEnum_assessment;
  @BuiltValueEnumConst(wireName: r'discussion')
  static const LmsCapabilitiesResponseDtoCapabilitiesEnum discussion =
      _$lmsCapabilitiesResponseDtoCapabilitiesEnum_discussion;
  @BuiltValueEnumConst(wireName: r'analytics')
  static const LmsCapabilitiesResponseDtoCapabilitiesEnum analytics =
      _$lmsCapabilitiesResponseDtoCapabilitiesEnum_analytics;
  @BuiltValueEnumConst(wireName: r'provider')
  static const LmsCapabilitiesResponseDtoCapabilitiesEnum provider =
      _$lmsCapabilitiesResponseDtoCapabilitiesEnum_provider;
  @BuiltValueEnumConst(wireName: r'offline')
  static const LmsCapabilitiesResponseDtoCapabilitiesEnum offline =
      _$lmsCapabilitiesResponseDtoCapabilitiesEnum_offline;

  static Serializer<LmsCapabilitiesResponseDtoCapabilitiesEnum>
  get serializer => _$lmsCapabilitiesResponseDtoCapabilitiesEnumSerializer;

  const LmsCapabilitiesResponseDtoCapabilitiesEnum._(String name) : super(name);

  static BuiltSet<LmsCapabilitiesResponseDtoCapabilitiesEnum> get values =>
      _$lmsCapabilitiesResponseDtoCapabilitiesEnumValues;
  static LmsCapabilitiesResponseDtoCapabilitiesEnum valueOf(String name) =>
      _$lmsCapabilitiesResponseDtoCapabilitiesEnumValueOf(name);
}
