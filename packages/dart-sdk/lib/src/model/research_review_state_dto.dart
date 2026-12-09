//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/research_review_examiner_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_review_state_dto.g.dart';

/// ResearchReviewStateDto
///
/// Properties:
/// * [appointmentId]
/// * [state]
/// * [reason] - Why the review is pending; absent when completed
/// * [overdue] - The deadline has passed without completion
/// * [dueAt]
/// * [examiner]
@BuiltValue()
abstract class ResearchReviewStateDto
    implements Built<ResearchReviewStateDto, ResearchReviewStateDtoBuilder> {
  @BuiltValueField(wireName: r'appointment_id')
  String get appointmentId;

  @BuiltValueField(wireName: r'state')
  ResearchReviewStateDtoStateEnum get state;
  // enum stateEnum {  completed,  pending,  };

  /// Why the review is pending; absent when completed
  @BuiltValueField(wireName: r'reason')
  ResearchReviewStateDtoReasonEnum? get reason;
  // enum reasonEnum {  receipt_missing,  viva_missing,  rule_not_configured,  };

  /// The deadline has passed without completion
  @BuiltValueField(wireName: r'overdue')
  bool get overdue;

  @BuiltValueField(wireName: r'due_at')
  DateTime? get dueAt;

  @BuiltValueField(wireName: r'examiner')
  ResearchReviewExaminerDto get examiner;

  ResearchReviewStateDto._();

  factory ResearchReviewStateDto([
    void updates(ResearchReviewStateDtoBuilder b),
  ]) = _$ResearchReviewStateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchReviewStateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchReviewStateDto> get serializer =>
      _$ResearchReviewStateDtoSerializer();
}

class _$ResearchReviewStateDtoSerializer
    implements PrimitiveSerializer<ResearchReviewStateDto> {
  @override
  final Iterable<Type> types = const [
    ResearchReviewStateDto,
    _$ResearchReviewStateDto,
  ];

  @override
  final String wireName = r'ResearchReviewStateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchReviewStateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'appointment_id';
    yield serializers.serialize(
      object.appointmentId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(ResearchReviewStateDtoStateEnum),
    );
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(ResearchReviewStateDtoReasonEnum),
      );
    }
    yield r'overdue';
    yield serializers.serialize(
      object.overdue,
      specifiedType: const FullType(bool),
    );
    yield r'due_at';
    yield object.dueAt == null
        ? null
        : serializers.serialize(
            object.dueAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'examiner';
    yield serializers.serialize(
      object.examiner,
      specifiedType: const FullType(ResearchReviewExaminerDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchReviewStateDto object, {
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
    required ResearchReviewStateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'appointment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appointmentId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ResearchReviewStateDtoStateEnum,
                    ),
                  )
                  as ResearchReviewStateDtoStateEnum;
          result.state = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ResearchReviewStateDtoReasonEnum,
                    ),
                  )
                  as ResearchReviewStateDtoReasonEnum;
          result.reason = valueDes;
          break;
        case r'overdue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.overdue = valueDes;
          break;
        case r'due_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.dueAt = valueDes;
          break;
        case r'examiner':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ResearchReviewExaminerDto),
                  )
                  as ResearchReviewExaminerDto;
          result.examiner.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchReviewStateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchReviewStateDtoBuilder();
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

class ResearchReviewStateDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'completed')
  static const ResearchReviewStateDtoStateEnum completed =
      _$researchReviewStateDtoStateEnum_completed;
  @BuiltValueEnumConst(wireName: r'pending')
  static const ResearchReviewStateDtoStateEnum pending =
      _$researchReviewStateDtoStateEnum_pending;

  static Serializer<ResearchReviewStateDtoStateEnum> get serializer =>
      _$researchReviewStateDtoStateEnumSerializer;

  const ResearchReviewStateDtoStateEnum._(String name) : super(name);

  static BuiltSet<ResearchReviewStateDtoStateEnum> get values =>
      _$researchReviewStateDtoStateEnumValues;
  static ResearchReviewStateDtoStateEnum valueOf(String name) =>
      _$researchReviewStateDtoStateEnumValueOf(name);
}

class ResearchReviewStateDtoReasonEnum extends EnumClass {
  /// Why the review is pending; absent when completed
  @BuiltValueEnumConst(wireName: r'receipt_missing')
  static const ResearchReviewStateDtoReasonEnum receiptMissing =
      _$researchReviewStateDtoReasonEnum_receiptMissing;

  /// Why the review is pending; absent when completed
  @BuiltValueEnumConst(wireName: r'viva_missing')
  static const ResearchReviewStateDtoReasonEnum vivaMissing =
      _$researchReviewStateDtoReasonEnum_vivaMissing;

  /// Why the review is pending; absent when completed
  @BuiltValueEnumConst(wireName: r'rule_not_configured')
  static const ResearchReviewStateDtoReasonEnum ruleNotConfigured =
      _$researchReviewStateDtoReasonEnum_ruleNotConfigured;

  static Serializer<ResearchReviewStateDtoReasonEnum> get serializer =>
      _$researchReviewStateDtoReasonEnumSerializer;

  const ResearchReviewStateDtoReasonEnum._(String name) : super(name);

  static BuiltSet<ResearchReviewStateDtoReasonEnum> get values =>
      _$researchReviewStateDtoReasonEnumValues;
  static ResearchReviewStateDtoReasonEnum valueOf(String name) =>
      _$researchReviewStateDtoReasonEnumValueOf(name);
}
