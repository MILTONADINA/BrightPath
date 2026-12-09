//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_consequence_view_dto.g.dart';

/// LmsAssignmentConsequenceViewDto
///
/// Properties:
/// * [id]
/// * [latenessFactId]
/// * [decision]
/// * [deductionPoints] - Exact decimal string
/// * [reason]
/// * [decidedAt]
@BuiltValue()
abstract class LmsAssignmentConsequenceViewDto
    implements
        Built<
          LmsAssignmentConsequenceViewDto,
          LmsAssignmentConsequenceViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'lateness_fact_id')
  String get latenessFactId;

  @BuiltValueField(wireName: r'decision')
  LmsAssignmentConsequenceViewDtoDecisionEnum get decision;
  // enum decisionEnum {  none,  deduction,  };

  /// Exact decimal string
  @BuiltValueField(wireName: r'deduction_points')
  String? get deductionPoints;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'decided_at')
  DateTime get decidedAt;

  LmsAssignmentConsequenceViewDto._();

  factory LmsAssignmentConsequenceViewDto([
    void updates(LmsAssignmentConsequenceViewDtoBuilder b),
  ]) = _$LmsAssignmentConsequenceViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentConsequenceViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentConsequenceViewDto> get serializer =>
      _$LmsAssignmentConsequenceViewDtoSerializer();
}

class _$LmsAssignmentConsequenceViewDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentConsequenceViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentConsequenceViewDto,
    _$LmsAssignmentConsequenceViewDto,
  ];

  @override
  final String wireName = r'LmsAssignmentConsequenceViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentConsequenceViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'lateness_fact_id';
    yield serializers.serialize(
      object.latenessFactId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(
        LmsAssignmentConsequenceViewDtoDecisionEnum,
      ),
    );
    yield r'deduction_points';
    yield object.deductionPoints == null
        ? null
        : serializers.serialize(
            object.deductionPoints,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'decided_at';
    yield serializers.serialize(
      object.decidedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentConsequenceViewDto object, {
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
    required LmsAssignmentConsequenceViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'lateness_fact_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.latenessFactId = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentConsequenceViewDtoDecisionEnum,
                    ),
                  )
                  as LmsAssignmentConsequenceViewDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'deduction_points':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.deductionPoints = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'decided_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.decidedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentConsequenceViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentConsequenceViewDtoBuilder();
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

class LmsAssignmentConsequenceViewDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const LmsAssignmentConsequenceViewDtoDecisionEnum none =
      _$lmsAssignmentConsequenceViewDtoDecisionEnum_none;
  @BuiltValueEnumConst(wireName: r'deduction')
  static const LmsAssignmentConsequenceViewDtoDecisionEnum deduction =
      _$lmsAssignmentConsequenceViewDtoDecisionEnum_deduction;

  static Serializer<LmsAssignmentConsequenceViewDtoDecisionEnum>
  get serializer => _$lmsAssignmentConsequenceViewDtoDecisionEnumSerializer;

  const LmsAssignmentConsequenceViewDtoDecisionEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentConsequenceViewDtoDecisionEnum> get values =>
      _$lmsAssignmentConsequenceViewDtoDecisionEnumValues;
  static LmsAssignmentConsequenceViewDtoDecisionEnum valueOf(String name) =>
      _$lmsAssignmentConsequenceViewDtoDecisionEnumValueOf(name);
}
