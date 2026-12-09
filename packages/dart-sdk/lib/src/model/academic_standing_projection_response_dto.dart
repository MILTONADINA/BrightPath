//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_standing_projection_response_dto.g.dart';

/// AcademicStandingProjectionResponseDto
///
/// Properties:
/// * [studentId]
/// * [academicStanding]
/// * [decisionId]
/// * [effectiveAt]
@BuiltValue()
abstract class AcademicStandingProjectionResponseDto
    implements
        Built<
          AcademicStandingProjectionResponseDto,
          AcademicStandingProjectionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'academic_standing')
  AcademicStandingProjectionResponseDtoAcademicStandingEnum
  get academicStanding;
  // enum academicStandingEnum {  good_standing,  reduced_load,  probation,  support_action,  discontinuation,  };

  @BuiltValueField(wireName: r'decision_id')
  String get decisionId;

  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  AcademicStandingProjectionResponseDto._();

  factory AcademicStandingProjectionResponseDto([
    void updates(AcademicStandingProjectionResponseDtoBuilder b),
  ]) = _$AcademicStandingProjectionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicStandingProjectionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicStandingProjectionResponseDto> get serializer =>
      _$AcademicStandingProjectionResponseDtoSerializer();
}

class _$AcademicStandingProjectionResponseDtoSerializer
    implements PrimitiveSerializer<AcademicStandingProjectionResponseDto> {
  @override
  final Iterable<Type> types = const [
    AcademicStandingProjectionResponseDto,
    _$AcademicStandingProjectionResponseDto,
  ];

  @override
  final String wireName = r'AcademicStandingProjectionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicStandingProjectionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'academic_standing';
    yield serializers.serialize(
      object.academicStanding,
      specifiedType: const FullType(
        AcademicStandingProjectionResponseDtoAcademicStandingEnum,
      ),
    );
    yield r'decision_id';
    yield serializers.serialize(
      object.decisionId,
      specifiedType: const FullType(String),
    );
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicStandingProjectionResponseDto object, {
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
    required AcademicStandingProjectionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'academic_standing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AcademicStandingProjectionResponseDtoAcademicStandingEnum,
                    ),
                  )
                  as AcademicStandingProjectionResponseDtoAcademicStandingEnum;
          result.academicStanding = valueDes;
          break;
        case r'decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionId = valueDes;
          break;
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicStandingProjectionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicStandingProjectionResponseDtoBuilder();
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

class AcademicStandingProjectionResponseDtoAcademicStandingEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'good_standing')
  static const AcademicStandingProjectionResponseDtoAcademicStandingEnum
  goodStanding =
      _$academicStandingProjectionResponseDtoAcademicStandingEnum_goodStanding;
  @BuiltValueEnumConst(wireName: r'reduced_load')
  static const AcademicStandingProjectionResponseDtoAcademicStandingEnum
  reducedLoad =
      _$academicStandingProjectionResponseDtoAcademicStandingEnum_reducedLoad;
  @BuiltValueEnumConst(wireName: r'probation')
  static const AcademicStandingProjectionResponseDtoAcademicStandingEnum
  probation =
      _$academicStandingProjectionResponseDtoAcademicStandingEnum_probation;
  @BuiltValueEnumConst(wireName: r'support_action')
  static const AcademicStandingProjectionResponseDtoAcademicStandingEnum
  supportAction =
      _$academicStandingProjectionResponseDtoAcademicStandingEnum_supportAction;
  @BuiltValueEnumConst(wireName: r'discontinuation')
  static const AcademicStandingProjectionResponseDtoAcademicStandingEnum
  discontinuation =
      _$academicStandingProjectionResponseDtoAcademicStandingEnum_discontinuation;

  static Serializer<AcademicStandingProjectionResponseDtoAcademicStandingEnum>
  get serializer =>
      _$academicStandingProjectionResponseDtoAcademicStandingEnumSerializer;

  const AcademicStandingProjectionResponseDtoAcademicStandingEnum._(String name)
    : super(name);

  static BuiltSet<AcademicStandingProjectionResponseDtoAcademicStandingEnum>
  get values =>
      _$academicStandingProjectionResponseDtoAcademicStandingEnumValues;
  static AcademicStandingProjectionResponseDtoAcademicStandingEnum valueOf(
    String name,
  ) => _$academicStandingProjectionResponseDtoAcademicStandingEnumValueOf(name);
}
