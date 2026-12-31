//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grant_school_capability_dto.g.dart';

/// GrantSchoolCapabilityDto
///
/// Properties:
/// * [intentId] - Applied once per school
/// * [capability] - One capability of the closed catalogue (FR-080)
/// * [personId] - Never the caller
/// * [effectiveFrom] - Omit to start now, by the database clock
/// * [effectiveTo]
/// * [reason]
@BuiltValue()
abstract class GrantSchoolCapabilityDto
    implements
        Built<GrantSchoolCapabilityDto, GrantSchoolCapabilityDtoBuilder> {
  /// Applied once per school
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// One capability of the closed catalogue (FR-080)
  @BuiltValueField(wireName: r'capability')
  String get capability;

  /// Never the caller
  @BuiltValueField(wireName: r'person_id')
  String get personId;

  /// Omit to start now, by the database clock
  @BuiltValueField(wireName: r'effective_from')
  DateTime? get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime get effectiveTo;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  GrantSchoolCapabilityDto._();

  factory GrantSchoolCapabilityDto(
          [void updates(GrantSchoolCapabilityDtoBuilder b)]) =
      _$GrantSchoolCapabilityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GrantSchoolCapabilityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GrantSchoolCapabilityDto> get serializer =>
      _$GrantSchoolCapabilityDtoSerializer();
}

class _$GrantSchoolCapabilityDtoSerializer
    implements PrimitiveSerializer<GrantSchoolCapabilityDto> {
  @override
  final Iterable<Type> types = const [
    GrantSchoolCapabilityDto,
    _$GrantSchoolCapabilityDto
  ];

  @override
  final String wireName = r'GrantSchoolCapabilityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GrantSchoolCapabilityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'capability';
    yield serializers.serialize(
      object.capability,
      specifiedType: const FullType(String),
    );
    yield r'person_id';
    yield serializers.serialize(
      object.personId,
      specifiedType: const FullType(String),
    );
    if (object.effectiveFrom != null) {
      yield r'effective_from';
      yield serializers.serialize(
        object.effectiveFrom,
        specifiedType: const FullType(DateTime),
      );
    }
    yield r'effective_to';
    yield serializers.serialize(
      object.effectiveTo,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GrantSchoolCapabilityDto object, {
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
    required GrantSchoolCapabilityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'capability':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.capability = valueDes;
          break;
        case r'person_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.personId = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveTo = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GrantSchoolCapabilityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GrantSchoolCapabilityDtoBuilder();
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
