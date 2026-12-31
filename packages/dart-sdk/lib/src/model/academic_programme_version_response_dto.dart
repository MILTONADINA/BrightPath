//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_programme_version_response_dto.g.dart';

/// AcademicProgrammeVersionResponseDto
///
/// Properties:
/// * [id]
/// * [academicProgramId]
/// * [versionNo]
/// * [effectiveFrom]
@BuiltValue()
abstract class AcademicProgrammeVersionResponseDto
    implements
        Built<AcademicProgrammeVersionResponseDto,
            AcademicProgrammeVersionResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'academic_program_id')
  String get academicProgramId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  AcademicProgrammeVersionResponseDto._();

  factory AcademicProgrammeVersionResponseDto(
          [void updates(AcademicProgrammeVersionResponseDtoBuilder b)]) =
      _$AcademicProgrammeVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicProgrammeVersionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicProgrammeVersionResponseDto> get serializer =>
      _$AcademicProgrammeVersionResponseDtoSerializer();
}

class _$AcademicProgrammeVersionResponseDtoSerializer
    implements PrimitiveSerializer<AcademicProgrammeVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    AcademicProgrammeVersionResponseDto,
    _$AcademicProgrammeVersionResponseDto
  ];

  @override
  final String wireName = r'AcademicProgrammeVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicProgrammeVersionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'academic_program_id';
    yield serializers.serialize(
      object.academicProgramId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicProgrammeVersionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AcademicProgrammeVersionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'academic_program_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.academicProgramId = valueDes;
          break;
        case r'version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.versionNo = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicProgrammeVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicProgrammeVersionResponseDtoBuilder();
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
