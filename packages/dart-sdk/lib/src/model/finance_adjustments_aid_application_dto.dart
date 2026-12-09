//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_aid_application_dto.g.dart';

/// FinanceAdjustmentsAidApplicationDto
///
/// Properties:
/// * [intentId]
/// * [policyId]
/// * [studentId]
/// * [evidenceRefs] - Opaque evidence file references (one-purpose access)
/// * [conflictedReviewerIds] - Reviewers with a declared conflict (excluded)
@BuiltValue()
abstract class FinanceAdjustmentsAidApplicationDto
    implements
        Built<
          FinanceAdjustmentsAidApplicationDto,
          FinanceAdjustmentsAidApplicationDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'policy_id')
  String get policyId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Opaque evidence file references (one-purpose access)
  @BuiltValueField(wireName: r'evidence_refs')
  BuiltList<String> get evidenceRefs;

  /// Reviewers with a declared conflict (excluded)
  @BuiltValueField(wireName: r'conflicted_reviewer_ids')
  BuiltList<String> get conflictedReviewerIds;

  FinanceAdjustmentsAidApplicationDto._();

  factory FinanceAdjustmentsAidApplicationDto([
    void updates(FinanceAdjustmentsAidApplicationDtoBuilder b),
  ]) = _$FinanceAdjustmentsAidApplicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsAidApplicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsAidApplicationDto> get serializer =>
      _$FinanceAdjustmentsAidApplicationDtoSerializer();
}

class _$FinanceAdjustmentsAidApplicationDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsAidApplicationDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsAidApplicationDto,
    _$FinanceAdjustmentsAidApplicationDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsAidApplicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsAidApplicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'policy_id';
    yield serializers.serialize(
      object.policyId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'evidence_refs';
    yield serializers.serialize(
      object.evidenceRefs,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'conflicted_reviewer_ids';
    yield serializers.serialize(
      object.conflictedReviewerIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsAidApplicationDto object, {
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
    required FinanceAdjustmentsAidApplicationDtoBuilder result,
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
        case r'policy_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'evidence_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.evidenceRefs.replace(valueDes);
          break;
        case r'conflicted_reviewer_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.conflictedReviewerIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsAidApplicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsAidApplicationDtoBuilder();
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
