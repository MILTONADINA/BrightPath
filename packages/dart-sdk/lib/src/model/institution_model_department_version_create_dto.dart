//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_department_version_create_dto.g.dart';

/// InstitutionModelDepartmentVersionCreateDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency).
/// * [baseVersionId]
/// * [departmentName]
/// * [departmentCode]
/// * [description]
/// * [facultyVersionId] - Exact published same-leaf faculty version. Required by a parented structure model; optional in a flat one.
/// * [parentDepartmentVersionId] - Exact published same-leaf parent department version, only where the structure rule allows nesting.
@BuiltValue()
abstract class InstitutionModelDepartmentVersionCreateDto
    implements
        Built<
          InstitutionModelDepartmentVersionCreateDto,
          InstitutionModelDepartmentVersionCreateDtoBuilder
        > {
  /// Client intent id (idempotency).
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'base_version_id')
  String? get baseVersionId;

  @BuiltValueField(wireName: r'department_name')
  String get departmentName;

  @BuiltValueField(wireName: r'department_code')
  String get departmentCode;

  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Exact published same-leaf faculty version. Required by a parented structure model; optional in a flat one.
  @BuiltValueField(wireName: r'faculty_version_id')
  String? get facultyVersionId;

  /// Exact published same-leaf parent department version, only where the structure rule allows nesting.
  @BuiltValueField(wireName: r'parent_department_version_id')
  String? get parentDepartmentVersionId;

  InstitutionModelDepartmentVersionCreateDto._();

  factory InstitutionModelDepartmentVersionCreateDto([
    void updates(InstitutionModelDepartmentVersionCreateDtoBuilder b),
  ]) = _$InstitutionModelDepartmentVersionCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelDepartmentVersionCreateDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelDepartmentVersionCreateDto>
  get serializer => _$InstitutionModelDepartmentVersionCreateDtoSerializer();
}

class _$InstitutionModelDepartmentVersionCreateDtoSerializer
    implements PrimitiveSerializer<InstitutionModelDepartmentVersionCreateDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelDepartmentVersionCreateDto,
    _$InstitutionModelDepartmentVersionCreateDto,
  ];

  @override
  final String wireName = r'InstitutionModelDepartmentVersionCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelDepartmentVersionCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.baseVersionId != null) {
      yield r'base_version_id';
      yield serializers.serialize(
        object.baseVersionId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'department_name';
    yield serializers.serialize(
      object.departmentName,
      specifiedType: const FullType(String),
    );
    yield r'department_code';
    yield serializers.serialize(
      object.departmentCode,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.facultyVersionId != null) {
      yield r'faculty_version_id';
      yield serializers.serialize(
        object.facultyVersionId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.parentDepartmentVersionId != null) {
      yield r'parent_department_version_id';
      yield serializers.serialize(
        object.parentDepartmentVersionId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelDepartmentVersionCreateDto object, {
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
    required InstitutionModelDepartmentVersionCreateDtoBuilder result,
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
        case r'base_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.baseVersionId = valueDes;
          break;
        case r'department_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.departmentName = valueDes;
          break;
        case r'department_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.departmentCode = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'faculty_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.facultyVersionId = valueDes;
          break;
        case r'parent_department_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.parentDepartmentVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelDepartmentVersionCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelDepartmentVersionCreateDtoBuilder();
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
