//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_evidence_school_dto.g.dart';

/// AlumniEvidenceSchoolDto
///
/// Properties:
/// * [organizationId]
@BuiltValue()
abstract class AlumniEvidenceSchoolDto
    implements Built<AlumniEvidenceSchoolDto, AlumniEvidenceSchoolDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  AlumniEvidenceSchoolDto._();

  factory AlumniEvidenceSchoolDto(
          [void updates(AlumniEvidenceSchoolDtoBuilder b)]) =
      _$AlumniEvidenceSchoolDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEvidenceSchoolDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEvidenceSchoolDto> get serializer =>
      _$AlumniEvidenceSchoolDtoSerializer();
}

class _$AlumniEvidenceSchoolDtoSerializer
    implements PrimitiveSerializer<AlumniEvidenceSchoolDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEvidenceSchoolDto,
    _$AlumniEvidenceSchoolDto
  ];

  @override
  final String wireName = r'AlumniEvidenceSchoolDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEvidenceSchoolDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEvidenceSchoolDto object, {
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
    required AlumniEvidenceSchoolDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEvidenceSchoolDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEvidenceSchoolDtoBuilder();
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
