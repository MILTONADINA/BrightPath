//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_lecturer_dto.g.dart';

/// AssignLecturerDto
///
/// Properties:
/// * [intentId] - Idempotency key for this assignment
/// * [organizationId] - Leaf school of the offering
/// * [staffId] - Lecturer (staff id)
/// * [offeringId] - Offering to teach
/// * [overrideRuleVersion] - Workload rule version an authorised override applies to; refused unless it is the effective version
@BuiltValue()
abstract class AssignLecturerDto
    implements Built<AssignLecturerDto, AssignLecturerDtoBuilder> {
  /// Idempotency key for this assignment
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school of the offering
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Lecturer (staff id)
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  /// Offering to teach
  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  /// Workload rule version an authorised override applies to; refused unless it is the effective version
  @BuiltValueField(wireName: r'override_rule_version')
  num? get overrideRuleVersion;

  AssignLecturerDto._();

  factory AssignLecturerDto([void updates(AssignLecturerDtoBuilder b)]) =
      _$AssignLecturerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignLecturerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignLecturerDto> get serializer =>
      _$AssignLecturerDtoSerializer();
}

class _$AssignLecturerDtoSerializer
    implements PrimitiveSerializer<AssignLecturerDto> {
  @override
  final Iterable<Type> types = const [AssignLecturerDto, _$AssignLecturerDto];

  @override
  final String wireName = r'AssignLecturerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignLecturerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    if (object.overrideRuleVersion != null) {
      yield r'override_rule_version';
      yield serializers.serialize(
        object.overrideRuleVersion,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignLecturerDto object, {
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
    required AssignLecturerDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'override_rule_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.overrideRuleVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignLecturerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignLecturerDtoBuilder();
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
