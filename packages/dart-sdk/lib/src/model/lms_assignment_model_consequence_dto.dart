//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_model_consequence_dto.g.dart';

/// LmsAssignmentModelConsequenceDto
///
/// Properties:
/// * [intentId]
/// * [decision]
/// * [deductionPoints] - Decimal string points; required for a deduction.
/// * [reason]
@BuiltValue()
abstract class LmsAssignmentModelConsequenceDto
    implements
        Built<
          LmsAssignmentModelConsequenceDto,
          LmsAssignmentModelConsequenceDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'decision')
  LmsAssignmentModelConsequenceDtoDecisionEnum get decision;
  // enum decisionEnum {  none,  deduction,  };

  /// Decimal string points; required for a deduction.
  @BuiltValueField(wireName: r'deduction_points')
  String? get deductionPoints;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  LmsAssignmentModelConsequenceDto._();

  factory LmsAssignmentModelConsequenceDto([
    void updates(LmsAssignmentModelConsequenceDtoBuilder b),
  ]) = _$LmsAssignmentModelConsequenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentModelConsequenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentModelConsequenceDto> get serializer =>
      _$LmsAssignmentModelConsequenceDtoSerializer();
}

class _$LmsAssignmentModelConsequenceDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentModelConsequenceDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentModelConsequenceDto,
    _$LmsAssignmentModelConsequenceDto,
  ];

  @override
  final String wireName = r'LmsAssignmentModelConsequenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentModelConsequenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(
        LmsAssignmentModelConsequenceDtoDecisionEnum,
      ),
    );
    if (object.deductionPoints != null) {
      yield r'deduction_points';
      yield serializers.serialize(
        object.deductionPoints,
        specifiedType: const FullType(String),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentModelConsequenceDto object, {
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
    required LmsAssignmentModelConsequenceDtoBuilder result,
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
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsAssignmentModelConsequenceDtoDecisionEnum,
                    ),
                  )
                  as LmsAssignmentModelConsequenceDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'deduction_points':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentModelConsequenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentModelConsequenceDtoBuilder();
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

class LmsAssignmentModelConsequenceDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const LmsAssignmentModelConsequenceDtoDecisionEnum none =
      _$lmsAssignmentModelConsequenceDtoDecisionEnum_none;
  @BuiltValueEnumConst(wireName: r'deduction')
  static const LmsAssignmentModelConsequenceDtoDecisionEnum deduction =
      _$lmsAssignmentModelConsequenceDtoDecisionEnum_deduction;

  static Serializer<LmsAssignmentModelConsequenceDtoDecisionEnum>
  get serializer => _$lmsAssignmentModelConsequenceDtoDecisionEnumSerializer;

  const LmsAssignmentModelConsequenceDtoDecisionEnum._(String name)
    : super(name);

  static BuiltSet<LmsAssignmentModelConsequenceDtoDecisionEnum> get values =>
      _$lmsAssignmentModelConsequenceDtoDecisionEnumValues;
  static LmsAssignmentModelConsequenceDtoDecisionEnum valueOf(String name) =>
      _$lmsAssignmentModelConsequenceDtoDecisionEnumValueOf(name);
}
