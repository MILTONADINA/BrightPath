//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_resolve_appeal_dto.g.dart';

/// AcademicPublicationResolveAppealDto
///
/// Properties:
/// * [intentId]
/// * [outcome]
/// * [reason]
/// * [nextReviewNotice] - Notice of the next review path
/// * [correctedValue] - Required when outcome is CORRECT
/// * [conflictDeclared] - Reviewer declares a conflict of interest
@BuiltValue()
abstract class AcademicPublicationResolveAppealDto
    implements
        Built<
          AcademicPublicationResolveAppealDto,
          AcademicPublicationResolveAppealDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'outcome')
  AcademicPublicationResolveAppealDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  CONFIRM,  REMAND,  CORRECT,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Notice of the next review path
  @BuiltValueField(wireName: r'next_review_notice')
  String get nextReviewNotice;

  /// Required when outcome is CORRECT
  @BuiltValueField(wireName: r'corrected_value')
  String? get correctedValue;

  /// Reviewer declares a conflict of interest
  @BuiltValueField(wireName: r'conflict_declared')
  bool get conflictDeclared;

  AcademicPublicationResolveAppealDto._();

  factory AcademicPublicationResolveAppealDto([
    void updates(AcademicPublicationResolveAppealDtoBuilder b),
  ]) = _$AcademicPublicationResolveAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationResolveAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationResolveAppealDto> get serializer =>
      _$AcademicPublicationResolveAppealDtoSerializer();
}

class _$AcademicPublicationResolveAppealDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationResolveAppealDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationResolveAppealDto,
    _$AcademicPublicationResolveAppealDto,
  ];

  @override
  final String wireName = r'AcademicPublicationResolveAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationResolveAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        AcademicPublicationResolveAppealDtoOutcomeEnum,
      ),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'next_review_notice';
    yield serializers.serialize(
      object.nextReviewNotice,
      specifiedType: const FullType(String),
    );
    if (object.correctedValue != null) {
      yield r'corrected_value';
      yield serializers.serialize(
        object.correctedValue,
        specifiedType: const FullType(String),
      );
    }
    yield r'conflict_declared';
    yield serializers.serialize(
      object.conflictDeclared,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationResolveAppealDto object, {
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
    required AcademicPublicationResolveAppealDtoBuilder result,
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
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AcademicPublicationResolveAppealDtoOutcomeEnum,
                    ),
                  )
                  as AcademicPublicationResolveAppealDtoOutcomeEnum;
          result.outcome = valueDes;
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
        case r'next_review_notice':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.nextReviewNotice = valueDes;
          break;
        case r'corrected_value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctedValue = valueDes;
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
  AcademicPublicationResolveAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationResolveAppealDtoBuilder();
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

class AcademicPublicationResolveAppealDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONFIRM')
  static const AcademicPublicationResolveAppealDtoOutcomeEnum CONFIRM =
      _$academicPublicationResolveAppealDtoOutcomeEnum_CONFIRM;
  @BuiltValueEnumConst(wireName: r'REMAND')
  static const AcademicPublicationResolveAppealDtoOutcomeEnum REMAND =
      _$academicPublicationResolveAppealDtoOutcomeEnum_REMAND;
  @BuiltValueEnumConst(wireName: r'CORRECT')
  static const AcademicPublicationResolveAppealDtoOutcomeEnum CORRECT =
      _$academicPublicationResolveAppealDtoOutcomeEnum_CORRECT;

  static Serializer<AcademicPublicationResolveAppealDtoOutcomeEnum>
  get serializer => _$academicPublicationResolveAppealDtoOutcomeEnumSerializer;

  const AcademicPublicationResolveAppealDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<AcademicPublicationResolveAppealDtoOutcomeEnum> get values =>
      _$academicPublicationResolveAppealDtoOutcomeEnumValues;
  static AcademicPublicationResolveAppealDtoOutcomeEnum valueOf(String name) =>
      _$academicPublicationResolveAppealDtoOutcomeEnumValueOf(name);
}
