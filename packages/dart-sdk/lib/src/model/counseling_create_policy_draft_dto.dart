//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'counseling_create_policy_draft_dto.g.dart';

/// CounselingCreatePolicyDraftDto
///
/// Properties:
/// * [organizationId] - School the policy governs
/// * [lawfulBases] - Lawful-basis codes the policy lists (no default)
/// * [separationOfDutyRequired] - Whether the disclosure requester and authorizer must be different people
/// * [intentId] - Request intent
@BuiltValue()
abstract class CounselingCreatePolicyDraftDto
    implements
        Built<
          CounselingCreatePolicyDraftDto,
          CounselingCreatePolicyDraftDtoBuilder
        > {
  /// School the policy governs
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Lawful-basis codes the policy lists (no default)
  @BuiltValueField(wireName: r'lawful_bases')
  BuiltList<String> get lawfulBases;

  /// Whether the disclosure requester and authorizer must be different people
  @BuiltValueField(wireName: r'separation_of_duty_required')
  bool get separationOfDutyRequired;

  /// Request intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CounselingCreatePolicyDraftDto._();

  factory CounselingCreatePolicyDraftDto([
    void updates(CounselingCreatePolicyDraftDtoBuilder b),
  ]) = _$CounselingCreatePolicyDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CounselingCreatePolicyDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CounselingCreatePolicyDraftDto> get serializer =>
      _$CounselingCreatePolicyDraftDtoSerializer();
}

class _$CounselingCreatePolicyDraftDtoSerializer
    implements PrimitiveSerializer<CounselingCreatePolicyDraftDto> {
  @override
  final Iterable<Type> types = const [
    CounselingCreatePolicyDraftDto,
    _$CounselingCreatePolicyDraftDto,
  ];

  @override
  final String wireName = r'CounselingCreatePolicyDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CounselingCreatePolicyDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'lawful_bases';
    yield serializers.serialize(
      object.lawfulBases,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'separation_of_duty_required';
    yield serializers.serialize(
      object.separationOfDutyRequired,
      specifiedType: const FullType(bool),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CounselingCreatePolicyDraftDto object, {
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
    required CounselingCreatePolicyDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'lawful_bases':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.lawfulBases.replace(valueDes);
          break;
        case r'separation_of_duty_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.separationOfDutyRequired = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CounselingCreatePolicyDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CounselingCreatePolicyDraftDtoBuilder();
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
