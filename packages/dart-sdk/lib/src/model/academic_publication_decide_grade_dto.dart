//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_decide_grade_dto.g.dart';

/// AcademicPublicationDecideGradeDto
///
/// Properties:
/// * [intentId]
/// * [decision]
/// * [reason]
/// * [conflictDeclared] - Reviewer declares a conflict of interest
@BuiltValue()
abstract class AcademicPublicationDecideGradeDto
    implements
        Built<
          AcademicPublicationDecideGradeDto,
          AcademicPublicationDecideGradeDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'decision')
  AcademicPublicationDecideGradeDtoDecisionEnum get decision;
  // enum decisionEnum {  APPROVE,  REJECT,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Reviewer declares a conflict of interest
  @BuiltValueField(wireName: r'conflict_declared')
  bool get conflictDeclared;

  AcademicPublicationDecideGradeDto._();

  factory AcademicPublicationDecideGradeDto([
    void updates(AcademicPublicationDecideGradeDtoBuilder b),
  ]) = _$AcademicPublicationDecideGradeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationDecideGradeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationDecideGradeDto> get serializer =>
      _$AcademicPublicationDecideGradeDtoSerializer();
}

class _$AcademicPublicationDecideGradeDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationDecideGradeDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationDecideGradeDto,
    _$AcademicPublicationDecideGradeDto,
  ];

  @override
  final String wireName = r'AcademicPublicationDecideGradeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationDecideGradeDto object, {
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
        AcademicPublicationDecideGradeDtoDecisionEnum,
      ),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'conflict_declared';
    yield serializers.serialize(
      object.conflictDeclared,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationDecideGradeDto object, {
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
    required AcademicPublicationDecideGradeDtoBuilder result,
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
                      AcademicPublicationDecideGradeDtoDecisionEnum,
                    ),
                  )
                  as AcademicPublicationDecideGradeDtoDecisionEnum;
          result.decision = valueDes;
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
        case r'conflict_declared':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.conflictDeclared = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationDecideGradeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationDecideGradeDtoBuilder();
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

class AcademicPublicationDecideGradeDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVE')
  static const AcademicPublicationDecideGradeDtoDecisionEnum APPROVE =
      _$academicPublicationDecideGradeDtoDecisionEnum_APPROVE;
  @BuiltValueEnumConst(wireName: r'REJECT')
  static const AcademicPublicationDecideGradeDtoDecisionEnum REJECT =
      _$academicPublicationDecideGradeDtoDecisionEnum_REJECT;

  static Serializer<AcademicPublicationDecideGradeDtoDecisionEnum>
  get serializer => _$academicPublicationDecideGradeDtoDecisionEnumSerializer;

  const AcademicPublicationDecideGradeDtoDecisionEnum._(String name)
    : super(name);

  static BuiltSet<AcademicPublicationDecideGradeDtoDecisionEnum> get values =>
      _$academicPublicationDecideGradeDtoDecisionEnumValues;
  static AcademicPublicationDecideGradeDtoDecisionEnum valueOf(String name) =>
      _$academicPublicationDecideGradeDtoDecisionEnumValueOf(name);
}
