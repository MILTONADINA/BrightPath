//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_institution_dto.g.dart';

/// AssignInstitutionDto
///
/// Properties:
/// * [tenantId] - Tenant to add to the organization
/// * [institutionType] - Institution type label
@BuiltValue()
abstract class AssignInstitutionDto
    implements Built<AssignInstitutionDto, AssignInstitutionDtoBuilder> {
  /// Tenant to add to the organization
  @BuiltValueField(wireName: r'tenantId')
  String get tenantId;

  /// Institution type label
  @BuiltValueField(wireName: r'institutionType')
  String? get institutionType;

  AssignInstitutionDto._();

  factory AssignInstitutionDto([void updates(AssignInstitutionDtoBuilder b)]) =
      _$AssignInstitutionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignInstitutionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignInstitutionDto> get serializer =>
      _$AssignInstitutionDtoSerializer();
}

class _$AssignInstitutionDtoSerializer
    implements PrimitiveSerializer<AssignInstitutionDto> {
  @override
  final Iterable<Type> types = const [
    AssignInstitutionDto,
    _$AssignInstitutionDto,
  ];

  @override
  final String wireName = r'AssignInstitutionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignInstitutionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tenantId';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    if (object.institutionType != null) {
      yield r'institutionType';
      yield serializers.serialize(
        object.institutionType,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignInstitutionDto object, {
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
    required AssignInstitutionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenantId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'institutionType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.institutionType = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignInstitutionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignInstitutionDtoBuilder();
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
