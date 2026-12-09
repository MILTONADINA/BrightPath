//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_moderate_grade_dto.g.dart';

/// AcademicPublicationModerateGradeDto
///
/// Properties:
/// * [intentId]
/// * [outcome]
/// * [conflictDeclared] - Reviewer declares a conflict of interest
/// * [note]
@BuiltValue()
abstract class AcademicPublicationModerateGradeDto
    implements
        Built<
          AcademicPublicationModerateGradeDto,
          AcademicPublicationModerateGradeDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'outcome')
  AcademicPublicationModerateGradeDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  CONFIRMED,  REVISION_REQUESTED,  };

  /// Reviewer declares a conflict of interest
  @BuiltValueField(wireName: r'conflict_declared')
  bool get conflictDeclared;

  @BuiltValueField(wireName: r'note')
  String? get note;

  AcademicPublicationModerateGradeDto._();

  factory AcademicPublicationModerateGradeDto([
    void updates(AcademicPublicationModerateGradeDtoBuilder b),
  ]) = _$AcademicPublicationModerateGradeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationModerateGradeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationModerateGradeDto> get serializer =>
      _$AcademicPublicationModerateGradeDtoSerializer();
}

class _$AcademicPublicationModerateGradeDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationModerateGradeDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationModerateGradeDto,
    _$AcademicPublicationModerateGradeDto,
  ];

  @override
  final String wireName = r'AcademicPublicationModerateGradeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationModerateGradeDto object, {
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
        AcademicPublicationModerateGradeDtoOutcomeEnum,
      ),
    );
    yield r'conflict_declared';
    yield serializers.serialize(
      object.conflictDeclared,
      specifiedType: const FullType(bool),
    );
    if (object.note != null) {
      yield r'note';
      yield serializers.serialize(
        object.note,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationModerateGradeDto object, {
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
    required AcademicPublicationModerateGradeDtoBuilder result,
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
                      AcademicPublicationModerateGradeDtoOutcomeEnum,
                    ),
                  )
                  as AcademicPublicationModerateGradeDtoOutcomeEnum;
          result.outcome = valueDes;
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
        case r'note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.note = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationModerateGradeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationModerateGradeDtoBuilder();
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

class AcademicPublicationModerateGradeDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONFIRMED')
  static const AcademicPublicationModerateGradeDtoOutcomeEnum CONFIRMED =
      _$academicPublicationModerateGradeDtoOutcomeEnum_CONFIRMED;
  @BuiltValueEnumConst(wireName: r'REVISION_REQUESTED')
  static const AcademicPublicationModerateGradeDtoOutcomeEnum
  REVISION_REQUESTED =
      _$academicPublicationModerateGradeDtoOutcomeEnum_REVISION_REQUESTED;

  static Serializer<AcademicPublicationModerateGradeDtoOutcomeEnum>
  get serializer => _$academicPublicationModerateGradeDtoOutcomeEnumSerializer;

  const AcademicPublicationModerateGradeDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<AcademicPublicationModerateGradeDtoOutcomeEnum> get values =>
      _$academicPublicationModerateGradeDtoOutcomeEnumValues;
  static AcademicPublicationModerateGradeDtoOutcomeEnum valueOf(String name) =>
      _$academicPublicationModerateGradeDtoOutcomeEnumValueOf(name);
}
