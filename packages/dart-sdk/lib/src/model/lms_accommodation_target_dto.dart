//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_accommodation_target_dto.g.dart';

/// LmsAccommodationTargetDto
///
/// Properties:
/// * [studentId]
/// * [rule]
/// * [evidenceState]
/// * [evidence]
@BuiltValue()
abstract class LmsAccommodationTargetDto
    implements
        Built<LmsAccommodationTargetDto, LmsAccommodationTargetDtoBuilder> {
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  @BuiltValueField(wireName: r'rule')
  String get rule;

  @BuiltValueField(wireName: r'evidenceState')
  LmsAccommodationTargetDtoEvidenceStateEnum get evidenceState;
  // enum evidenceStateEnum {  unknown,  clear,  };

  @BuiltValueField(wireName: r'evidence')
  JsonObject get evidence;

  LmsAccommodationTargetDto._();

  factory LmsAccommodationTargetDto(
          [void updates(LmsAccommodationTargetDtoBuilder b)]) =
      _$LmsAccommodationTargetDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAccommodationTargetDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAccommodationTargetDto> get serializer =>
      _$LmsAccommodationTargetDtoSerializer();
}

class _$LmsAccommodationTargetDtoSerializer
    implements PrimitiveSerializer<LmsAccommodationTargetDto> {
  @override
  final Iterable<Type> types = const [
    LmsAccommodationTargetDto,
    _$LmsAccommodationTargetDto
  ];

  @override
  final String wireName = r'LmsAccommodationTargetDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAccommodationTargetDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'rule';
    yield serializers.serialize(
      object.rule,
      specifiedType: const FullType(String),
    );
    yield r'evidenceState';
    yield serializers.serialize(
      object.evidenceState,
      specifiedType: const FullType(LmsAccommodationTargetDtoEvidenceStateEnum),
    );
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(JsonObject),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAccommodationTargetDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required LmsAccommodationTargetDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'rule':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.rule = valueDes;
          break;
        case r'evidenceState':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(LmsAccommodationTargetDtoEvidenceStateEnum),
          ) as LmsAccommodationTargetDtoEvidenceStateEnum;
          result.evidenceState = valueDes;
          break;
        case r'evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(JsonObject),
          ) as JsonObject;
          result.evidence = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAccommodationTargetDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAccommodationTargetDtoBuilder();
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

class LmsAccommodationTargetDtoEvidenceStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'unknown')
  static const LmsAccommodationTargetDtoEvidenceStateEnum unknown =
      _$lmsAccommodationTargetDtoEvidenceStateEnum_unknown;
  @BuiltValueEnumConst(wireName: r'clear')
  static const LmsAccommodationTargetDtoEvidenceStateEnum clear =
      _$lmsAccommodationTargetDtoEvidenceStateEnum_clear;

  static Serializer<LmsAccommodationTargetDtoEvidenceStateEnum>
      get serializer => _$lmsAccommodationTargetDtoEvidenceStateEnumSerializer;

  const LmsAccommodationTargetDtoEvidenceStateEnum._(String name) : super(name);

  static BuiltSet<LmsAccommodationTargetDtoEvidenceStateEnum> get values =>
      _$lmsAccommodationTargetDtoEvidenceStateEnumValues;
  static LmsAccommodationTargetDtoEvidenceStateEnum valueOf(String name) =>
      _$lmsAccommodationTargetDtoEvidenceStateEnumValueOf(name);
}
